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
//
// Every key carries the same "praesidium-css-editor-" prefix the UI's
// own browser keys use. That matters when this editor is hosted on a
// shared origin (e.g. sanaprae.github.io, where the profile editor
// lives under a sibling path): localStorage is per-origin, not
// per-path, so unprefixed keys would collide with the other app and
// both apps draw on one shared storage quota.
//
// The draft and interface-state keys are the UI's own unscoped keys,
// and getViewerState returns cacheKey: null so the UI writes no
// second, cache-namespaced copy of either — each is stored exactly
// once. On a shared quota, a duplicate draft copy is room saved
// designs can't use.
const PREFIX = "praesidium-css-editor-";
const DESIGNS_KEY = `${PREFIX}designs-v1`;
const PRESETS_KEY = `${PREFIX}section-presets-v1`;
const THEME_KEY = `${PREFIX}default-theme-v1`;
const UI_STATE_KEY = `${PREFIX}ui-v1`;
const DRAFT_KEY = `${PREFIX}draft-v1`;

// Earlier static builds spelled these keys with a colon prefix
// ("praesidium-css-editor:designs-v1", …) and kept the draft/UI/theme
// apart from the UI's cache keys. Move any such copies onto the
// current keys once, then drop the old ones so they stop taking
// quota. A current copy always wins over a legacy one.
const LEGACY_KEYS: [string, string][] = [
  // The ":static"-suffixed draft/UI keys an earlier build wrote twice
  // (once here, once as the UI's cache copy under the same key).
  [`${PREFIX}draft-v1:static`, DRAFT_KEY],
  [`${PREFIX}ui-v1:static`, UI_STATE_KEY],
  ["praesidium-css-editor:designs-v1", DESIGNS_KEY],
  ["praesidium-css-editor:section-presets-v1", PRESETS_KEY],
  ["praesidium-css-editor:default-theme-v1", THEME_KEY],
  ["praesidium-css-editor:ui-state-v1", UI_STATE_KEY],
  ["praesidium-css-editor:draft-v1", DRAFT_KEY],
];

function migrateLegacyKeys(): void {
  try {
    for (const [legacy, current] of LEGACY_KEYS) {
      const old = localStorage.getItem(legacy);
      if (old === null) continue;
      if (localStorage.getItem(current) === null) {
        localStorage.setItem(current, old);
      }
      localStorage.removeItem(legacy);
    }
  } catch {
    // Storage blocked or full mid-migration: leave the legacy copies
    // where they are and let normal reads/writes surface any problem.
  }
}

migrateLegacyKeys();

/**
 * Real write probe: canSave must not promise saving in a browser
 * that blocks storage (private mode, site data off) or whose shared
 * quota is already full. Writes and removes a one-byte key.
 */
function storageAvailable(): boolean {
  try {
    const probe = `${PREFIX}storage-probe`;
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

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

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    code === 22 ||
    code === 1014
  );
}

function writeValue(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // A failed setItem leaves the previous value untouched, so what
    // was already saved is still there; only this write didn't land.
    // Say which failure it was and how to recover, because on a
    // shared origin the quota can be filled by saved designs with
    // avatar images here or by another app on the same site.
    if (isQuotaError(error)) {
      throw new Error(
        "Browser storage is full, so that didn't save. Saved designs with avatar images take the most room — copy a design bundle from In / Out for anything you want to keep, delete saved designs or section presets you no longer need, then save again. Your current work is still in the editor.",
      );
    }
    throw new Error(
      "This browser refused to store that (storage may be blocked). Copy a design bundle from In / Out to keep your work.",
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

// Per-item caps. The UI's own save ceiling is ~150 KB total (see
// SAVE_PAYLOAD_LIMIT in App.tsx), avatar included: localStorage
// counts UTF-16, so a 400 KB payload costs ~800 KB of the ~5 MB
// quota this origin shares with the profile editor, and a handful
// of avatar designs could starve both apps. The payload cap here
// stays at 400 KB only so restoring a library backup made elsewhere
// (or duplicating an older, larger save) isn't refused outright;
// the avatar cap is the hard one. A larger avatar stays
// session-only and can still travel in a design bundle or library
// backup file, which never touches localStorage. Section presets
// stay under ~200 KB.
const DESIGN_PAYLOAD_LIMIT = 400_000;
const PRESET_PAYLOAD_LIMIT = 200_000;
const AVATAR_DATA_URL_LIMIT = 150_000;

function checkPayload(payload: string, what: string, limit: number): void {
  if (payload.length < 2 || payload.length > limit) {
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
  const avatar = (parsed as { avatarDataUrl?: unknown }).avatarDataUrl;
  if (typeof avatar === "string" && avatar.length > AVATAR_DATA_URL_LIMIT) {
    throw new Error(
      "That avatar image is too large to store with a saved design in this browser. It stays in the editor for this session, and a design bundle from In / Out can carry it.",
    );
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
      canSave: storageAvailable(),
    };
  },

  async saveDesign(args: {
    id: number | null;
    name: string;
    payload: string;
  }) {
    const name = checkName(args.name);
    checkPayload(args.payload, "design", DESIGN_PAYLOAD_LIMIT);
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
    return { themeId, canSave: storageAvailable() };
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
    return { themeId: args.themeId, canSave: storageAvailable() };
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
    // One browser, one library, one copy: cacheKey null tells the
    // UI not to write a second cache-namespaced draft/UI copy.
    return { uiState, draft, canSave: storageAvailable(), cacheKey: null };
  },

  async saveViewerState(args: { uiState?: string; draft?: string }) {
    // No size cap here beyond the browser's own quota. The draft
    // never carries the avatar image. A quota failure still
    // throws from writeValue below, which is how a full storage
    // surfaces in the interface.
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
      canSave: storageAvailable(),
    };
  },

  async saveSectionPreset(args: {
    id: number | null;
    name: string;
    payload: string;
  }) {
    const name = checkName(args.name);
    checkPayload(args.payload, "section", PRESET_PAYLOAD_LIMIT);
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
