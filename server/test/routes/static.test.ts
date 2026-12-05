import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.ts';
import { openDb } from '../../src/db/open.ts';
import { Repo } from '../../src/db/repo.ts';
import { EventBus } from '../../src/streams/bus.ts';
import { StreamManager } from '../../src/streams/manager.ts';
import { FakeProvider } from '../helpers/fakeProvider.ts';

const webSrc = fileURLToPath(new URL('../../../web/', import.meta.url));
const themeInit = path.join(webSrc, 'public', 'theme-init.js');

let app: FastifyInstance;
let root: string;
let webDir: string;

beforeAll(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'st web '));
  webDir = path.join(root, 'dist');
  mkdirSync(path.join(webDir, 'assets'), { recursive: true });
  writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><title>SideThreads</title>');
  writeFileSync(path.join(webDir, 'assets', 'app-123.js'), 'console.log(1)');
  writeFileSync(path.join(webDir, 'theme-init.js'), readFileSync(themeInit));
  writeFileSync(path.join(root, 'secret.txt'), 'fora da pasta');
  const repo = new Repo(openDb(':memory:'));
  const bus = new EventBus();
  app = buildApp({
    repo,
    bus,
    manager: new StreamManager(repo, new FakeProvider(), bus),
    health: async () => ({ cli: null, removedEnv: [], dataDir: 'x' }),
    webDir,
  });
});
afterAll(async () => {
  await app.close();
  rmSync(root, { recursive: true, force: true });
});

const get = (url: string) => app.inject({ method: 'GET', url, headers: { host: '127.0.0.1:4317' } });

describe('build do web servido pela 4317', () => {
  it('/ entrega o index.html com cabeçalhos de segurança', async () => {
    const r = await get('/');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/html/);
    expect(r.body).toContain('<title>SideThreads</title>');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['x-content-type-options']).toBe('nosniff');
  });

  it('assets com o tipo certo e cache longo', async () => {
    const r = await get('/assets/app-123.js');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/javascript/);
    expect(r.headers['cache-control']).toContain('immutable');
  });

  it('asset que não existe → 404; rota sem extensão → index.html', async () => {
    expect((await get('/assets/nada.js')).statusCode).toBe(404);
    const r = await get('/canvas/abc');
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('<title>SideThreads</title>');
  });

  it('não sai da pasta do build', async () => {
    for (const url of ['/../secret.txt', '/%2e%2e/secret.txt', '/assets/..%2f..%2fsecret.txt', '/..%5csecret.txt']) {
      const r = await get(url);
      expect(r.body).not.toContain('fora da pasta');
    }
  });

  it('a API continua respondendo e a checagem de Host vale também para as páginas', async () => {
    expect((await get('/api/projects')).statusCode).toBe(200);
    expect((await get('/api/nada')).statusCode).toBe(404);
    const r = await app.inject({ method: 'GET', url: '/', headers: { host: 'evil.example' } });
    expect(r.statusCode).toBe(403);
  });
});

describe('tema salvo com a CSP (F1)', () => {
  it('o index.html do web não tem script inline: a CSP (script-src self) o bloquearia', () => {
    const html = readFileSync(path.join(webSrc, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, attrs, body] of scripts) {
      expect(attrs).toMatch(/\bsrc=/);
      expect(body!.trim()).toBe('');
    }
    expect(html).toContain('src="/theme-init.js"');
  });

  it('/theme-init.js é servido como script do próprio app', async () => {
    const r = await get('/theme-init.js');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/javascript/);
    expect(r.headers['content-security-policy']).toContain("script-src 'self'");
  });

  it('theme-init.js aplica o tema salvo e ignora valores estranhos', () => {
    const run = (saved: string | null, throws = false) => {
      const documentElement = { dataset: { theme: 'dark' } as Record<string, string> };
      const localStorage = { getItem: () => { if (throws) throw new Error('bloqueado'); return saved; } };
      vm.runInNewContext(readFileSync(themeInit, 'utf8'), { document: { documentElement }, localStorage });
      return documentElement.dataset.theme;
    };
    expect(run('light')).toBe('light');
    expect(run('dark')).toBe('dark');
    expect(run(null)).toBe('dark');
    expect(run('<script>')).toBe('dark');
    expect(run('light', true)).toBe('dark');
  });
});
