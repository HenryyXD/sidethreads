import type { CanvasGraph, CanvasRow, CardDetails, Health, ProjectRow, Viewport } from '@sidethreads/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Código estável do erro (ex.: 'busy', 'cycle'); a interface traduz por ele. */
    readonly code?: string,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = res.statusText;
    let code: string | undefined;
    try {
      const j = (await res.json()) as { message?: string; error?: string; code?: string };
      message = j.message ?? j.error ?? message;
      code = j.code;
    } catch {
      // corpo vazio
    }
    throw new ApiError(res.status, message, code);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const enc = encodeURIComponent;

export interface AskBody {
  fromCardId: string | null;
  question: string;
  quote?: string | null;
  branch?: boolean;
}

export const api = {
  health: () => request<Health>('GET', '/health'),

  listProjects: () => request<ProjectRow[]>('GET', '/projects'),
  createProject: (name: string) => request<ProjectRow>('POST', '/projects', { name }),
  renameProject: (id: string, name: string) => request<ProjectRow>('PATCH', `/projects/${enc(id)}`, { name }),
  deleteProject: (id: string) => request<void>('DELETE', `/projects/${enc(id)}`),

  listCanvases: (projectId: string) => request<CanvasRow[]>('GET', `/projects/${enc(projectId)}/canvases`),
  createCanvas: (projectId: string, name: string, model?: string) =>
    request<CanvasRow>('POST', `/projects/${enc(projectId)}/canvases`, model ? { name, model } : { name }),
  patchCanvas: (id: string, patch: { name?: string; model?: string }) => request<CanvasRow>('PATCH', `/canvases/${enc(id)}`, patch),
  deleteCanvas: (id: string) => request<void>('DELETE', `/canvases/${enc(id)}`),
  graph: (id: string) => request<CanvasGraph>('GET', `/canvases/${enc(id)}/graph`),
  saveViewport: (id: string, v: Viewport) => request<void>('PUT', `/canvases/${enc(id)}/viewport`, v),
  ask: (canvasId: string, body: AskBody) => request<{ cardId: string; columnId: string }>('POST', `/canvases/${enc(canvasId)}/ask`, body),

  setCardPosition: (id: string, x: number, y: number, pinned = true) =>
    request<void>('PUT', `/cards/${enc(id)}/position`, { x, y, pinned }),
  stop: (id: string) => request<void>('POST', `/cards/${enc(id)}/stop`),
  retry: (id: string) => request<void>('POST', `/cards/${enc(id)}/retry`),
  cardDetails: (id: string) => request<CardDetails>('GET', `/cards/${enc(id)}/details`),
  editCard: (id: string, question: string, mode: 'branch' | 'replace') =>
    request<{ cardId: string; columnId: string }>('POST', `/cards/${enc(id)}/edit`, { question, mode }),
  moveCard: (id: string, parentId: string) => request<void>('POST', `/cards/${enc(id)}/move`, { parentId }),
  deleteCard: (id: string) => request<{ removed: string[] }>('DELETE', `/cards/${enc(id)}`),
};
