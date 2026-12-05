/** Migrations versionadas por `PRAGMA user_version`. Só acrescentar no fim. */
export const migrations: string[] = [
  `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    sync_mode TEXT NOT NULL DEFAULT 'off' CHECK (sync_mode IN ('off','manual','auto')),
    sync_filter_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE canvases (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT 'sonnet',
    viewport_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX canvases_project ON canvases(project_id);
  CREATE TABLE columns (
    id TEXT PRIMARY KEY,
    canvas_id TEXT NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
    anchor_card_id TEXT REFERENCES cards(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
    quote_text TEXT,
    quote_start INTEGER,
    quote_end INTEGER,
    origin TEXT NOT NULL DEFAULT 'native' CHECK (origin IN ('native','imported')),
    source_session_id TEXT,
    collapsed INTEGER NOT NULL DEFAULT 0,
    title TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX columns_canvas ON columns(canvas_id);
  CREATE TABLE cards (
    id TEXT PRIMARY KEY,
    canvas_id TEXT NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,
    column_id TEXT NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES cards(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('queued','streaming','done','stopped','error')),
    error_text TEXT,
    model TEXT NOT NULL,
    tool_summary TEXT,
    origin TEXT NOT NULL DEFAULT 'native' CHECK (origin IN ('native','imported')),
    source_uuid TEXT,
    x REAL,
    y REAL,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    UNIQUE (column_id, seq)
  );
  CREATE INDEX cards_canvas ON cards(canvas_id);
  CREATE INDEX cards_status ON cards(status);
  CREATE TABLE imports (
    session_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    canvas_id TEXT REFERENCES canvases(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    last_offset INTEGER NOT NULL DEFAULT 0,
    last_mtime INTEGER,
    imported_at INTEGER NOT NULL
  );
  `,
  // 2: execuções de cada card (C4). Uma linha por tentativa; tokens e custo vêm do CLI.
  `
  CREATE TABLE card_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    started_at INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    status TEXT NOT NULL,
    model TEXT NOT NULL,
    input_tokens INTEGER,
    output_tokens INTEGER,
    cache_read INTEGER,
    cache_write INTEGER,
    cost_usd REAL,
    context_card_ids_json TEXT NOT NULL DEFAULT '[]'
  );
  CREATE INDEX card_runs_card ON card_runs(card_id);
  `,
];
