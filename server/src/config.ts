export interface ServerConfig {
  host: '127.0.0.1';
  port: number;
}

/** O servidor só escuta no loopback: qualquer outro host é recusado. */
export function serverConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const host = env.SIDETHREADS_HOST ?? '127.0.0.1';
  if (host !== '127.0.0.1') throw new Error(`SIDETHREADS_HOST precisa ser 127.0.0.1 (recebido: ${host})`);
  const raw = env.SIDETHREADS_PORT ?? '4317';
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || port < 1 || port > 65535) throw new Error(`SIDETHREADS_PORT inválida: ${raw}`);
  return { host: '127.0.0.1', port };
}

const LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** Host header aceito (contra DNS rebinding). */
export function isLocalHost(hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  const name = hostHeader.startsWith('[') ? hostHeader.slice(0, hostHeader.indexOf(']') + 1) : hostHeader.split(':')[0]!;
  return LOCAL_HOSTNAMES.has(name.toLowerCase());
}

/** Origin aceito: ausente ou uma página servida do próprio loopback. */
export function isLocalOrigin(origin: string | undefined): boolean {
  if (origin === undefined) return true;
  try {
    const u = new URL(origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') && LOCAL_HOSTNAMES.has(u.hostname === '::1' ? '[::1]' : u.hostname);
  } catch {
    return false;
  }
}
