import { api } from '../api/client.ts';
import type { CardEvent } from '@sidethreads/shared';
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
  const c = await api.createCanvas(projectId, name);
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

export async function reloadGraph(canvasId: string) {
  try {
    const g = await api.graph(canvasId);
    if (s().activeCanvasId === canvasId) s().setGraph(g);
  } catch {
    if (s().activeCanvasId === canvasId) openCanvas(null);
  }
}

let reloading: Promise<void> | null = null;

/** Evento SSE: aplica no card; se o card ainda não está no grafo (criado em outro lugar), recarrega o grafo uma vez. */
export function onCardEvent(e: CardEvent) {
  const g = s().graph;
  if (!g || g.canvas.id !== e.canvasId) return;
  if (g.cards.some((c) => c.id === e.cardId)) {
    s().applyCardEvent(e);
    return;
  }
  if (!reloading) reloading = reloadGraph(e.canvasId).finally(() => (reloading = null));
}
