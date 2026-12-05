import { useEffect, useState } from 'react';
import { subscribeCanvas } from './api/events.ts';
import { AskBubble } from './canvas/AskBubble.tsx';
import { Canvas } from './canvas/Canvas.tsx';
import { Composer } from './composer/Composer.tsx';
import { ConfirmDialog, type ConfirmRequest } from './components/ConfirmDialog.tsx';
import { setConfirmOpener } from './components/confirmBridge.ts';
import { EditDialog } from './cardops/EditDialog.tsx';
import { MoveDialog } from './cardops/MoveDialog.tsx';
import { CardDetailsDialog } from './details/CardDetailsDialog.tsx';
import { HealthBanner } from './components/HealthBanner.tsx';
import { Toasts } from './components/Toasts.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { GearIcon } from './components/icons.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { SettingsDialog } from './settings/SettingsDialog.tsx';
import { useT } from './i18n/index.ts';
import * as actions from './state/actions.ts';
import { appStore, useApp } from './state/store.ts';

export function App() {
  const t = useT();
  const activeCanvasId = useApp((s) => s.activeCanvasId);
  const graph = useApp((s) => s.graph);
  const projects = useApp((s) => s.projects);
  const projectsLoaded = useApp((s) => s.projectsLoaded);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [settings, setSettings] = useState(false);

  useEffect(() => {
    setConfirmOpener(setConfirm);
    return () => setConfirmOpener(null);
  }, []);

  useEffect(() => {
    void actions.loadHealth();
    void actions.loadProjects().catch(() => appStore.getState().setHealth('offline'));
    const last = actions.lastCanvasId();
    if (last) actions.openCanvas(last);
  }, []);

  // Grafo + eventos do canvas aberto. A cada (re)conexão do SSE recarrega o grafo.
  useEffect(() => {
    if (!activeCanvasId) return;
    const id = activeCanvasId;
    return subscribeCanvas(id, actions.onCardEvent, {
      onOpen: () => {
        void actions.reloadGraph(id);
        if (appStore.getState().health === 'offline') void actions.loadHealth();
      },
      onDown: () => void actions.loadHealth(),
    });
  }, [activeCanvasId]);

  const project = graph ? projects.find((p) => p.id === graph.canvas.projectId) : undefined;

  return (
    <div className="app">
      <Sidebar confirm={setConfirm} />
      <main className="main">
        <header className="topbar">
          <div className="crumbs">
            {graph && (
              <>
                {project && (
                  <>
                    {project.name} <span>/</span>
                  </>
                )}
                <b>{graph.canvas.name}</b>
              </>
            )}
          </div>
          <div className="spacer" />
          <ThemeToggle />
          <button className="ctl" aria-label={t('settings.title')} title={t('settings.title')} onClick={() => setSettings(true)}>
            <GearIcon />
          </button>
        </header>
        <HealthBanner />
        {activeCanvasId ? (
          <>
            <Canvas />
            <Composer />
            <AskBubble />
          </>
        ) : (
          <div className="empty-state">{projectsLoaded && projects.length === 0 ? t('canvas.noProject') : t('canvas.noCanvas')}</div>
        )}
      </main>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
      <CardDetailsDialog />
      <EditDialog />
      <MoveDialog />
      <Toasts />
      <SettingsDialog open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
