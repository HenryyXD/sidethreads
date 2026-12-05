import { api } from '../api/client.ts';
import type { CardEvent } from '@sidethreads/shared';
import { errorText } from '../api/errors.ts';
import { t } from '../i18n/index.ts';
import { readDefaultModel } from '../settings/prefs.ts';
import { appStore } from './store.ts';

const LAST_CANVAS = 'sidethreads.lastCanvas';
const s = () => appStore.getState();

export async function loadHealth() {
  try {
    s().setHealth(await api.health());
  } catch {
    s().setHealth('offline');
  }
}

export async function loadProjects() {
  const projects = await api.listProjects();
  s().setProjects(projects);
  return projects;
}

export async function loadCanvases(projectId: string) {
  const list = await api.listCanvases(projectId);
  s().setCanvases(projectId, list);
  return list;
}

export async function createProject(name: string) {
  const p = await api.createProject(name);
  await loadProjects();
  s().setCanvases(p.id, []);
  return p;
}

export async function renameProject(id: string, name: string) {
  await api.renameProject(id, name);
  await loadProjects();
}

export async function deleteProject(id: string) {
  const canvases = s().canvases[id] ?? [];
  await api.deleteProject(id);
  if (canvases.some((c) => c.id === s().activeCanvasId)) openCanvas(null);
  await loadProjects();
}

export async function createCanvas(projectId: string, name: string) {
  const c = await api.createCanvas(projectId, name, readDefaultModel());
  await loadCanvases(projectId);
  openCanvas(c.id);
  return c;
}

export async function renameCanvas(projectId: string, id: string, name: string) {
  s().patchCanvas(await api.patchCanvas(id, { name }));
  await loadCanvases(projectId);
}

export async function deleteCanvas(projectId: string, id: string) {
  await api.deleteCanvas(id);
  if (s().activeCanvasId === id) openCanvas(null);
  await loadCanvases(projectId);
}

/** Exclui o card e os descendentes (C2). O grafo local muda na hora; o SSE avisa as outras abas. */
export async function deleteCard(id: string) {
  const r = await api.deleteCard(id);
  s().removeCards(r.removed);
}

/** Editar pergunta (C1). 'branch' abre um card irmão e seleciona; 'replace' responde de novo no lugar. */
export async function editQuestion(cardId: string, question: string, mode: 'branch' | 'replace') {
  const canvasId = s().graph?.canvas.id;
  const r = await api.editCard(cardId, question, mode);
  if (canvasId) await reloadGraph(canvasId);
  s().selectCard(r.cardId);
}

/** Mover para outro pai (C3). */
export async function moveCard(cardId: string, parentId: string) {
  const canvasId = s().graph?.canvas.id;
  await api.moveCard(cardId, parentId);
  if (canvasId) await reloadGraph(canvasId);
}

/** Tentar de novo / Parar: se o servidor recusar ou não responder, o usuário vê um aviso em vez de nada. */
export async function retryCard(id: string) {
  try {
    await api.retry(id);
  } catch (e) {
    s().pushToast(t('toast.retryFailed', { message: errorText(e) }));
  }
}

export async function stopCard(id: string) {
  try {
    await api.stop(id);
  } catch (e) {
    s().pushToast(t('toast.stopFailed', { message: errorText(e) }));
  }
}

export function openCanvas(id: string | null) {
  s().setActiveCanvas(id);
  try {
    if (id) localStorage.setItem(LAST_CANVAS, id);
    else localStorage.removeItem(LAST_CANVAS);
  } catch {
    // ignora
  }
}

export function lastCanvasId(): string | null {
  try {
    return localStorage.getItem(LAST_CANVAS);
  } catch {
    return null;
  }
}

// Eventos que chegam enquanto alguma recarga do grafo está a caminho: são reaplicados sobre o retrato
// (só os com seq maior que o dele), para não perder texto nem voltar um card para "streaming".
let inflight = 0;
let buffered: CardEvent[] = [];

export async function reloadGraph(canvasId: string) {
  inflight++;
  try {
    const g = await api.graph(canvasId);
    if (s().activeCanvasId !== canvasId) return;
    const cur = s().graph;
    // Um retrato mais velho que o já aplicado (recargas que se cruzaram) é descartado.
    if (cur?.canvas.id === canvasId && cur.eventSeq !== undefined && g.eventSeq !== undefined && g.eventSeq < cur.eventSeq) return;
    if (s().applySnapshot(g, buffered)) void reloadGraph(canvasId);
  } catch {
    if (s().activeCanvasId === canvasId) openCanvas(null);
  } finally {
    inflight--;
    if (inflight === 0) buffered = [];
  }
}

let reloading: Promise<void> | null = null;

/** Evento SSE: aplica no card; se o card ainda não está no grafo (criado em outro lugar), recarrega o grafo. */
export function onCardEvent(e: CardEvent) {
  const g = s().graph;
  if (!g || g.canvas.id !== e.canvasId) return;
  if (inflight > 0) buffered.push(e);
  if (e.kind === 'removed') {
    s().applyCardEvent(e);
    return;
  }
  if (e.kind === 'changed') {
    if (inflight === 0 && !reloading) reloading = reloadGraph(e.canvasId).finally(() => (reloading = null));
    return;
  }
  if (g.cards.some((c) => c.id === e.cardId)) {
    s().applyCardEvent(e);
    return;
  }
  if (inflight === 0 && !reloading) reloading = reloadGraph(e.canvasId).finally(() => (reloading = null));
}
