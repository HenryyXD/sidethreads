import type { CanvasRow, ProjectRow } from '@sidethreads/shared';
import { useEffect, useRef, useState } from 'react';
import { getLocale, setLocale, useT } from '../i18n/index.ts';
import * as actions from '../state/actions.ts';
import { useApp } from '../state/store.ts';
import type { ConfirmRequest } from './ConfirmDialog.tsx';
import { resolveName } from './names.ts';
import { ChevIcon, LogoIcon, PencilIcon, PlusIcon, TrashIcon } from './icons.tsx';

const OPEN_KEY = 'sidethreads.openProjects';

function readOpen(): string[] {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/** Campo de nome inline: Enter salva, Esc cancela, perder o foco salva. Ao criar, aparece antes do POST. */
function RenameInput({ value, onDone, mode = 'rename' }: { value: string; onDone: (name: string | null) => void; mode?: 'rename' | 'create' }) {
  const t = useT();
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(resolveName(v, value, mode));
  };
  return (
    <input
      ref={ref}
      className="rename"
      aria-label={t('sidebar.renameLabel')}
      defaultValue={value}
      maxLength={200}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(e.currentTarget.value);
        }
        if (e.key === 'Escape') finish(null);
      }}
      onBlur={(e) => finish(e.currentTarget.value)}
    />
  );
}

type Editing = { kind: 'project' | 'canvas'; id: string } | null;
/** Projeto ou canvas sendo criado: o campo de nome aparece na hora e o POST só sai no Enter. */
type Creating = { kind: 'project' } | { kind: 'canvas'; projectId: string } | null;

export function Sidebar({ confirm }: { confirm: (r: ConfirmRequest) => void }) {
  const t = useT();
  const projects = useApp((s) => s.projects);
  const canvases = useApp((s) => s.canvases);
  const activeCanvasId = useApp((s) => s.activeCanvasId);
  const health = useApp((s) => s.health);
  const [open, setOpen] = useState<Set<string>>(() => new Set(readOpen()));
  const [editing, setEditing] = useState<Editing>(null);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...open]));
    } catch {
      // ignora
    }
  }, [open]);

  // Carrega os canvas dos projetos abertos (e de todos, para o contador).
  useEffect(() => {
    for (const p of projects) if (!canvases[p.id]) void actions.loadCanvases(p.id);
  }, [projects, canvases]);

  const toggle = (id: string, force?: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (force ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  const [creating, setCreating] = useState<Creating>(null);

  const finishProject = async (name: string | null) => {
    setCreating(null);
    if (!name) return;
    const p = await actions.createProject(name);
    toggle(p.id, true);
  };

  const newCanvas = (p: ProjectRow) => {
    toggle(p.id, true);
    setEditing(null);
    setCreating({ kind: 'canvas', projectId: p.id });
  };

  const finishCanvas = async (projectId: string, name: string | null) => {
    setCreating(null);
    if (name) await actions.createCanvas(projectId, name);
  };

  const askDeleteProject = (p: ProjectRow) =>
    confirm({
      title: t('confirm.deleteProject.title', { name: p.name }),
      body: t('confirm.deleteProject.body'),
      onConfirm: () => void actions.deleteProject(p.id),
    });

  const askDeleteCanvas = (p: ProjectRow, c: CanvasRow) =>
    confirm({
      title: t('confirm.deleteCanvas.title', { name: c.name }),
      body: t('confirm.deleteCanvas.body'),
      onConfirm: () => void actions.deleteCanvas(p.id, c.id),
    });

  return (
    <aside className="side" aria-label={t('sidebar.projects')}>
      <div className="brand">
        <LogoIcon />
        {t('app.name')}
      </div>

      <div className="side-head">
        {t('sidebar.projects')}
        <button className="icon-btn" aria-label={t('sidebar.newProject')} title={t('sidebar.newProject')} onClick={() => { setEditing(null); setCreating({ kind: 'project' }); }}>
          <PlusIcon />
        </button>
      </div>

      <ul className="tree">
        {creating?.kind === 'project' && (
          <li className="proj">
            <RenameInput mode="create" value={t('sidebar.defaultProject')} onDone={(name) => void finishProject(name)} />
          </li>
        )}
        {projects.length === 0 && !creating && <li className="side-empty">{t('sidebar.empty')}</li>}
        {projects.map((p) => {
          const isOpen = open.has(p.id);
          const list = canvases[p.id];
          return (
            <li key={p.id} className={isOpen ? 'proj open' : 'proj'}>
              {editing?.kind === 'project' && editing.id === p.id ? (
                <RenameInput
                  value={p.name}
                  onDone={(name) => {
                    setEditing(null);
                    if (name) void actions.renameProject(p.id, name);
                  }}
                />
              ) : (
                <div className="row">
                  <button
                    className="row-main"
                    aria-expanded={isOpen}
                    aria-label={t('sidebar.projectLabel', { name: p.name, n: list?.length ?? 0 })}
                    onClick={() => toggle(p.id)} onDoubleClick={() => setEditing({ kind: 'project', id: p.id })}>
                    <ChevIcon />
                    <span className="name">{p.name}</span>
                    {list && <span className="count">{list.length}</span>}
                  </button>
                  <span className="row-actions">
                    <button className="icon-btn" aria-label={t('sidebar.newCanvas')} title={t('sidebar.newCanvas')} onClick={() => newCanvas(p)}>
                      <PlusIcon size={12} />
                    </button>
                    <button className="icon-btn" aria-label={t('sidebar.rename')} title={t('sidebar.rename')} onClick={() => setEditing({ kind: 'project', id: p.id })}>
                      <PencilIcon />
                    </button>
                    <button className="icon-btn" aria-label={t('sidebar.delete')} title={t('sidebar.delete')} onClick={() => askDeleteProject(p)}>
                      <TrashIcon />
                    </button>
                  </span>
                </div>
              )}

              {isOpen && (
                <ul className="canvases">
                  {list?.length === 0 && !(creating?.kind === 'canvas' && creating.projectId === p.id) && <li className="side-empty">{t('sidebar.noCanvases')}</li>}
                  {list?.map((c) => (
                    <li key={c.id}>
                      {editing?.kind === 'canvas' && editing.id === c.id ? (
                        <RenameInput
                          value={c.name}
                          onDone={(name) => {
                            setEditing(null);
                            if (name) void actions.renameCanvas(p.id, c.id, name);
                          }}
                        />
                      ) : (
                        <div className={c.id === activeCanvasId ? 'row active' : 'row'}>
                          <button
                            className="row-main"
                            aria-current={c.id === activeCanvasId ? 'page' : undefined}
                            onClick={() => actions.openCanvas(c.id)}
                            onDoubleClick={() => setEditing({ kind: 'canvas', id: c.id })}
                          >
                            <span className="dot" />
                            <span className="name">{c.name}</span>
                          </button>
                          <span className="row-actions">
                            <button className="icon-btn" aria-label={t('sidebar.rename')} title={t('sidebar.rename')} onClick={() => setEditing({ kind: 'canvas', id: c.id })}>
                              <PencilIcon />
                            </button>
                            <button className="icon-btn" aria-label={t('sidebar.delete')} title={t('sidebar.delete')} onClick={() => askDeleteCanvas(p, c)}>
                              <TrashIcon />
                            </button>
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                  {creating?.kind === 'canvas' && creating.projectId === p.id && (
                    <li>
                      <RenameInput mode="create" value={t('sidebar.defaultCanvas')} onDone={(name) => void finishCanvas(p.id, name)} />
                    </li>
                  )}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div className="side-foot">
        {health === 'offline' ? (
          <>
            <span className="st bad" />
            {t('sidebar.offline')}
          </>
        ) : health && health.cli ? (
          <>
            <span className="st ok" />
            {t('sidebar.cliOk', { version: health.cli.version })}
          </>
        ) : health ? (
          <>
            <span className="st bad" />
            {t('sidebar.cliMissing')}
          </>
        ) : null}
        <button className="lang" onClick={() => setLocale(getLocale() === 'pt-BR' ? 'en' : 'pt-BR')}>
          {t('locale.switch')}
        </button>
      </div>
    </aside>
  );
}
