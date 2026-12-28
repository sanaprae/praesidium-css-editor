// Static-hosted storage layer.
//
// The hosted editor has no account and no server: saved designs,
// section presets, the in-progress draft, interface state, and the
// default editor theme all live in this browser's localStorage.
// Clearing browser data erases them — the In / Out tab's design
// bundle is the backup format.
//
// Method shapes mirror the editor's original storage contract so the
// UI code is identical between builds. Every method is async even
// though localStorage is synchronous, so callers never depend on
// timing.

const PREFIX = "praesidium-css-editor:";
const DESIGNS_KEY = `${PREFIX}designs-v1`;
const PRESETS_KEY = `${PREFIX}section-presets-v1`;
const THEME_KEY = `${PREFIX}default-theme-v1`;
const UI_STATE_KEY = `${PREFIX}ui-state-v1`;
const DRAFT_KEY = `${PREFIX}draft-v1`;

interface StoredDesign {
  id: number;
  name: string;
  payload: string;
  updated_at: string;
}

interface StoredPreset {
  id: number;
  name: string;
  payload: string;
  updated_at: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeValue(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    throw new Error(
      "This browser refused to store that (storage may be full or blocked). Copy a design bundle from In / Out to keep your work.",
    );
  }
}

function writeJson(key: string, value: unknown): void {
  writeValue(key, JSON.stringify(value));
}

function nextId(rows: { id: number }[]): number {
  return rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;
}

function checkName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Give it a name first.");
  return trimmed.slice(0, 120);
}

function checkPayload(payload: string, what: string): void {
  if (payload.length < 2 || payload.length > 400_000) {
    throw new Error(`That ${what} is too large to store in this browser.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    throw new Error(`That ${what} couldn't be saved because it wasn't readable.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`That ${what} couldn't be saved because it wasn't readable.`);
  }
}

function savedAtOf(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw) as { savedAt?: unknown };
    return typeof parsed.savedAt === "number" &&
      Number.isFinite(parsed.savedAt) &&
      parsed.savedAt > 0
      ? parsed.savedAt
      : 0;
  } catch {
    return 0;
  }
}

export const api = {
  async listDesigns(_args: Record<string, never>) {
    const designs = readJson<StoredDesign[]>(DESIGNS_KEY, []);
    return {
      designs: [...designs].sort((a, b) =>
        b.updated_at.localeCompare(a.updated_at),
      ),
      canSave: true,
    };
  },

  async saveDesign(args: {
    id: number | null;
    name: string;
    payload: string;
  }) {
    const name = checkName(args.name);
    checkPayload(args.payload, "design");
    const designs = readJson<StoredDesign[]>(DESIGNS_KEY, []);
    const now = new Date().toISOString();
    if (args.id !== null) {
      const row = designs.find((d) => d.id === args.id);
      if (!row) {
        throw new Error(
          "That saved design isn't in your library anymore. Save it as new instead.",
        );
      }
      row.name = name;
      row.payload = args.payload;
      row.updated_at = now;
      writeJson(DESIGNS_KEY, designs);
      return { id: row.id };
    }
    const row: StoredDesign = {
      id: nextId(designs),
      name,
      payload: args.payload,
      updated_at: now,
    };
    designs.push(row);
    writeJson(DESIGNS_KEY, designs);
    return { id: row.id };
  },

  async deleteDesign(args: { id: number }) {
    const designs = readJson<StoredDesign[]>(DESIGNS_KEY, []);
    const next = designs.filter((d) => d.id !== args.id);
    if (next.length === designs.length) {
      throw new Error("That saved design isn't in your library.");
    }
    writeJson(DESIGNS_KEY, next);
    return { ok: true };
  },

  async duplicateDesign(args: { id: number }) {
    const designs = readJson<StoredDesign[]>(DESIGNS_KEY, []);
    const source = designs.find((d) => d.id === args.id);
    if (!source) throw new Error("That saved design isn't in your library.");
    const row: StoredDesign = {
      id: nextId(designs),
      name: `${source.name} copy`.slice(0, 120),
      payload: source.payload,
      updated_at: new Date().toISOString(),
    };
    designs.push(row);
    writeJson(DESIGNS_KEY, designs);
    return { id: row.id };
  },

  async getThemePreference(_args: Record<string, never>) {
    let themeId: string | null = null;
    try {
      themeId = localStorage.getItem(THEME_KEY);
    } catch {
      themeId = null;
    }
    return { themeId, canSave: true };
  },

  async setThemePreference(args: { themeId: string | null }) {
    if (args.themeId === null) {
      try {
        localStorage.removeItem(THEME_KEY);
      } catch {
        // already gone / blocked: clearing is best-effort
      }
    } else {
      writeValue(THEME_KEY, args.themeId);
    }
    return { themeId: args.themeId, canSave: true };
  },

  async getViewerState(_args: Record<string, never>) {
    let uiState: string | null = null;
    let draft: string | null = null;
    try {
      uiState = localStorage.getItem(UI_STATE_KEY);
      draft = localStorage.getItem(DRAFT_KEY);
    } catch {
      uiState = null;
      draft = null;
    }
    // One browser, one library: the cache namespace is constant.
    return { uiState, draft, canSave: true, cacheKey: "static" };
  },

  async saveViewerState(args: { uiState?: string; draft?: string }) {
    // A write whose savedAt stamp is older than the stored copy's is
    // stale (a page-hide flush overtaken by a newer write) and must
    // not resurrect old state over newer work. Fields are judged
    // independently; a copy without a stamp is accepted as before.
    const fields: [string, string | undefined][] = [
      [UI_STATE_KEY, args.uiState],
      [DRAFT_KEY, args.draft],
    ];
    for (const [key, incoming] of fields) {
      if (incoming === undefined) continue;
      let current: string | null = null;
      try {
        current = localStorage.getItem(key);
      } catch {
        current = null;
      }
      if (savedAtOf(incoming) > 0 && savedAtOf(current) > savedAtOf(incoming)) {
        continue;
      }
      writeValue(key, incoming);
    }
    return { ok: true };
  },

  async listSectionPresets(_args: Record<string, never>) {
    const presets = readJson<StoredPreset[]>(PRESETS_KEY, []);
    return {
      presets: [...presets].sort((a, b) =>
        b.updated_at.localeCompare(a.updated_at),
      ),
      canSave: true,
    };
  },

  async saveSectionPreset(args: {
    id: number | null;
    name: string;
    payload: string;
  }) {
    const name = checkName(args.name);
    checkPayload(args.payload, "section");
    const presets = readJson<StoredPreset[]>(PRESETS_KEY, []);
    const now = new Date().toISOString();
    if (args.id !== null) {
      const row = presets.find((p) => p.id === args.id);
      if (!row) {
        throw new Error(
          "That section preset isn't in your library anymore. Save it as new instead.",
        );
      }
      row.name = name;
      row.payload = args.payload;
      row.updated_at = now;
      writeJson(PRESETS_KEY, presets);
      return { id: row.id };
    }
    const row: StoredPreset = {
      id: nextId(presets),
      name,
      payload: args.payload,
      updated_at: now,
    };
    presets.push(row);
    writeJson(PRESETS_KEY, presets);
    return { id: row.id };
  },

  async renameSectionPreset(args: { id: number; name: string }) {
    const name = checkName(args.name);
    const presets = readJson<StoredPreset[]>(PRESETS_KEY, []);
    const row = presets.find((p) => p.id === args.id);
    if (!row) throw new Error("That section preset isn't in your library.");
    row.name = name;
    row.updated_at = new Date().toISOString();
    writeJson(PRESETS_KEY, presets);
    return { id: row.id };
  },

  async deleteSectionPreset(args: { id: number }) {
    const presets = readJson<StoredPreset[]>(PRESETS_KEY, []);
    const next = presets.filter((p) => p.id !== args.id);
    if (next.length === presets.length) {
      throw new Error("That section preset isn't in your library.");
    }
    writeJson(PRESETS_KEY, next);
    return { ok: true };
  },
};

/** Same localStorage layer; kept as a separate export so the
 *  page-hide flush call site reads the same as the server build. */
export const apiKeepalive = api;
