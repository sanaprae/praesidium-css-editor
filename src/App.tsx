import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiKeepalive } from "./api";

// Static-hosted shims for the platform helpers the editor UI uses.
// There is no account on the hosted build: one browser, one library.
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
function SafeAreaTopScrim(_props: { backgroundColor?: string }) {
  return null;
}
async function getSpaceViewer(): Promise<{ you: { id: string; owner: boolean } }> {
  return { you: { id: "static", owner: true } };
}
import {
  BLOCK_LABELS,
  DEFAULT_CONFIG,
  DEFAULT_SECTIONS,
  FONTS,
  MATTER_KINDS,
  MATTER_LABELS,
  PRESETS,
  PRESET_CATEGORIES,
  SECTION_STYLE_KEYS,
  applySectionPreset,
  blockPanelBg,
  blockWarnings,
  cloneBlock,
  cloneSection,
  createBlock,
  generateHtml,
  globalContrastWarnings,
  loadSequence,
  matterOrderList,
  matterPresent,
  matterSlot,
  moveBlockOrder,
  orderBlocks,
  paletteHarmony,
  prettifyHtml,
  sanitizeConfig,
  sanitizeSections,
  type Block,
  type BlockType,
  type Config,
  type MatterKind,
  type Preset,
  type Section,
  type SectionPresetMode,
  type SectionStyle,
} from "./editor";
import { Accordion, ColorField, FontField, Group, MarkdownTextArea, Note, SelectField, Slider, TextField, Toggle } from "./controls";
import {
  DEFAULT_EDITOR_THEME,
  editorThemeForPreset,
  type EditorTheme,
} from "./editor-theme";
import { parseInlineHtml, parsePlaintext, sectionsToPlaintext } from "./importers";
import { BlockEditor } from "./block-controls";
import {
  base64ToBytes,
  buildCardJson,
  buildDescription,
  cardJsonToFields,
  descriptionPlainText,
  disabledMarkupIn,
  embedCardInPng,
  extractCardFromPng,
  hasUnsupportedHookLink,
  pngDimensions,
  previewHookPlainText,
  sanitizeCard,
  splitDescription,
  verifyCardPng,
  type CardFields,
  type CardVerification,
} from "./card";
import {
  canShareFile,
  isAppleTouchPlatform,
  preferredSaveMethod,
  shareFile,
  type SaveMethod,
} from "./save-file";

// Input limits the storage layer enforces (name: required, 120 chars).
const FIELDS = {
  saveDesign: { name: { maxLength: 120, required: true } },
  saveSectionPreset: { name: { maxLength: 120, required: true } },
  renameSectionPreset: { name: { maxLength: 120, required: true } },
  saveSharedTheme: { name: { maxLength: 120, required: true } },
  renameSharedTheme: { name: { maxLength: 120, required: true } },
};
const DRAFT_KEY = "praesidium-css-editor-draft-v1";
/** Fallback default-theme storage for a view the platform can't identify
 *  (bare share link): remembered in this browser only. Identified viewers
 *  keep their default on the server, per person. */
const DEFAULT_THEME_KEY = "praesidium-css-editor-default-theme-v1";
/**
 * Interface state (tab, accordions, preview settings, scroll) so leaving
 * and returning restores where the person was. The durable copy lives
 * on the server, private per person like saved designs (see
 * getViewerState/saveViewerState): on the hosted build both copies
 * are this browser's localStorage, so clearing browser data resets
 * the interface — Start here included. localStorage is also kept as
 * an instant-restore cache,
 * namespaced strictly by the server-verified per-person cacheKey
 * (UI_KEY + ":" + cacheKey, draft likewise) so two people sharing a
 * browser each get only their own place back. A view the platform
 * can't identify gets no cache namespace at all, and the legacy
 * unscoped keys are cleared rather than read for it. Stored copies
 * carry a `savedAt` stamp so the newer of the server/local copies
 * wins on load.
 */
const UI_KEY = "praesidium-css-editor-ui-v1";
/** Who viewed last on this browser, so their own scoped state can load
 *  synchronously next visit instead of the shared fallback copy. */
const LAST_VIEWER_KEY = "praesidium-css-editor-last-viewer-v1";
/** The companion profile-page editor, linked from the header so the
 *  two hosted editors read as one suite. */
const PROFILE_EDITOR_URL =
  "https://sanaprae.github.io/praesidium-janitor-profile-editor/";
/** Typical per-origin localStorage quota. Browsers vary, so the Saved
 *  meter presents it as approximate ("~5 MB"). */
const BROWSER_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024;

/**
 * Bytes this browser holds in localStorage for this site, counted the
 * way the quota is: every key and value, two bytes per character
 * (UTF-16). Counts the whole origin, not just this editor's keys —
 * on the hosted site both Praesidium editors share one quota, and
 * that shared total is what decides whether a save fits. Null when
 * storage can't be read at all.
 */
function measureLocalStorageBytes(): number | null {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === null) continue;
      total += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2;
    }
    return total;
  } catch {
    return null;
  }
}

function formatStorageBytes(bytes: number): string {
  if (bytes < 1024 * 1024)
    return `${Math.max(bytes === 0 ? 0 : 1, Math.round(bytes / 1024))} KB`;
  return `${Number((bytes / (1024 * 1024)).toFixed(2))} MB`;
}

interface LastViewer {
  id: string;
  owner: boolean;
  /** Server-verified cache namespace from the last visit, if known. */
  cacheKey: string | null;
}

function loadLastViewer(): LastViewer | null {
  try {
    const raw = localStorage.getItem(LAST_VIEWER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastViewer>;
    if (typeof parsed.id === "string" && parsed.id) {
      return {
        id: parsed.id,
        owner: parsed.owner === true,
        cacheKey:
          typeof parsed.cacheKey === "string" && parsed.cacheKey
            ? parsed.cacheKey
            : null,
      };
    }
  } catch {
    // corrupted/blocked: treat as no marker
  }
  return null;
}
/** Narrowest pane where editor + preview can sit side by side. Below this
 * (true phone widths) the layout stays single-pane with the bottom nav. */
const SPLIT_MIN_WIDTH = 700;

type Tab = "preview" | "style" | "content" | "export" | "saved";
type Panel = Exclude<Tab, "preview">;
type PreviewWidth = "fit" | "phone" | "desktop";

/** Accordion state nested inside one Content section. */
interface NestedSectionUi {
  blocksOpen: boolean;
  openBlockId: string | null;
  styleOpen: boolean;
  styleGroup: string | null;
}

interface UiState {
  tab: Tab;
  /** Last editor panel, shown in split view when tab is Preview. */
  panel: Panel;
  splitView: boolean | null;
  previewWidth: PreviewWidth;
  pageDark: boolean;
  styleGroup: string | null;
  contentGroup: string | null;
  exportGroup: string | null;
  nested: Record<string, NestedSectionUi>;
  editorScroll: number;
  previewScrollTop: number;
  previewScrollLeft: number;
  windowScroll: number;
  themeId: string | null;
  startHere: boolean | null;
  /** Starred preset names, private per person like the rest of this. */
  presetFavorites: string[];
  /** Recently applied preset names, most recent first (capped). */
  presetRecent: string[];
  /** Preset picker: "all" | "favorites" | "recent" | a category name. */
  presetShow: string;
  /** Preset picker sort: "category" | "name" | "recent" | "favorites". */
  presetSort: string;
  presetView: "grid" | "list";
  currentId: number | null;
  /** When this copy was written; the newer of server/local wins. */
  savedAt: number;
}

// Every Group title in each tab must appear in its list below:
// sanitizeUiState drops unknown open-group ids, and it runs on every
// open change, so a missing title makes that group impossible to open.
const STYLE_GROUPS = [
  "Presets",
  "Frame & layout",
  "Background & texture",
  "Banner & caption",
  "Title & subtitle",
  "Headings",
  "Body text",
  "Emphasis & drop caps",
  "Section panels & accents",
  "Collapsible sections",
  "Footer",
  "What inline export can't do",
];
const EXPORT_GROUPS = [
  "Bring content in",
  "Export order",
  "Character card (PNG)",
  "Take it back out",
];
const CONTENT_GROUPS = [
  "Title, subtitle, banner & footer",
  "Section style uniformity",
  "Add & reset sections",
  "Section presets",
  "Export order",
];
const SECTION_STYLE_GROUPS = [
  "Heading",
  "Body text",
  "Emphasis & links",
  "Drop cap",
  "Section panel",
];

function scrollValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(10_000_000, value))
    : 0;
}

function groupValue(value: unknown, known: string[]): string | null {
  return typeof value === "string" && known.includes(value) ? value : null;
}

/**
 * Validate stored interface state against what exists now: unknown tabs
 * and groups fall back to defaults, and references to sections or blocks
 * that no longer exist are dropped rather than restored as ghosts.
 */
/** Stored preset names that still exist, deduped, order kept. */
function presetNameList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (
      typeof item === "string" &&
      !seen.has(item) &&
      PRESETS.some((p) => p.name === item)
    ) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeUiState(raw: unknown, sections: Section[]): UiState {
  const fallback: UiState = {
    tab: "preview",
    panel: "style",
    splitView: null,
    previewWidth: "fit",
    pageDark: true,
    styleGroup: null,
    contentGroup: null,
    exportGroup: null,
    nested: {},
    editorScroll: 0,
    previewScrollTop: 0,
    previewScrollLeft: 0,
    windowScroll: 0,
    themeId: null,
    startHere: null,
    presetFavorites: [],
    presetRecent: [],
    presetShow: "all",
    presetSort: "category",
    presetView: "grid",
    currentId: null,
    savedAt: 0,
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const r = raw as Record<string, unknown>;
  const tabs: Tab[] = ["preview", "style", "content", "export", "saved"];
  const panels: Panel[] = ["style", "content", "export", "saved"];
  // The footer line moved into the first Content group; map the old
  // group names so a restored place lands in the renamed group.
  const renamedContentGroup =
    r.contentGroup === "Title, subtitle & banner"
      ? "Title, subtitle, banner & footer"
      : r.contentGroup === "Add, reset & footer"
        ? "Add & reset sections"
        : r.contentGroup;
  let contentGroup = groupValue(renamedContentGroup, CONTENT_GROUPS);
  if (typeof r.contentGroup === "string") {
    const match = /^content-section-(\d+)$/.exec(r.contentGroup);
    if (match && Number(match[1]) < sections.length) contentGroup = r.contentGroup;
  }
  const nested: Record<string, NestedSectionUi> = {};
  if (r.nested && typeof r.nested === "object" && !Array.isArray(r.nested)) {
    for (const [key, value] of Object.entries(r.nested as Record<string, unknown>)) {
      const idx = Number(key);
      const section = sections[idx];
      if (!Number.isInteger(idx) || idx < 0 || !section) continue;
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const n = value as Record<string, unknown>;
      const openBlockId =
        typeof n.openBlockId === "string" &&
        (section.blocks ?? []).some((b) => b.id === n.openBlockId)
          ? n.openBlockId
          : null;
      nested[String(idx)] = {
        blocksOpen: n.blocksOpen === true,
        openBlockId,
        styleOpen: n.styleOpen === true,
        styleGroup: groupValue(n.styleGroup, SECTION_STYLE_GROUPS),
      };
    }
  }
  return {
    tab: tabs.includes(r.tab as Tab) ? (r.tab as Tab) : fallback.tab,
    panel: panels.includes(r.panel as Panel) ? (r.panel as Panel) : fallback.panel,
    splitView: typeof r.splitView === "boolean" ? r.splitView : null,
    previewWidth:
      r.previewWidth === "phone" || r.previewWidth === "desktop"
        ? r.previewWidth
        : "fit",
    pageDark: typeof r.pageDark === "boolean" ? r.pageDark : true,
    styleGroup: groupValue(r.styleGroup, STYLE_GROUPS),
    contentGroup,
    exportGroup: groupValue(r.exportGroup, EXPORT_GROUPS),
    nested,
    editorScroll: scrollValue(r.editorScroll),
    previewScrollTop: scrollValue(r.previewScrollTop),
    previewScrollLeft: scrollValue(r.previewScrollLeft),
    windowScroll: scrollValue(r.windowScroll),
    themeId:
      r.themeId === "default" ||
      (typeof r.themeId === "string" && PRESETS.some((p) => p.name === r.themeId))
        ? (r.themeId as string)
        : null,
    startHere: typeof r.startHere === "boolean" ? r.startHere : null,
    presetFavorites: presetNameList(r.presetFavorites),
    presetRecent: presetNameList(r.presetRecent).slice(0, 8),
    presetShow:
      r.presetShow === "favorites" ||
      r.presetShow === "recent" ||
      (typeof r.presetShow === "string" &&
        (PRESET_CATEGORIES as readonly string[]).includes(r.presetShow))
        ? (r.presetShow as string)
        : "all",
    presetSort:
      r.presetSort === "name" ||
      r.presetSort === "recent" ||
      r.presetSort === "favorites"
        ? r.presetSort
        : "category",
    presetView: r.presetView === "list" ? "list" : "grid",
    currentId:
      typeof r.currentId === "number" &&
      Number.isInteger(r.currentId) &&
      r.currentId > 0
        ? r.currentId
        : null,
    savedAt:
      typeof r.savedAt === "number" && Number.isFinite(r.savedAt) && r.savedAt > 0
        ? r.savedAt
        : 0,
  };
}

function loadUiState(key: string, sections: Section[]): UiState | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return sanitizeUiState(JSON.parse(raw), sections);
  } catch {
    // corrupted or blocked storage: caller falls back to defaults
  }
  return null;
}

function storeValue(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage full/blocked: the server copy is the durable one anyway
  }
}

function readValue(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function removeValue(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // storage blocked: nothing cached to clear
  }
}

/** Legacy unscoped draft/UI copies predate per-person cache namespaces
 *  and could belong to whoever used this browser last. They are only
 *  ever read once, by this browser's owner migrating into their
 *  scoped namespace; for anyone else they are cleared, never read. */
function clearLegacyUnscopedCache() {
  removeValue(DRAFT_KEY);
  removeValue(UI_KEY);
}

/** The `savedAt` stamp on a stored UI/draft JSON copy, 0 when absent. */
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

/** A stored copy of `json` stamped with when it was written. */
function withSavedAt(json: string, at: number): string {
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return JSON.stringify({ ...parsed, savedAt: at });
  } catch {
    return json;
  }
}

/** Content identity of a stored copy, ignoring its `savedAt` stamp, so
 *  re-writing unchanged state doesn't count as a change. */
function contentKeyOf(json: string): string {
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    delete parsed.savedAt;
    return JSON.stringify(parsed);
  } catch {
    return json;
  }
}

interface Snapshot {
  name: string;
  config: Config;
  sections: Section[];
  /** Character-card fields. Older saved designs/drafts have none. */
  card: CardFields;
}

/**
 * The card avatar image, held as PNG bytes. It lives outside the snapshot
 * (and undo history) because it can be large: it is written into a saved
 * design or bundle only when it fits, and otherwise kept for the session.
 */
interface AvatarImage {
  id: number;
  pngBytes: Uint8Array;
  dataUrl: string;
  width: number;
  height: number;
  fileName: string;
}

// Browser-storage save ceiling, avatar included: localStorage is
// shared with sibling apps on this origin and counted in UTF-16,
// so ~150k characters keeps a handful of avatar designs from
// exhausting the quota. Larger avatars stay session-only and can
// still travel in a design bundle or library backup file.
const SAVE_PAYLOAD_LIMIT = 150_000;
// A bundle is a file, so it can carry a much larger avatar than a save.
const BUNDLE_AVATAR_LIMIT = 3_000_000;
const AVATAR_MAX_DIMENSION = 1024;

/** Parse a stored draft copy (local or server); null when unreadable. */
function parseDraftRaw(raw: string | null | undefined): Snapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Snapshot>;
    if (parsed.config && Array.isArray(parsed.sections)) {
      return {
        name: typeof parsed.name === "string" ? parsed.name : "Untitled design",
        config: sanitizeConfig(parsed.config),
        sections: sanitizeSections(parsed.sections),
        card: sanitizeCard(parsed.card),
      };
    }
  } catch {
    // unreadable copy: caller falls back
  }
  return null;
}

function freshDraft(): Snapshot {
  return {
    name: "Untitled design",
    config: DEFAULT_CONFIG,
    sections: DEFAULT_SECTIONS,
    card: sanitizeCard(undefined),
  };
}

/** Content identity of a draft, in the same field order the editor's
 *  snapshot uses, so the two can be compared directly. */
function draftContentKey(draft: Snapshot): string {
  return JSON.stringify({
    name: draft.name,
    config: draft.config,
    sections: draft.sections,
    card: draft.card,
  });
}

/**
 * The untouched sample draft, normalized the way a stored copy is read
 * back. A pristine copy must never win over real work just because it
 * was stamped later — a visit that opened on defaults (restore still
 * in flight, storage dropped, a second stale instance flushing on
 * hide) would otherwise poison every later visit with the empty
 * display, even while saved designs and interface state restore fine.
 */
const PRISTINE_DRAFT_KEY = draftContentKey(
  parseDraftRaw(JSON.stringify(freshDraft())) ?? freshDraft(),
);

function isPristineDraft(draft: Snapshot): boolean {
  return draftContentKey(draft) === PRISTINE_DRAFT_KEY;
}

/** Interface state nobody has touched yet: signpost up, no group open,
 *  no design loaded. Same anti-poison rule as the pristine draft. */
function isDefaultUi(ui: UiState): boolean {
  return (
    ui.tab === "preview" &&
    ui.panel === "style" &&
    ui.styleGroup === null &&
    ui.contentGroup === null &&
    ui.exportGroup === null &&
    Object.keys(ui.nested).length === 0 &&
    ui.currentId === null &&
    ui.presetFavorites.length === 0 &&
    ui.presetRecent.length === 0 &&
    ui.startHere !== false
  );
}

function loadDraft(key: string = DRAFT_KEY): Snapshot {
  return parseDraftRaw(readValue(key)) ?? freshDraft();
}

function makeAvatar(
  id: number,
  pngBytes: Uint8Array,
  fileName: string,
  dims?: { width: number; height: number },
): AvatarImage {
  const size = dims ?? pngDimensions(pngBytes) ?? { width: 0, height: 0 };
  return {
    id,
    pngBytes,
    dataUrl: `data:image/png;base64,${bytesToBase64(pngBytes)}`,
    width: size.width,
    height: size.height,
    fileName,
  };
}

/** Restore an avatar stored as a PNG data URL in a design/bundle, if valid. */
function avatarFromDataUrl(id: number, value: unknown): AvatarImage | null {
  if (typeof value !== "string") return null;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (!match) return null;
  try {
    const bytes = base64ToBytes(match[1]!);
    if (!pngDimensions(bytes)) return null;
    return makeAvatar(id, bytes, "Stored avatar");
  } catch {
    return null;
  }
}

/**
 * Convert an uploaded PNG/JPG/WebP to PNG bytes for embedding, preserving
 * aspect ratio and capping the longest side. Small images are not upscaled.
 */
async function fileToAvatarPng(
  file: File,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  let bitmap: ImageBitmap | null = null;
  let objectUrl: string | null = null;
  let source: CanvasImageSource;
  let naturalWidth: number;
  let naturalHeight: number;
  try {
    bitmap = await createImageBitmap(file);
    source = bitmap;
    naturalWidth = bitmap.width;
    naturalHeight = bitmap.height;
  } catch {
    objectUrl = URL.createObjectURL(file);
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("That image couldn't be read."));
      img.src = objectUrl!;
    });
    source = img;
    naturalWidth = img.naturalWidth;
    naturalHeight = img.naturalHeight;
  }
  try {
    if (!naturalWidth || !naturalHeight) {
      throw new Error("That image couldn't be read.");
    }
    const scale = Math.min(
      1,
      AVATAR_MAX_DIMENSION / Math.max(naturalWidth, naturalHeight),
    );
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image conversion isn't available here.");
    context.drawImage(source, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("That image couldn't be converted to PNG.");
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width,
      height,
    };
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

function CardTextArea({
  label,
  value,
  placeholder,
  rows = 4,
  hint,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  rows?: number;
  hint?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <textarea
        aria-label={label}
        className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm font-normal text-[var(--text)]"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint ? (
        <span className="text-[13px] font-normal leading-relaxed text-[var(--dim)]">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

/** Greeting editor: character + rough token count, optional chat-bubble
 *  preview with {{char}}/{{user}} macros filled in. */
function GreetingField({
  label,
  value,
  rows = 5,
  placeholder,
  charName,
  onChange,
}: {
  label: string;
  value: string;
  rows?: number;
  placeholder?: string;
  charName: string;
  onChange: (v: string) => void;
}) {
  const [preview, setPreview] = useState(false);
  const tokens = Math.ceil(value.length / 4);
  const filled = value
    .replace(/\{\{char\}\}/gi, charName.trim() || "Character")
    .replace(/\{\{user\}\}/gi, "User");
  const renderInline = (text: string, keyPrefix: string): ReactNode[] =>
    text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**"))
        return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2)
        return <em key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</em>;
      return <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment>;
    });
  return (
    <div className="flex flex-col gap-1">
      <CardTextArea
        label={label}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={onChange}
      />
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--dim)]">
        <span>
          {value.length.toLocaleString()} characters · ~{tokens.toLocaleString()}{" "}
          tokens (rough, length ÷ 4)
        </span>
        <button
          type="button"
          aria-label={`${preview ? "Hide" : "Preview"} ${label} as chat bubble`}
          aria-pressed={preview}
          className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)]"
          onClick={() => setPreview((v) => !v)}
        >
          {preview ? "Hide chat bubble" : "Preview as chat bubble"}
        </button>
      </div>
      {preview && (
        <div className="flex flex-col gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">
            {charName.trim() || "Character"}
          </p>
          <div className="max-w-[92%] self-start rounded-2xl rounded-bl-md border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text)]">
            {filled.trim()
              ? filled
                  .split(/\n\s*\n/)
                  .map((para, i) => (
                    <p key={i} className={i ? "mt-2 whitespace-pre-wrap break-words" : "whitespace-pre-wrap break-words"}>
                      {renderInline(para, `p${i}`)}
                    </p>
                  ))
              : "Nothing yet — the bubble fills as you type."}
          </div>
          <p className="text-xs text-[var(--dim)]">
            Macros shown filled: {"{{char}}"} → {charName.trim() || "Character"},{" "}
            {"{{user}}"} → User. The card keeps the literal macros.
          </p>
        </div>
      )}
    </div>
  );
}

const ALIGN = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
  { label: "Justified", value: "justify" },
];
const BORDER_STYLES = ["solid", "double", "dashed", "dotted", "groove", "ridge", "inset", "outset"].map(
  (s) => ({ label: s[0]!.toUpperCase() + s.slice(1), value: s }),
);
const CASE_OPTIONS = [
  { label: "As typed", value: "none" },
  { label: "UPPERCASE", value: "uppercase" },
  { label: "lowercase", value: "lowercase" },
  { label: "Capitalize Each Word", value: "capitalize" },
];
// One set of ranges/units for every text element, global or per-section,
// so comparable controls behave comparably wherever they appear.
const SIZE_RANGE = { min: 10, max: 64, step: 0.5, unit: "px" };
const WEIGHT_RANGE = { min: 300, max: 900, step: 100, unit: "" };
const SPACING_RANGE = { min: -2, max: 10, step: 0.1, unit: "px" };
const LINE_RANGE = { min: 0.8, max: 2.6, step: 0.05, unit: "" };
const DROP_GAP_RANGE = { min: 0, max: 40, step: 1, unit: "px" };
const DROP_TOP_RANGE = { min: -20, max: 30, step: 1, unit: "px" };
const DROP_LINE_RANGE = { min: 0.5, max: 1.6, step: 0.01, unit: "" };

const TEXT_EFFECTS = [
  { label: "None", value: "none" },
  { label: "Engraved (carved shadow)", value: "engraved" },
  { label: "Neon glow", value: "neon" },
  { label: "Foil gradient", value: "foil" },
  { label: "Chromatic split (static)", value: "chromatic" },
  { label: "Pixel (hard offset shadow)", value: "pixel" },
  { label: "Sticker (halo outline)", value: "sticker" },
  { label: "Embossed (raised rim)", value: "embossed" },
  { label: "Underline fade (gradient rule)", value: "underline-fade" },
  { label: "Double shadow (soft depth)", value: "double-shadow" },
];
const BLOCKQUOTE_STYLES = [
  { label: "Accent bar", value: "bar" },
  { label: "Tinted panel", value: "panel" },
  { label: "Ledger (ruled, mono)", value: "ledger" },
  { label: "Plain indent", value: "plain" },
];
const LIST_STYLES = [
  { label: "Bullets (disc)", value: "disc" },
  { label: "Dashes", value: "dash" },
  { label: "Diamonds", value: "diamond" },
  { label: "Numbered", value: "number" },
];
const PANEL_SHAPES = [
  { label: "Rounded", value: "rounded" },
  { label: "Clipped corners", value: "clipped" },
  { label: "Torn / irregular", value: "torn" },
  { label: "Arch top", value: "arch" },
  { label: "Double ring (inner)", value: "double" },
  { label: "Square", value: "none" },
];
const PANEL_SURFACES = [
  { label: "Flat panel color", value: "none" },
  { label: "Dossier / case folder", value: "dossier" },
  { label: "Paper / parchment", value: "paper" },
  { label: "Scrapbook page", value: "scrapbook" },
  { label: "Scanlines (dashed edge)", value: "scanlines" },
  { label: "Glass (translucent)", value: "glass" },
  { label: "Hard offset shadow", value: "hard-shadow" },
  { label: "Pinstripe + glow", value: "pinstripe" },
  { label: "Rocker denim + stitching", value: "rocker" },
  { label: "Double frame + vignette", value: "double-frame" },
  { label: "Haunted mist + vignette", value: "haunted" },
  { label: "Graveyard headstone", value: "headstone" },
  { label: "Dark vignette", value: "vignette" },
  { label: "Book cover (gilt frame + spine)", value: "gilt-frame" },
  { label: "Stained-glass top strip", value: "stained-glass" },
  { label: "Ruled index card", value: "ruled" },
  { label: "Recipe card (parchment + gingham trim)", value: "recipe-card" },
  { label: "Grid / blueprint", value: "grid" },
  { label: "Iron grille", value: "grille" },
  { label: "Hazard edge bands", value: "hazard" },
  { label: "Neon tube glow", value: "neon" },
  { label: "Retro window (title bar + status bar)", value: "window" },
  { label: "CRT screen (scanlines + grille)", value: "crt" },
  { label: "Ticket stub (perforated)", value: "ticket" },
  { label: "Marquee bulbs", value: "marquee" },
  { label: "Frosted corners", value: "frost" },
  { label: "Chalkboard", value: "chalk" },
  { label: "Poster sunburst", value: "poster" },
  { label: "Noir blinds + streetlamp", value: "noir" },
  { label: "Book page (spine + page edges)", value: "book-page" },
  { label: "Bottle label (double-ruled)", value: "label" },
  { label: "Polaroid mat (thick chin)", value: "polaroid" },
  { label: "Evidence photo (red pushpin)", value: "evidence" },
  { label: "Zine page (duct tape + halftone)", value: "zine" },
  { label: "Séance photo (fog + curled corner)", value: "seance" },
  { label: "Brass plate (riveted edges)", value: "brass-plate" },
];
const CHIP_SHAPES = [
  { label: "Pill", value: "pill" },
  { label: "Patch (stitched, uppercase)", value: "patch" },
  { label: "Rounded", value: "rounded" },
  { label: "Square", value: "square" },
  { label: "Neon glow (uppercase)", value: "neon" },
];
const IMAGE_FILTERS = [
  { label: "None", value: "none" },
  { label: "Muted (part grayscale)", value: "muted" },
  { label: "Near-monochrome", value: "mono" },
  { label: "Sepia", value: "sepia" },
  { label: "Extra contrast", value: "contrast" },
];
const DIVIDER_KINDS = [
  { label: "Ornaments", value: "ornament" },
  { label: "Fading line", value: "fade" },
  { label: "Plain line", value: "rule" },
  { label: "Hazard stripes", value: "hazard" },
  { label: "Iron rule", value: "iron" },
  { label: "Retro taskbar", value: "taskbar" },
  { label: "Marquee bulbs", value: "bulbs" },
  { label: "Scallop edge", value: "scallop" },
];

const ORNAMENTS = ["", "❦", "❧", "✦", "✧", "†", "·", "—", "❄", "☙", "⁂", "◆", "◇", "✿"].map(
  (o) => ({ label: o === "" ? "None" : o, value: o }),
);

// ---------- shared text-style controls ----------
// Every text element (title, subtitle, heading, body, caption, footer) and
// every per-section override exposes the same controls in the same order,
// with the same labels, units, and ranges.

type SetConfig = <K extends keyof Config>(key: K, value: Config[K]) => void;

interface TextKeys {
  font: keyof Config;
  size: keyof Config;
  weight: keyof Config;
  italic: keyof Config;
  transform: keyof Config;
  spacing: keyof Config;
  color: keyof Config;
  align: keyof Config;
  lineHeight: keyof Config;
}

function TextStyleControls({
  prefix,
  config,
  keys,
  set,
}: {
  prefix: string;
  config: Config;
  keys: TextKeys;
  set: SetConfig;
}) {
  const str = (k: keyof Config) => config[k] as string;
  const num = (k: keyof Config) => config[k] as number;
  const bool = (k: keyof Config) => config[k] as boolean;
  return (
    <>
      <FontField
        label={`${prefix} font`}
        value={str(keys.font)}
        options={FONTS}
        onChange={(v) => set(keys.font, v as never)}
      />
      <Slider label={`${prefix} size`} value={num(keys.size)} {...SIZE_RANGE} onChange={(v) => set(keys.size, v as never)} />
      <Slider label={`${prefix} weight`} value={num(keys.weight)} {...WEIGHT_RANGE} onChange={(v) => set(keys.weight, v as never)} />
      <Toggle label={`Italic ${prefix.toLowerCase()}`} value={bool(keys.italic)} onChange={(v) => set(keys.italic, v as never)} />
      <SelectField label={`${prefix} case`} value={str(keys.transform)} options={CASE_OPTIONS} onChange={(v) => set(keys.transform, v as never)} />
      <Slider label={`${prefix} letter spacing`} value={num(keys.spacing)} {...SPACING_RANGE} onChange={(v) => set(keys.spacing, v as never)} />
      <ColorField label={`${prefix} color`} value={str(keys.color)} onChange={(v) => set(keys.color, v as never)} />
      <SelectField label={`${prefix} alignment`} value={str(keys.align)} options={ALIGN} onChange={(v) => set(keys.align, v as never)} />
      <Slider label={`${prefix} line height`} value={num(keys.lineHeight)} {...LINE_RANGE} onChange={(v) => set(keys.lineHeight, v as never)} />
    </>
  );
}

/** Wraps one per-section override control with its inherit/reset state. */
function Override({
  name,
  overridden,
  onReset,
  children,
}: {
  name: string;
  overridden: boolean;
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {children}
      {overridden ? (
        <button
          type="button"
          aria-label={`Reset ${name} to inherit`}
          className="self-start rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)]"
          onClick={onReset}
        >
          ↩ Reset to inherit
        </button>
      ) : (
        <span className="text-xs text-[var(--dim)]">Inherited from global style</span>
      )}
    </div>
  );
}

function SectionStyleEditor({
  section,
  index,
  config,
  update,
  clear,
  resetAll,
  openGroup,
  onOpenGroupChange,
}: {
  section: Section;
  index: number;
  config: Config;
  update: (key: keyof SectionStyle, value: SectionStyle[keyof SectionStyle]) => void;
  clear: (key: keyof SectionStyle) => void;
  resetAll: () => void;
  /** Which override sub-group is open; lifted so it can be restored. */
  openGroup: string | null;
  onOpenGroupChange: (id: string | null) => void;
}) {
  const style = section.style ?? {};
  const eff: Config = { ...config, ...style };
  const active = Object.keys(style).length;
  const prefix = `Section ${index + 1}`;

  const wrap = (key: keyof SectionStyle, label: string, control: ReactNode) => (
    <Override
      key={key}
      name={`${prefix} ${label.toLowerCase()}`}
      overridden={key in style}
      onReset={() => clear(key)}
    >
      {control}
    </Override>
  );
  const slider = (
    key: keyof SectionStyle,
    label: string,
    range: { min: number; max: number; step: number; unit: string },
  ) =>
    wrap(
      key,
      label,
      <Slider
        label={label}
        ariaLabel={`${prefix} ${label.toLowerCase()}`}
        value={eff[key] as number}
        {...range}
        onChange={(v) => update(key, v)}
      />,
    );
  const select = (
    key: keyof SectionStyle,
    label: string,
    options: { label: string; value: string }[],
  ) =>
    wrap(
      key,
      label,
      <SelectField
        label={label}
        ariaLabel={`${prefix} ${label.toLowerCase()}`}
        value={eff[key] as string}
        options={options}
        onChange={(v) => update(key, v)}
      />,
    );
  const color = (key: keyof SectionStyle, label: string) =>
    wrap(
      key,
      label,
      <ColorField
        label={label}
        ariaLabel={`${prefix} ${label.toLowerCase()}`}
        value={eff[key] as string}
        onChange={(v) => update(key, v)}
      />,
    );
  const toggle = (key: keyof SectionStyle, label: string) =>
    wrap(
      key,
      label,
      <Toggle
        label={label}
        ariaLabel={`${prefix} ${label.toLowerCase()}`}
        value={eff[key] as boolean}
        onChange={(v) => update(key, v)}
      />,
    );
  const font = (key: keyof SectionStyle, label: string) =>
    wrap(
      key,
      label,
      <FontField
        label={label}
        ariaLabel={`${prefix} ${label.toLowerCase()}`}
        value={eff[key] as string}
        options={FONTS}
        onChange={(v) => update(key, v)}
      />,
    );
  // Same nine controls, same order/ranges as the global text groups.
  const textSet = (keys: Record<keyof TextKeys, keyof SectionStyle>, labelPrefix: string) => (
    <>
      {font(keys.font, `${labelPrefix} font`)}
      {slider(keys.size, `${labelPrefix} size`, SIZE_RANGE)}
      {slider(keys.weight, `${labelPrefix} weight`, WEIGHT_RANGE)}
      {toggle(keys.italic, `Italic ${labelPrefix.toLowerCase()}`)}
      {select(keys.transform, `${labelPrefix} case`, CASE_OPTIONS)}
      {slider(keys.spacing, `${labelPrefix} letter spacing`, SPACING_RANGE)}
      {color(keys.color, `${labelPrefix} color`)}
      {select(keys.align, `${labelPrefix} alignment`, ALIGN)}
      {slider(keys.lineHeight, `${labelPrefix} line height`, LINE_RANGE)}
    </>
  );

  const dropMode =
    style.dropCap === undefined ? "inherit" : style.dropCap === "none" ? "off" : "on";
  const panelMode =
    style.sectionPanel === undefined ? "inherit" : style.sectionPanel ? "on" : "off";

  return (
    <Group
      title="Style overrides for this section"
      hint={active > 0 ? `${active} active` : "all inherited from global style"}
    >
        <Note>
          Everything here starts inherited from the global Style tab. Change a
          control to override it for this section only; “Reset to inherit”
          hands it back. The preview and the exported HTML use the same values.
        </Note>
        <button
          type="button"
          aria-label={`Reset all section ${index + 1} style overrides to inherit`}
          className="self-start rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)] disabled:opacity-40"
          disabled={active === 0}
          onClick={resetAll}
        >
          Reset all overrides in this section
        </button>

        <Accordion openId={openGroup} onOpenChange={onOpenGroupChange}>
        <Group title="Heading">
          {textSet(
            {
              font: "headingFont", size: "headingSize", weight: "headingWeight",
              italic: "headingItalic", transform: "headingTransform",
              spacing: "headingSpacing", color: "headingColor",
              align: "headingAlign", lineHeight: "headingLineHeight",
            },
            "Heading",
          )}
          {slider("headingMarginTop", "Space above heading", { min: 0, max: 64, step: 1, unit: "px" })}
          {slider("headingMarginBottom", "Space below heading", { min: 0, max: 64, step: 1, unit: "px" })}
          {select("headingRule", "Heading rule", [
            { label: "Lines either side", value: "sides" },
            { label: "Line below", value: "below" },
            { label: "Line above", value: "above" },
            { label: "Lines above & below", value: "both" },
            { label: "None", value: "none" },
          ])}
          {select("ruleStyle", "Rule style", BORDER_STYLES)}
          {slider("ruleWidth", "Rule thickness", { min: 1, max: 6, step: 1, unit: "px" })}
          {color("ruleColor", "Rule color")}
          {slider("ruleOpacity", "Rule opacity", { min: 0, max: 100, step: 1, unit: "%" })}
          {slider("ruleLength", "Rule length (above/below rules)", { min: 10, max: 100, step: 1, unit: "%" })}
          {select("ornament", "Ornament beside heading", ORNAMENTS)}
          {color("ornamentColor", "Ornament color")}
          {slider("headingShadowBlur", "Heading glow", { min: 0, max: 32, step: 1, unit: "px" })}
          {color("headingShadowColor", "Glow color")}
          {slider("headingShadowOpacity", "Glow opacity", { min: 0, max: 100, step: 1, unit: "%" })}
          {select("headingEffect", "Heading effect", TEXT_EFFECTS)}
          {color("headingEffectColor", "Effect color")}
          <Note>
            An effect replaces the plain glow. Foil clips a gradient to the
            letters; chromatic is a still split shadow — the hover version
            can't be expressed in inline styles.
          </Note>
        </Group>

        <Group title="Body text">
          {textSet(
            {
              font: "bodyFont", size: "bodySize", weight: "bodyWeight",
              italic: "bodyItalic", transform: "bodyTransform",
              spacing: "bodyLetterSpacing", color: "bodyColor",
              align: "bodyAlign", lineHeight: "lineHeight",
            },
            "Body",
          )}
          {slider("paraGap", "Paragraph spacing", { min: 0, max: 64, step: 1, unit: "px" })}
          {slider("firstLineIndent", "First-line indent", { min: -2, max: 4, step: 0.25, unit: "em" })}
          {toggle("firstParaLeadIn", "Small-caps lead-in (first paragraph)")}
          {select("blockquoteStyle", "Blockquote style (> lines)", BLOCKQUOTE_STYLES)}
          {color("blockquoteColor", "Blockquote accent color")}
          {select("listStyle", "List marker style (- or 1. lines)", LIST_STYLES)}
          {color("listMarkerColor", "List marker color")}
          <Note>
            Start lines with &gt; for a blockquote, - for bullets, or 1. for a
            numbered list. The lead-in sets the first paragraph's opening
            words in small caps (skipped when a drop cap is on).
          </Note>
        </Group>

        <Group title="Emphasis & links">
          {color("strongColor", "Bold color")}
          {slider("strongWeight", "Bold weight", WEIGHT_RANGE)}
          {toggle("strongItalic", "Italic bold")}
          {color("emColor", "Emphasis color")}
          {slider("emWeight", "Emphasis weight", WEIGHT_RANGE)}
          {toggle("emItalic", "Italic emphasis")}
          {color("linkColor", "Link color")}
          {slider("linkWeight", "Link weight", WEIGHT_RANGE)}
          {toggle("linkItalic", "Italic links")}
          {toggle("linkUnderline", "Underline links")}
          {(() => {
            const harmony = paletteHarmony(eff);
            return (
              <div className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
                <p className="text-sm font-medium text-[var(--text)]">
                  Palette harmony helper
                </p>
                <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                  Readable bold / emphasis / link colors derived from this
                  section's accents on its panel ({harmony.panelBg}): bold{" "}
                  {harmony.strongColor} ({harmony.ratios.strong.toFixed(1)}:1),
                  emphasis {harmony.emColor} ({harmony.ratios.em.toFixed(1)}:1),
                  link {harmony.linkColor} ({harmony.ratios.link.toFixed(1)}:1).
                </p>
                <button
                  type="button"
                  aria-label={`${prefix} apply palette harmony colors`}
                  className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
                  onClick={() => {
                    update("strongColor", harmony.strongColor);
                    update("emColor", harmony.emColor);
                    update("linkColor", harmony.linkColor);
                  }}
                >
                  Apply harmony colors to this section
                </button>
              </div>
            );
          })()}
        </Group>

        <Group title="Drop cap">
          <SelectField
            label="Drop cap in this section"
            ariaLabel={`${prefix} drop cap mode`}
            value={dropMode}
            options={[
              { label: "Inherit global setting", value: "inherit" },
              { label: "On", value: "on" },
              { label: "Off", value: "off" },
            ]}
            onChange={(v) => {
              if (v === "inherit") clear("dropCap");
              else update("dropCap", v === "on" ? "each" : "none");
            }}
          />
          {font("dropCapFont", "Drop cap font")}
          {slider("dropCapSize", "Drop cap size", { min: 1, max: 6, step: 0.1, unit: "em" })}
          {slider("dropCapWeight", "Drop cap weight", WEIGHT_RANGE)}
          {toggle("dropCapItalic", "Italic drop cap")}
          {color("dropCapColor", "Drop cap color")}
          {slider("dropCapGap", "Drop cap gap to text", DROP_GAP_RANGE)}
          <Note>
            At 0 the text sits right against the cap; the gap never goes
            negative, so the cap can't overlap the following letters. In
            centered or right-aligned sections the cap stays anchored
            beside the first word instead of floating to the left edge.
          </Note>
          {slider("dropCapTop", "Drop cap top offset", DROP_TOP_RANGE)}
          {slider("dropCapLineHeight", "Drop cap line height", DROP_LINE_RANGE)}
        </Group>

        <Group title="Section panel">
          <SelectField
            label="Panel behind this section"
            ariaLabel={`${prefix} panel mode`}
            value={panelMode}
            options={[
              { label: "Inherit global setting", value: "inherit" },
              { label: "On", value: "on" },
              { label: "Off", value: "off" },
            ]}
            onChange={(v) => {
              if (v === "inherit") clear("sectionPanel");
              else update("sectionPanel", v === "on");
            }}
          />
          {color("panelBgColor", "Panel color")}
          {slider("panelBgOpacity", "Panel opacity", { min: 0, max: 100, step: 1, unit: "%" })}
          {slider("panelPadding", "Panel padding", { min: 0, max: 64, step: 1, unit: "px" })}
          {select("panelShape", "Panel edge shape", PANEL_SHAPES)}
          {slider("panelRadius", "Panel corner radius", { min: 0, max: 48, step: 1, unit: "px" })}
          {slider("panelBorderWidth", "Panel border width", { min: 0, max: 8, step: 1, unit: "px" })}
          {select("panelBorderStyle", "Panel border style", BORDER_STYLES)}
          {color("panelBorderColor", "Panel border color")}
          {slider("panelBorderOpacity", "Panel border opacity", { min: 0, max: 100, step: 1, unit: "%" })}
          {select("panelTexture", "Panel surface", PANEL_SURFACES)}
          {color("panelPaperColor", "Paper color")}
          {toggle("panelCycleColors", "Cycle panel colors (accent 1–4)")}
          {toggle("panelTape", "Tape strip across the top")}
          {color("panelTapeColor", "Tape color")}
          {select("chipShape", "Default chip shape in this section", CHIP_SHAPES)}
          <Note>
            Surfaces are layered gradients and shadows in your panel and
            border colors: dossier folder tab, scrapbook page, rocker
            denim stitching, haunted mist, graveyard headstone, grid,
            iron grille, hazard edge bands, neon tube, retro window,
            CRT, ticket stub, marquee bulbs, frosted corners,
            chalkboard, and poster sunburst. Scanlines pair with a
            dashed edge; glass stays translucent (its blur is unverified
            on Janitor and falls back to the tint); book cover plus color
            cycling makes alternating gilt book sections. Named surfaces
            are opaque, so panel opacity doesn't apply to them (glass
            stays translucent; a flat panel keeps the slider) — a low
            opacity left over from another design can't darken the
            surface over the background behind it. Pair paper with dark
            text. Torn edges keep at least 16px of padding so the
            deckle never eats the text.
          </Note>
          {slider("panelRotation", "Panel tilt", { min: -2, max: 2, step: 0.1, unit: "°" })}
          {select("closingAlign", "Closing (sign-off)", [
            { label: "None", value: "none" },
            { label: "Right-aligned", value: "right" },
            { label: "Centered", value: "center" },
          ])}
          {toggle("closingItalic", "Italic closing")}
          {slider("closingCount", "Closing paragraphs", { min: 1, max: 3, step: 1, unit: "" })}
          <Note>
            The closing treatment sets the section's final paragraph(s)
            apart as a letter sign-off. Add a wax seal block after the
            body to finish the letter.
          </Note>
        </Group>
        </Accordion>
    </Group>
  );
}

/** True when the current style is exactly this preset (text fields aside). */
function matchesPreset(config: Config, preset: Preset): boolean {
  return (Object.keys(preset.config) as (keyof Preset["config"])[]).every(
    (key) => config[key] === preset.config[key],
  );
}

/** Four identity color dots, shared by the preset and theme pickers. */
function ColorDots({ dots }: { dots: string[] }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {dots.map((color, i) => (
        <span
          key={i}
          className="h-3.5 w-3.5 rounded-full border border-[var(--border-strong)]"
          style={{ background: color }}
        />
      ))}
    </span>
  );
}

/**
 * One preset in the picker: name, four color dots — background,
 * panel, accent, text — and a star to favorite it. Grid layout is
 * the compact tile; list layout is a full-width row that also shows
 * the blurb (tooltips don't exist on a phone, so list view is where
 * the description lives). The star is a sibling button, never
 * nested inside the apply button.
 */
function PresetButton({
  preset,
  applied,
  favorite,
  layout,
  onApply,
  onToggleFavorite,
}: {
  preset: Preset;
  applied: boolean;
  favorite: boolean;
  layout: "grid" | "list";
  onApply: () => void;
  onToggleFavorite: () => void;
}) {
  const c = preset.config;
  const dots = [
    c.bgColor1,
    blockPanelBg({ ...DEFAULT_CONFIG, ...c }),
    c.ruleColor,
    c.bodyColor,
  ];
  const star = (
    <button
      type="button"
      aria-label={
        favorite
          ? `Remove ${preset.name} from favorites`
          : `Add ${preset.name} to favorites`
      }
      aria-pressed={favorite}
      title={favorite ? "Favorited — tap to remove" : "Favorite this preset"}
      onClick={onToggleFavorite}
      className={`absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none ${
        favorite ? "text-[var(--brass)]" : "text-[var(--dim)]"
      }`}
    >
      <span aria-hidden="true">{favorite ? "★" : "☆"}</span>
    </button>
  );
  if (layout === "list") {
    return (
      <div className="relative">
        <button
          type="button"
          aria-label={`Apply ${preset.name} preset — ${preset.blurb}`}
          aria-pressed={applied}
          onClick={onApply}
          className={`flex w-full items-start gap-3 rounded-lg border-2 bg-[var(--surface)] px-3 py-2.5 pr-11 text-left ${
            applied ? "border-[var(--accent)]" : "border-[var(--border-strong)]"
          }`}
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold leading-snug text-[var(--text)]">
                {preset.name}
              </span>
              {applied && (
                <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[var(--on-accent)]">
                  Applied
                </span>
              )}
              <span className="text-[11px] font-medium text-[var(--dim)]">
                {preset.category}
              </span>
            </span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
              {preset.blurb}
            </span>
          </span>
          <span className="shrink-0 pt-1">
            <ColorDots dots={dots} />
          </span>
        </button>
        {star}
      </div>
    );
  }
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Apply ${preset.name} preset — ${preset.blurb}`}
        aria-pressed={applied}
        title={preset.blurb}
        onClick={onApply}
        className={`flex h-full w-full flex-col gap-1.5 rounded-lg border-2 bg-[var(--surface)] px-2.5 py-2 pr-9 text-left ${
          applied ? "border-[var(--accent)]" : "border-[var(--border-strong)]"
        }`}
      >
        <span className="flex items-start justify-between gap-1.5">
          <span className="text-sm font-semibold leading-snug text-[var(--text)]">
            {preset.name}
          </span>
          {applied && (
            <span className="shrink-0 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[var(--on-accent)]">
              Applied
            </span>
          )}
        </span>
        <ColorDots dots={dots} />
      </button>
      {star}
    </div>
  );
}

/**
 * One editor theme as a compact button, mirroring the preset picker:
 * name plus the same four color dots. Choosing it recolors only the
 * editor chrome, never the design or preview.
 */
function ThemeButton({
  theme,
  current,
  isDefault,
  onChoose,
}: {
  theme: EditorTheme;
  current: boolean;
  isDefault: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={
        (theme.id === "default"
          ? "Use the default editor theme, following system light and dark"
          : `Use the ${theme.name} editor theme`) +
        (isDefault ? " (your default)" : "")
      }
      aria-pressed={current}
      onClick={onChoose}
      className={`flex flex-col gap-1.5 rounded-lg border-2 bg-[var(--surface)] px-2.5 py-2 text-left ${
        current ? "border-[var(--accent)]" : "border-[var(--border-strong)]"
      }`}
    >
      <span className="flex items-start justify-between gap-1.5">
        <span className="text-sm font-semibold leading-snug text-[var(--text)]">
          {theme.name}
        </span>
        {(current || isDefault) && (
          <span className="flex shrink-0 flex-col items-end gap-1">
            {current && (
              <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[var(--on-accent)]">
                Current
              </span>
            )}
            {isDefault && (
              <span className="rounded-full border border-[var(--accent)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[var(--text)]">
                My default
              </span>
            )}
          </span>
        )}
      </span>
      <ColorDots dots={theme.dots} />
    </button>
  );
}

/** A saved section preset as the server returns it. */
interface SectionPresetRowData {
  id: number;
  name: string;
  payload: string;
  updated_at: string;
}

/** A saved design as the server returns it (private per person). */
interface SavedDesignRowData {
  id: number;
  name: string;
  payload: string;
  updated_at: string;
}

/**
 * Read a saved design's payload back into a sanitized snapshot, for
 * bringing pieces of it into the design currently being edited. The
 * source design itself is never written by an import — pieces are
 * copied out of this parse and given fresh ids.
 */
function parseSavedDesign(payload: string): Snapshot | null {
  try {
    const parsed = JSON.parse(payload) as Partial<Snapshot>;
    if (!parsed.config || !Array.isArray(parsed.sections)) return null;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "Untitled design",
      config: sanitizeConfig(parsed.config),
      sections: sanitizeSections(parsed.sections),
      card: sanitizeCard(parsed.card),
    };
  } catch {
    return null;
  }
}

/** Short identifying text for one block, for the import picker. */
function blockPieceLabel(block: Block): string {
  const text =
    block.type === "collapsible"
      ? block.label
      : block.type === "sectionHeader"
        ? block.title
        : block.type === "warning"
          ? block.heading
          : block.type === "image"
            ? block.caption || block.images[0]?.alt || ""
            : block.type === "chipRow"
              ? block.chips.map((chip) => chip.text).filter(Boolean).join(", ")
              : block.type === "divider"
                ? block.ornament
                : block.type === "callout"
                  ? block.speaker || block.body
                  : block.type === "metaStrip"
                    ? block.items.map((item) => item.label).filter(Boolean).join(", ")
                    : block.glyph;
  const trimmed = text.trim();
  return trimmed
    ? `${BLOCK_LABELS[block.type]} — ${trimmed.slice(0, 60)}`
    : BLOCK_LABELS[block.type];
}

/** Read a preset payload back into a sanitized section; null if unreadable. */
function parseSectionPreset(payload: string): Section | null {
  try {
    const parsed: unknown = JSON.parse(payload);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return sanitizeSections([parsed])[0] ?? null;
  } catch {
    return null;
  }
}

/** One-line description of what a preset carries, for its list row. */
function sectionPresetSummary(section: Section): string {
  const parts: string[] = [];
  const overrides = section.style ? Object.keys(section.style).length : 0;
  parts.push(
    overrides
      ? `${overrides} style override${overrides === 1 ? "" : "s"}`
      : "no style overrides (inherits the global look)",
  );
  const blocks = section.blocks ?? [];
  parts.push(
    blocks.length
      ? blocks.map((b) => BLOCK_LABELS[b.type].toLowerCase()).join(", ")
      : "no blocks",
  );
  if (section.heading.trim()) parts.push(`heading “${section.heading.trim()}”`);
  const words = section.body.trim() ? section.body.trim().split(/\s+/).length : 0;
  parts.push(words ? `${words} body words` : "empty body");
  return parts.join(" · ");
}

/**
 * One saved section preset: what it carries, apply / add-as-new, and
 * rename + delete. Applying uses the target section and mode chosen
 * above the list, so several sections can be dressed in a row.
 */
function SectionPresetRow({
  preset,
  targetLabel,
  modeLabel,
  busy,
  onApply,
  onAddAsNew,
  onRename,
  onDelete,
}: {
  preset: SectionPresetRowData;
  targetLabel: string;
  modeLabel: string;
  busy: boolean;
  onApply: (section: Section) => void;
  onAddAsNew: (section: Section) => void;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
}) {
  const [renameText, setRenameText] = useState(preset.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const section = parseSectionPreset(preset.payload);
  const renameChanged = renameText.trim() !== preset.name;
  return (
    <div className="rounded-lg border-2 border-[var(--border-strong)] bg-[var(--surface)] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[15px] font-semibold text-[var(--text)]">{preset.name}</p>
        <p className="shrink-0 text-xs text-[var(--dim)]">
          {new Date(preset.updated_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </p>
      </div>
      <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">
        {section
          ? sectionPresetSummary(section)
          : "This preset couldn't be read, so it can't be applied. Delete it and save the section again."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Apply preset ${preset.name} to ${targetLabel} (${modeLabel})`}
          className="rounded-md bg-[var(--accent)] px-3 py-1 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
          disabled={!section || busy}
          onClick={() => section && onApply(section)}
        >
          Apply to {targetLabel}
        </button>
        <button
          type="button"
          aria-label={`Add preset ${preset.name} as a new section`}
          className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)] disabled:opacity-40"
          disabled={!section || busy}
          onClick={() => section && onAddAsNew(section)}
        >
          Add as new section
        </button>
        {confirmingDelete ? (
          <>
            <button
              type="button"
              aria-label={`Confirm delete preset ${preset.name}`}
              className="rounded-md bg-[var(--danger)] px-3 py-1 text-sm font-medium text-[var(--on-danger)] disabled:opacity-40"
              disabled={busy}
              onClick={() => onDelete(preset.id)}
            >
              Really delete
            </button>
            <button
              type="button"
              className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)]"
              onClick={() => setConfirmingDelete(false)}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            type="button"
            aria-label={`Delete preset ${preset.name}`}
            className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--danger)] disabled:opacity-40"
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
          >
            Delete
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-[13px] font-medium text-[var(--text)]">
          <span>Rename preset</span>
          <input
            {...FIELDS.renameSectionPreset.name}
            aria-label={`Rename preset ${preset.name}`}
            type="text"
            className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
            value={renameText}
            onChange={(e) => setRenameText(e.target.value)}
          />
        </label>
        <button
          type="button"
          aria-label={`Save new name for preset ${preset.name}`}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)] disabled:opacity-40"
          disabled={!renameChanged || !renameText.trim() || busy}
          onClick={() => onRename(preset.id, renameText.trim())}
        >
          Rename
        </button>
      </div>
      {renameChanged && !renameText.trim() && (
        <p className="mt-1 text-[13px] text-[var(--danger)]">
          Give the preset a name to rename it.
        </p>
      )}
    </div>
  );
}

/** A shared theme as the server returns it: a style-only look with
 *  its maker's label. Raw maker keys never reach the page. */
interface SharedThemeRowData {
  id: number;
  name: string;
  payload: string;
  maker_label: string;
  last_edited_by_label: string;
  based_on_name: string | null;
  based_on_maker_label: string | null;
  is_mine: boolean;
  updated_at: string;
}

/** Config fields that carry a person's own words or load-in order.
 *  A shared theme never includes them — the server strips them too —
 *  so applying a theme leaves title, banner, caption, footer, and
 *  section order exactly as they are. */
const THEME_CONTENT_KEYS: (keyof Config)[] = [
  "titleText",
  "subtitleText",
  "bannerUrl",
  "captionText",
  "footerText",
  "summaryHint",
  "bannerSlot",
  "titleSlot",
  "subtitleSlot",
  "footerSlot",
  "matterOrder",
];

/** The current look as a theme payload: every style field, no words. */
function themePayloadOf(config: Config): string {
  const style: Record<string, unknown> = { ...config };
  for (const key of THEME_CONTENT_KEYS) delete style[key];
  return JSON.stringify(style);
}

/** Read a shared theme's payload back into a sanitized style config. */
function parseSharedTheme(payload: string): Config | null {
  try {
    const parsed: unknown = JSON.parse(payload);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    return sanitizeConfig(parsed as Partial<Config>);
  } catch {
    return null;
  }
}

/** True when the current style is exactly this theme's look. */
function matchesTheme(config: Config, themeConfig: Config): boolean {
  return (Object.keys(DEFAULT_CONFIG) as (keyof Config)[]).every(
    (key) =>
      THEME_CONTENT_KEYS.includes(key) || config[key] === themeConfig[key],
  );
}

/**
 * One shared theme: name, maker label, lineage, and its controls.
 * Anyone can apply it or copy it under their own name; only its
 * maker can update, rename, or delete it.
 */
function SharedThemeRow({
  theme,
  applied,
  busy,
  canSave,
  onApply,
  onCopy,
  onUpdate,
  onRename,
  onDelete,
}: {
  theme: SharedThemeRowData;
  applied: boolean;
  busy: boolean;
  canSave: boolean;
  onApply: (style: Config) => void;
  onCopy: (id: number) => void;
  onUpdate: (theme: SharedThemeRowData) => void;
  onRename: (id: number, name: string) => void;
  onDelete: (id: number) => void;
}) {
  const [renameText, setRenameText] = useState(theme.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const style = parseSharedTheme(theme.payload);
  const renameChanged = renameText.trim() !== theme.name;
  const dots = style
    ? [style.bgColor1, blockPanelBg(style), style.ruleColor, style.bodyColor]
    : [];
  return (
    <div
      className={`rounded-lg border-2 bg-[var(--surface)] p-3 ${
        applied ? "border-[var(--accent)]" : "border-[var(--border-strong)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-[15px] font-semibold text-[var(--text)]">
          {theme.name}{" "}
          {applied && (
            <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 align-middle text-[11px] font-semibold leading-none text-[var(--on-accent)]">
              Applied
            </span>
          )}
        </p>
        <span className="shrink-0 pt-1">
          <ColorDots dots={dots} />
        </span>
      </div>
      <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">
        by {theme.maker_label}
        {theme.is_mine && theme.maker_label !== "You" ? " (you)" : ""}
        {theme.last_edited_by_label !== theme.maker_label
          ? ` · last edited by ${theme.last_edited_by_label}`
          : ""}
        {" · updated "}
        {new Date(theme.updated_at).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })}
        {theme.based_on_name
          ? ` · based on “${theme.based_on_name}”${
              theme.based_on_maker_label
                ? ` by ${theme.based_on_maker_label}`
                : ""
            }`
          : ""}
      </p>
      {!style && (
        <p className="mt-0.5 text-[13px] leading-snug text-[var(--danger)]">
          This theme couldn't be read, so it can't be applied.
          {theme.is_mine
            ? " Delete it and save the look again."
            : " Its maker can delete and re-save it."}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Apply shared theme ${theme.name} by ${theme.maker_label}`}
          className="rounded-md bg-[var(--accent)] px-3 py-1 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
          disabled={!style || busy}
          onClick={() => style && onApply(style)}
        >
          Apply theme
        </button>
        <button
          type="button"
          aria-label={
            theme.is_mine
              ? `Duplicate your theme ${theme.name}`
              : `Copy ${theme.name} by ${theme.maker_label} under your own name to tweak it`
          }
          className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)] disabled:opacity-40"
          disabled={busy || !canSave}
          onClick={() => onCopy(theme.id)}
        >
          {theme.is_mine ? "Duplicate" : "Copy to tweak"}
        </button>
        {theme.is_mine && (
          <button
            type="button"
            aria-label={`Update your theme ${theme.name} with the current look`}
            className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)] disabled:opacity-40"
            disabled={busy}
            onClick={() => onUpdate(theme)}
          >
            Update with current look
          </button>
        )}
        {theme.is_mine &&
          (confirmingDelete ? (
            <>
              <button
                type="button"
                aria-label={`Confirm delete your theme ${theme.name}`}
                className="rounded-md bg-[var(--danger)] px-3 py-1 text-sm font-medium text-[var(--on-danger)] disabled:opacity-40"
                disabled={busy}
                onClick={() => onDelete(theme.id)}
              >
                Really delete
              </button>
              <button
                type="button"
                className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)]"
                onClick={() => setConfirmingDelete(false)}
              >
                Keep it
              </button>
            </>
          ) : (
            <button
              type="button"
              aria-label={`Delete your theme ${theme.name}`}
              className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--danger)] disabled:opacity-40"
              disabled={busy}
              onClick={() => setConfirmingDelete(true)}
            >
              Delete
            </button>
          ))}
      </div>
      {!theme.is_mine && (
        <p className="mt-1.5 text-[13px] leading-snug text-[var(--dim)]">
          Only {theme.maker_label} can change or delete this one. Copy it
          to tweak your own version — the original stays as they left it.
        </p>
      )}
      {theme.is_mine && (
        <>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-[13px] font-medium text-[var(--text)]">
              <span>Rename theme</span>
              <input
                {...FIELDS.renameSharedTheme.name}
                aria-label={`Rename your theme ${theme.name}`}
                type="text"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
              />
            </label>
            <button
              type="button"
              aria-label={`Save new name for your theme ${theme.name}`}
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)] disabled:opacity-40"
              disabled={!renameChanged || !renameText.trim() || busy}
              onClick={() => onRename(theme.id, renameText.trim())}
            >
              Rename
            </button>
          </div>
          {renameChanged && !renameText.trim() && (
            <p className="mt-1 text-[13px] text-[var(--danger)]">
              Give the theme a name to rename it.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const lastViewer = useMemo(loadLastViewer, []);
  // Synchronous restore reads only the last viewer's own cacheKey-
  // scoped copy — never the legacy unscoped keys, which could be
  // someone else's draft on a shared browser. Without a known
  // namespace the editor starts fresh behind the identity gate and
  // the settle step below loads the right person's copy.
  const initial = useMemo(
    () =>
      lastViewer?.cacheKey
        ? loadDraft(DRAFT_KEY + ":" + lastViewer.cacheKey)
        : freshDraft(),
    [lastViewer],
  );
  // Interface state restored synchronously from this browser; once the
  // platform identifies the viewer, their own saved place (if any) wins.
  const initialUi = useMemo(
    () =>
      (lastViewer?.cacheKey
        ? loadUiState(UI_KEY + ":" + lastViewer.cacheKey, initial.sections)
        : null) ?? sanitizeUiState(null, initial.sections),
    [initial, lastViewer],
  );
  const [name, setName] = useState(initial.name);
  const [config, setConfig] = useState<Config>(initial.config);
  const [sections, setSections] = useState<Section[]>(initial.sections);
  const [card, setCard] = useState<CardFields>(initial.card);
  const [avatar, setAvatar] = useState<AvatarImage | null>(null);
  const avatarIdRef = useRef(0);
  const [builtCard, setBuiltCard] = useState<{
    bytes: Uint8Array;
    fileName: string;
    verification: CardVerification;
    fingerprint: string;
  } | null>(null);
  const [cardError, setCardError] = useState("");
  const [cardBusy, setCardBusy] = useState(false);
  // How this surface can actually save the card PNG. Blob-anchor
  // downloads are silently swallowed by iOS app WebViews, so Apple
  // touch devices go through the share sheet (Save to Files) when
  // file sharing exists; see save-file.ts. Decided once per visit —
  // the surface doesn't change under a running page.
  const [cardSave] = useState<{ method: SaveMethod; appleTouch: boolean }>(
    () => {
      try {
        const appleTouch = isAppleTouchPlatform(
          navigator.userAgent,
          navigator.platform,
          navigator.maxTouchPoints,
        );
        const probe = new File([], "card.png", { type: "image/png" });
        return {
          appleTouch,
          method: preferredSaveMethod({
            appleTouch,
            coarsePointer:
              window.matchMedia?.("(pointer: coarse)").matches ?? false,
            canShare: canShareFile(navigator, probe),
          }),
        };
      } catch {
        return { method: "download", appleTouch: false };
      }
    },
  );
  // Direct-link fallback for when a save silently goes nowhere: a
  // real anchor the person taps themselves, plus an open-in-new-tab
  // route to Share → Save to Files.
  const [cardSaveHelpOpen, setCardSaveHelpOpen] = useState(false);
  // A card PNG picked for import, held until the person confirms:
  // importing replaces the current card fields and bio sections, so
  // choosing the file alone never overwrites work in progress.
  const [pendingCardImport, setPendingCardImport] = useState<File | null>(null);
  const [builtCardUrl, setBuiltCardUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!builtCard) {
      setBuiltCardUrl(null);
      return;
    }
    const url = URL.createObjectURL(
      new Blob([builtCard.bytes as BlobPart], { type: "image/png" }),
    );
    setBuiltCardUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [builtCard]);
  const [openExportGroup, setOpenExportGroup] = useState<string | null>(initialUi.exportGroup);
  const [tab, setTab] = useState<Tab>(initialUi.tab);
  const [panel, setPanel] = useState<Panel>(initialUi.panel);
  const [openStyleGroup, setOpenStyleGroup] = useState<string | null>(initialUi.styleGroup);
  const [nestedUi, setNestedUi] = useState<Record<string, NestedSectionUi>>(initialUi.nested);
  function changeTab(next: Tab) {
    setTab(next);
    if (next !== "preview") setPanel(next);
  }
  function updateNestedUi(idx: number, patch: Partial<NestedSectionUi>) {
    setNestedUi((prev) => {
      const current: NestedSectionUi = prev[String(idx)] ?? {
        blocksOpen: false,
        openBlockId: null,
        styleOpen: false,
        styleGroup: null,
      };
      return { ...prev, [String(idx)]: { ...current, ...patch } };
    });
  }
  // Split view: editor and preview side by side. On by default and
  // remembered; it takes effect whenever the pane is wide enough
  // (>= SPLIT_MIN_WIDTH), so a 2/3-monitor window keeps both panes.
  // Turning it off gives the single-pane tabbed layout at any width.
  const [splitView, setSplitView] = useState<boolean>(
    () => initialUi.splitView ?? true,
  );
  const [paneWidth, setPaneWidth] = useState(() =>
    typeof window === "undefined" ? 0 : window.innerWidth,
  );
  useEffect(() => {
    const onResize = () => setPaneWidth(window.innerWidth);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const splitActive = splitView && paneWidth >= SPLIT_MIN_WIDTH;
  function toggleSplitView() {
    setSplitView((on) => !on);
  }
  const [currentId, setCurrentId] = useState<number | null>(initialUi.currentId);
  /** Resume offer dismissed for this visit (blank draft, designs exist). */
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [autoResumed, setAutoResumed] = useState(false);
  const [notice, setNotice] = useState("");
  /** Which inline Copy button just succeeded ("tags", "greeting-2", …),
   *  so its label can flip to "Copied ✓" beside the field — the header
   *  notice alone is off-screen from the card panel. */
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const [saveError, setSaveError] = useState("");
  const [previewWidth, setPreviewWidth] = useState<PreviewWidth>(initialUi.previewWidth);
  const [pageDark, setPageDark] = useState(initialUi.pageDark);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  // Section presets (Content): which section to save from, under what
  // name, and where/how the next preset apply lands. The presets
  // themselves live on the server, private per person, across designs.
  const [presetSourceIdx, setPresetSourceIdx] = useState(0);
  const [presetName, setPresetName] = useState("");
  const [presetTargetIdx, setPresetTargetIdx] = useState(0);
  const [presetMode, setPresetMode] = useState<SectionPresetMode>("style-blocks");
  const [presetError, setPresetError] = useState("");
  // Shared themes (Style → Presets): the name for saving the current
  // look into the shared library. The themes themselves live on the
  // server, visible to everyone this editor is shared with.
  const [sharedThemeName, setSharedThemeName] = useState("");
  const [sharedThemeError, setSharedThemeError] = useState("");
  // Full-library backup/restore (Saved tab).
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupError, setBackupError] = useState("");
  /** localStorage bytes used on this site, for the Saved meter.
   *  Null until measured, or when storage can't be read. */
  const [storageUsedBytes, setStorageUsedBytes] = useState<number | null>(null);
  // Look-preset picker (Style): favorites/recents/show/sort/view are
  // per-person interface state (persisted with the rest); the search
  // text is this-visit only, so returning never opens on a stale filter.
  const [presetFavorites, setPresetFavorites] = useState<string[]>(
    initialUi.presetFavorites,
  );
  const [presetRecent, setPresetRecent] = useState<string[]>(
    initialUi.presetRecent,
  );
  const [presetShow, setPresetShow] = useState(initialUi.presetShow);
  const [presetSort, setPresetSort] = useState(initialUi.presetSort);
  const [presetView, setPresetView] = useState<"grid" | "list">(
    initialUi.presetView,
  );
  const [presetSearch, setPresetSearch] = useState("");
  // Editor-theme picker filter, same categories as the preset picker.
  const [themeSearch, setThemeSearch] = useState("");
  const [themeCategory, setThemeCategory] = useState("all");
  /** Section being dragged in Export order, and the row it hovers. */
  const [dragSectionIdx, setDragSectionIdx] = useState<number | null>(null);
  const [dragOverSectionIdx, setDragOverSectionIdx] = useState<number | null>(null);
  /** Open "+" insert point in Export order: "load:<point>" between
   *  top-level load items, or "block:<section>:<point>" inside one. */
  const [organizerInsert, setOrganizerInsert] = useState<string | null>(null);
  // Bringing pieces in from another saved design (Export order "+ Add
  // here"): which design, which pieces are ticked (keys are prefixed
  // with the design id so switching designs keeps each selection),
  // whether imported sections keep their source look or adopt this
  // design's theme, and whether card fields merge in too.
  const [importDesignId, setImportDesignId] = useState<number | null>(null);
  const [importSelection, setImportSelection] = useState<string[]>([]);
  const [importStyleMode, setImportStyleMode] = useState<"keep" | "adopt">("keep");
  const [importCardMode, setImportCardMode] = useState<
    "none" | "fill" | "replace"
  >("none");
  const [importDesignError, setImportDesignError] = useState("");
  const [importText, setImportText] = useState("");
  const [openContentGroup, setOpenContentGroup] = useState<string | null>(initialUi.contentGroup);
  const [showStartHere, setShowStartHere] = useState<boolean>(
    () => initialUi.startHere ?? true,
  );
  const editorPaneRef = useRef<HTMLElement | null>(null);
  const previewPaneRef = useRef<HTMLDivElement | null>(null);
  /** Viewer id once the platform identifies who is viewing, if it does. */
  const viewerIdRef = useRef<string | null>(null);
  const viewerIsOwnerRef = useRef(false);
  /** Server-verified per-person cache namespace (getViewerState's
   *  cacheKey). Browser draft/UI cache is written only under it;
   *  null (unidentified, or server unreachable) means no local cache
   *  writes at all, so a shared browser never mixes drafts. */
  const cacheKeyRef = useRef<string | null>(null);
  // Until the platform identifies the viewer (or a short timeout passes),
  // the editor holds on a loading screen and nothing persists: the draft
  // on this browser might belong to the other person who shares it, and
  // it must neither be shown to nor adopted by the wrong viewer.
  const [identityReady, setIdentityReady] = useState(false);
  const identityReadyRef = useRef(false);
  const identityGateRef = useRef(true);

  // Server copy of interface state + draft, private per person. This is
  // the copy that survives leaving and returning; localStorage is only
  // a cache/fallback. Writes are debounced, coalesced to the latest
  // payload, and serialized so an older write can never land after a
  // newer one and resurrect stale state.
  const [placeSync, setPlaceSync] = useState<
    "unknown" | "server" | "browser" | "error"
  >("unknown");
  /** When the server last confirmed holding this person's place/draft
   *  (restore stamp or a successful autosave), shown in Saved so
   *  persistence is visible rather than taken on faith. */
  const [lastPlaceSavedAt, setLastPlaceSavedAt] = useState<number | null>(null);
  /** Content keys last written to browser storage, so unchanged state
   *  is never re-stamped with a fresh savedAt — a fresh stamp on
   *  unchanged defaults is what let them outrank real work. */
  const lastPersistedUiKeyRef = useRef<string | null>(null);
  const lastPersistedDraftKeyRef = useRef<string | null>(null);
  /** True when the server held a real (non-sample) draft at restore:
   *  an untouched sample draft on screen must not autosave over it.
   *  Explicit reset/new-design actions clear this via
   *  allowPristineDraftSaveRef. */
  const serverDraftWasRealRef = useRef(false);
  const allowPristineDraftSaveRef = useRef(false);
  /** True once the server confirmed this viewer has private storage. */
  const serverCanSaveRef = useRef(false);
  const pendingServerRef = useRef<{ uiState?: string; draft?: string }>({});
  const failedServerRef = useRef<{ uiState?: string; draft?: string }>({});
  const serverSaveInFlightRef = useRef(false);
  const serverUiTimerRef = useRef<number | null>(null);
  const serverDraftTimerRef = useRef<number | null>(null);
  /** Content keys of the newest UI/draft queued or already on the
   *  server, so unchanged state is never re-sent. */
  const serverUiContentRef = useRef<string | null>(null);
  const serverDraftContentRef = useRef<string | null>(null);

  function flushServerSave(keepalive = false) {
    if (!serverCanSaveRef.current) return;
    // Normally serialized so an older write can't land after a newer
    // one. A keepalive flush (page hiding/closing) is the exception:
    // waiting for the in-flight write would lose the pending one
    // entirely, and the server drops any field whose savedAt stamp is
    // older than what it already holds, so overlap can't resurrect
    // stale state.
    if (serverSaveInFlightRef.current && !keepalive) return;
    const payload = pendingServerRef.current;
    if (payload.uiState === undefined && payload.draft === undefined) return;
    pendingServerRef.current = {};
    const ownsInFlight = !serverSaveInFlightRef.current;
    serverSaveInFlightRef.current = true;
    // Keepalive requests cap the body at ~64KB; a larger draft sent
    // that way fails outright, so only small payloads take that route
    // and big ones go normally (they may still land while hidden).
    const payloadSize =
      (payload.uiState?.length ?? 0) + (payload.draft?.length ?? 0);
    const client = keepalive && payloadSize < 55_000 ? apiKeepalive : api;
    client
      .saveViewerState(payload)
      .then(() => {
        // Anything that failed earlier is older than this write (a
        // newer queue supersedes it), so it must never be retried
        // over the state that just landed.
        if (payload.uiState !== undefined) delete failedServerRef.current.uiState;
        if (payload.draft !== undefined) delete failedServerRef.current.draft;
        setPlaceSync((current) => (current === "error" ? "server" : current));
        setLastPlaceSavedAt(Date.now());
      })
      .catch(() => {
        // Keep the failed payload for the next flush (leaving the page
        // retries it) and let the same content queue again; the local
        // copy still holds it meanwhile.
        if (payload.uiState !== undefined) {
          failedServerRef.current.uiState = payload.uiState;
          if (serverUiContentRef.current === contentKeyOf(payload.uiState)) {
            serverUiContentRef.current = null;
          }
        }
        if (payload.draft !== undefined) {
          failedServerRef.current.draft = payload.draft;
          if (serverDraftContentRef.current === contentKeyOf(payload.draft)) {
            serverDraftContentRef.current = null;
          }
        }
        setPlaceSync("error");
      })
      .finally(() => {
        if (ownsInFlight) serverSaveInFlightRef.current = false;
        // Anything queued while this write was in flight goes next.
        flushServerSave(keepalive);
      });
  }

  function queueServerSave(partial: { uiState?: string; draft?: string }) {
    if (!serverCanSaveRef.current) return;
    if (partial.uiState !== undefined) {
      const key = contentKeyOf(partial.uiState);
      if (key !== serverUiContentRef.current) {
        serverUiContentRef.current = key;
        pendingServerRef.current.uiState = partial.uiState;
        // Newer state supersedes a failed older write; retrying that
        // one on page hide would stamp stale state over this.
        delete failedServerRef.current.uiState;
        if (serverUiTimerRef.current === null) {
          serverUiTimerRef.current = window.setTimeout(() => {
            serverUiTimerRef.current = null;
            flushServerSave();
          }, 250);
        }
      }
    }
    if (partial.draft !== undefined) {
      const key = contentKeyOf(partial.draft);
      if (key !== serverDraftContentRef.current) {
        serverDraftContentRef.current = key;
        pendingServerRef.current.draft = partial.draft;
        delete failedServerRef.current.draft;
        if (serverDraftTimerRef.current === null) {
          serverDraftTimerRef.current = window.setTimeout(() => {
            serverDraftTimerRef.current = null;
            flushServerSave();
          }, 800);
        }
      }
    }
  }

  /** Send everything pending right now (page hiding/closing). A failed
   *  earlier write is retried here too, unless newer state replaced it.
   *  With keepalive, the request survives the page going away. */
  function flushServerSaveNow(keepalive = false) {
    if (serverUiTimerRef.current !== null) {
      window.clearTimeout(serverUiTimerRef.current);
      serverUiTimerRef.current = null;
    }
    if (serverDraftTimerRef.current !== null) {
      window.clearTimeout(serverDraftTimerRef.current);
      serverDraftTimerRef.current = null;
    }
    const failed = failedServerRef.current;
    failedServerRef.current = {};
    if (failed.uiState !== undefined && pendingServerRef.current.uiState === undefined) {
      pendingServerRef.current.uiState = failed.uiState;
      serverUiContentRef.current = contentKeyOf(failed.uiState);
    }
    if (failed.draft !== undefined && pendingServerRef.current.draft === undefined) {
      pendingServerRef.current.draft = failed.draft;
      serverDraftContentRef.current = contentKeyOf(failed.draft);
    }
    flushServerSave(keepalive);
  }

  /**
   * Persist the draft on screen (browser copy + queued server copy),
   * unless it is unchanged since the last write or it is the untouched
   * sample while the server held real work at restore. Every draft
   * write goes through here — the edit effect, hydration, and the
   * page-hide flush — so no path can re-stamp unchanged state or
   * stamp defaults over a recoverable draft.
   */
  function persistDraft(json: string) {
    if (identityGateRef.current) return;
    if (json === lastPersistedDraftKeyRef.current) return;
    const pristineBlocked =
      json === PRISTINE_DRAFT_KEY &&
      serverDraftWasRealRef.current &&
      !allowPristineDraftSaveRef.current;
    if (pristineBlocked) return;
    lastPersistedDraftKeyRef.current = json;
    const stamped = withSavedAt(json, Date.now());
    if (cacheKeyRef.current) {
      storeValue(DRAFT_KEY + ":" + cacheKeyRef.current, stamped);
    }
    queueServerSave({ draft: stamped });
  }

  // Editor chrome theme: the default, or one derived from a preset
  // palette. Independent of the design — applying a design preset never
  // changes it, and choosing a theme never touches the design, preview,
  // or export. Remembered per person/browser, like split view.
  const editorThemes = useMemo(
    () => [DEFAULT_EDITOR_THEME, ...PRESETS.map(editorThemeForPreset)],
    [],
  );
  const [themeId, setThemeId] = useState<string>(
    () => initialUi.themeId ?? "default",
  );
  const [showThemePicker, setShowThemePicker] = useState(false);
  const editorTheme =
    editorThemes.find((t) => t.id === themeId) ?? DEFAULT_EDITOR_THEME;
  // Latest values for applyUiState, whose hydration caller closes over
  // the first render: resolving a restored copy's nulls against stale
  // state would revert e.g. a default theme that loaded meanwhile.
  const splitViewRef = useRef(splitView);
  splitViewRef.current = splitView;
  const themeIdRef = useRef(themeId);
  themeIdRef.current = themeId;
  const showStartHereRef = useRef(showStartHere);
  showStartHereRef.current = showStartHere;

  // The person's own default theme, distinct from the theme in use right
  // now: choosing a theme applies it for this visit, while the default is
  // what loads when the editor opens — including a fresh browser or after
  // interface state resets. Identified viewers keep it on the server,
  // private per person like their saved designs; a view the platform
  // can't identify falls back to this browser only. Applying a design
  // preset never touches either.
  const themePreference = useQuery({
    queryKey: ["theme-preference"],
    queryFn: () => api.getThemePreference({}),
  });
  const [localDefaultThemeId, setLocalDefaultThemeId] = useState<string | null>(
    () => {
      try {
        const stored = localStorage.getItem(DEFAULT_THEME_KEY);
        if (
          stored === "default" ||
          (stored && PRESETS.some((p) => p.name === stored))
        )
          return stored;
      } catch {
        // storage blocked: no local default
      }
      return null;
    },
  );
  const [themeDefaultError, setThemeDefaultError] = useState("");
  const themePreferenceSettled =
    themePreference.isSuccess || themePreference.isError;
  const canSaveThemeDefault = themePreference.data?.canSave === true;
  const defaultThemeId = canSaveThemeDefault
    ? (themePreference.data?.themeId ?? null)
    : themePreferenceSettled
      ? localDefaultThemeId
      : null;
  const defaultTheme =
    editorThemes.find((t) => t.id === defaultThemeId) ?? null;
  /** Set once the person picks a theme this visit, so a late-arriving
   *  saved default never overrides a deliberate choice. */
  const themeTouchedRef = useRef(false);

  function chooseTheme(id: string) {
    themeTouchedRef.current = true;
    setThemeId(id);
  }

  // Load the saved default on open. It wins over the remembered
  // last-used theme (that is what makes it a default), but never over a
  // theme picked during this visit.
  useEffect(() => {
    if (!defaultTheme || themeTouchedRef.current) return;
    if (themeId !== defaultTheme.id) setThemeId(defaultTheme.id);
  }, [defaultTheme, themeId]);

  const setThemeDefault = useMutation({
    mutationFn: async (next: string | null) => {
      if (canSaveThemeDefault) return await api.setThemePreference({ themeId: next });
      // Unidentified view: this browser is the strongest storage there is.
      try {
        if (next === null) localStorage.removeItem(DEFAULT_THEME_KEY);
        else localStorage.setItem(DEFAULT_THEME_KEY, next);
      } catch {
        throw new Error(
          "This browser blocked storage, so the default theme couldn't be remembered here.",
        );
      }
      return { themeId: next, canSave: false };
    },
    onSuccess: (result) => {
      setThemeDefaultError("");
      if (result.canSave) {
        queryClient.setQueryData(["theme-preference"], result);
      } else {
        setLocalDefaultThemeId(result.themeId);
      }
      setNotice(
        result.themeId === null
          ? "Default editor theme cleared. The editor will remember your last theme for you."
          : `${editorThemes.find((t) => t.id === result.themeId)?.name ?? result.themeId} set as your default editor theme.`,
      );
    },
    onError: (error) => {
      setThemeDefaultError(
        error instanceof Error
          ? error.message
          : "The default theme couldn't be saved.",
      );
    },
  });

  // Mirror the theme onto <html> as well as the root element, so chrome
  // rendered outside the root (safe-area scrim, failure notices) follows
  // it too. The preview is inline-styled from the design and unaffected.
  useEffect(() => {
    const root = document.documentElement;
    const vars = Object.entries(editorTheme.vars);
    for (const [name, value] of vars) root.style.setProperty(name, value);
    return () => {
      for (const [name] of vars) root.style.removeProperty(name);
    };
  }, [editorTheme]);

  useEffect(() => {
    if (!showThemePicker) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowThemePicker(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showThemePicker]);

  function dismissStartHere() {
    setShowStartHere(false);
  }

  function openStartHere() {
    setShowStartHere(true);
    window.setTimeout(() => {
      document
        .getElementById("start-here-signpost")
        ?.scrollIntoView({ block: "start" });
    }, 50);
  }

  function jumpFromStartHere(next: Exclude<Tab, "preview">) {
    if (next === "content") setOpenContentGroup("content-section-0");
    if (next === "export") setOpenExportGroup("Export order");
    changeTab(next);
    window.setTimeout(() => {
      if (splitActive) {
        editorPaneRef.current?.scrollTo({ top: 0 });
      } else {
        editorPaneRef.current?.scrollIntoView({ block: "start" });
      }
    }, 50);
  }

  // Undo history (debounced snapshots)
  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const lastRecordedRef = useRef("");
  const applyingHistoryRef = useRef(false);
  const [, setHistoryTick] = useState(0);

  // History snapshots carry design content only. currentId (which
  // saved design is open) is bookkeeping kept outside them: saving,
  // loading, or deleting a design is not an undo step, and undo/redo
  // must never detach the open design or resurrect a deleted one's id.
  const snapshotJson = JSON.stringify({ name, config, sections, card });
  useEffect(() => {
    persistDraft(snapshotJson);
    if (applyingHistoryRef.current) {
      applyingHistoryRef.current = false;
      lastRecordedRef.current = snapshotJson;
      return;
    }
    const t = setTimeout(() => {
      if (lastRecordedRef.current && lastRecordedRef.current !== snapshotJson) {
        pastRef.current = [...pastRef.current.slice(-59), lastRecordedRef.current];
        futureRef.current = [];
        setHistoryTick((n) => n + 1);
      }
      lastRecordedRef.current = snapshotJson;
    }, 700);
    return () => clearTimeout(t);
  }, [snapshotJson]);

  function applySnapshot(json: string) {
    const parsed = JSON.parse(json) as Partial<Snapshot>;
    applyingHistoryRef.current = true;
    setName(typeof parsed.name === "string" ? parsed.name : "Untitled design");
    setConfig(sanitizeConfig(parsed.config ?? {}));
    setSections(sanitizeSections(parsed.sections ?? []));
    setCard(sanitizeCard(parsed.card));
  }
  /**
   * Record a still-debounced edit as its own history step right now.
   * Without this, undo/redo/a discrete commit inside the 700 ms
   * typing window would merge the pending edit into the step being
   * undone or committed, and undo would jump two edits at once.
   */
  function flushPendingHistory() {
    if (
      lastRecordedRef.current &&
      lastRecordedRef.current !== snapshotJson
    ) {
      pastRef.current = [...pastRef.current.slice(-59), lastRecordedRef.current];
      futureRef.current = [];
      lastRecordedRef.current = snapshotJson;
      setHistoryTick((n) => n + 1);
    }
  }
  function undo() {
    flushPendingHistory();
    const prev = pastRef.current[pastRef.current.length - 1];
    if (!prev) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [...futureRef.current, snapshotJson];
    applySnapshot(prev);
    setHistoryTick((n) => n + 1);
  }
  function redo() {
    // A pending edit invalidates the redo stack, exactly as the
    // debounced recorder would have once it fired.
    flushPendingHistory();
    const next = futureRef.current[futureRef.current.length - 1];
    if (!next) return;
    futureRef.current = futureRef.current.slice(0, -1);
    pastRef.current = [...pastRef.current, snapshotJson];
    applySnapshot(next);
    setHistoryTick((n) => n + 1);
  }

  // Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z and Ctrl+Y redo — except while
  // typing in a field, where the browser's own text undo wins. The
  // listener binds once and reads the latest undo/redo through a ref,
  // so it doesn't re-attach on every keystroke or slider tick.
  const undoRedoRef = useRef({ undo, redo });
  undoRedoRef.current = { undo, redo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Alt/AltGr combos are not undo shortcuts (and on some layouts
      // AltGr+Z types a character).
      if (e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) undoRedoRef.current.redo();
        else undoRedoRef.current.undo();
      } else if (e.ctrlKey && !e.metaKey && key === "y") {
        e.preventDefault();
        undoRedoRef.current.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const html = useMemo(() => generateHtml(config, sections), [config, sections]);
  const plaintext = useMemo(
    () => sectionsToPlaintext(config, sections),
    [config, sections],
  );
  const avatarFitsSave =
    avatar !== null &&
    snapshotJson.length + avatar.dataUrl.length < SAVE_PAYLOAD_LIMIT;
  const avatarFitsBundle =
    avatar !== null && avatar.dataUrl.length <= BUNDLE_AVATAR_LIMIT;
  const bundleJson = useMemo(
    () =>
      JSON.stringify(
        {
          kind: "praesidium-css-editor-design",
          version: 4,
          name,
          config,
          sections,
          card,
          ...(avatar && avatar.dataUrl.length <= BUNDLE_AVATAR_LIMIT
            ? { avatarDataUrl: avatar.dataUrl }
            : {}),
        },
        null,
        2,
      ),
    [name, config, sections, card, avatar],
  );

  const designs = useQuery({
    queryKey: ["designs"],
    queryFn: () => api.listDesigns({}),
  });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["designs"] });

  // Opening on the untouched sample draft while saved designs exist
  // reads as "everything reset", even when the library is intact.
  // If a design was loaded last visit, resume it outright; otherwise
  // offer the most recently saved design in a banner (see render).
  const draftIsPristine = snapshotJson === PRISTINE_DRAFT_KEY;
  const resumeDesign =
    designs.data?.designs.find((d) => d.id === currentId) ??
    designs.data?.designs[0] ??
    null;
  useEffect(() => {
    if (
      identityReady &&
      draftIsPristine &&
      !autoResumed &&
      currentId !== null &&
      resumeDesign?.id === currentId
    ) {
      setAutoResumed(true);
      loadDesign(resumeDesign, true);
    }
    // loadDesign is stable enough for this one-shot resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityReady, draftIsPristine, autoResumed, currentId, resumeDesign]);

  // ---------- interface-state persistence ----------
  // Every change writes through to the server copy (private per person,
  // debounced) and to localStorage (per browser, plus a per-viewer copy
  // once the platform identifies the viewer), so leaving and returning
  // restores tab, accordions, preview settings, and scroll even when
  // the shell drops browser storage between visits.
  const scrollRef = useRef({
    editor: initialUi.editorScroll,
    previewTop: initialUi.previewScrollTop,
    previewLeft: initialUi.previewScrollLeft,
    window: initialUi.windowScroll,
  });
  const uiRef = useRef<UiState>(initialUi);
  const interactedRef = useRef(false);
  const restoringScrollRef = useRef(true);
  const restoredPanesRef = useRef({ editor: false, preview: false, window: false });
  const persistTimerRef = useRef<number | null>(null);
  const sectionsRef = useRef(sections);
  sectionsRef.current = sections;
  const snapshotRef = useRef(snapshotJson);
  snapshotRef.current = snapshotJson;
  const initialSnapshotRef = useRef(snapshotJson);
  const splitActiveRef = useRef(splitActive);
  splitActiveRef.current = splitActive;

  function persistUi() {
    if (identityGateRef.current) return;
    const ui: UiState = {
      ...uiRef.current,
      editorScroll: scrollRef.current.editor,
      previewScrollTop: scrollRef.current.previewTop,
      previewScrollLeft: scrollRef.current.previewLeft,
      windowScroll: scrollRef.current.window,
      savedAt: Date.now(),
    };
    uiRef.current = ui;
    const json = JSON.stringify(ui);
    // Unchanged place: writing it again would only re-stamp savedAt,
    // letting an untouched copy outrank real state on the next visit
    // (the page-hide flush did exactly that). Skip the write entirely.
    const key = contentKeyOf(json);
    if (key === lastPersistedUiKeyRef.current) return;
    lastPersistedUiKeyRef.current = key;
    if (cacheKeyRef.current) {
      storeValue(UI_KEY + ":" + cacheKeyRef.current, json);
    }
    queueServerSave({ uiState: json });
  }

  function schedulePersistUi() {
    if (persistTimerRef.current !== null) return;
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      persistUi();
    }, 200);
  }

  useEffect(() => {
    uiRef.current = {
      ...uiRef.current,
      tab,
      panel,
      splitView,
      previewWidth,
      pageDark,
      styleGroup: openStyleGroup,
      contentGroup: openContentGroup,
      exportGroup: openExportGroup,
      nested: nestedUi,
      themeId,
      startHere: showStartHere,
      currentId,
      presetFavorites,
      presetRecent,
      presetShow,
      presetSort,
      presetView,
    };
    persistUi();
    // persistUi reads refs; the listed values are what trigger a write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tab,
    panel,
    splitView,
    previewWidth,
    pageDark,
    openStyleGroup,
    openContentGroup,
    openExportGroup,
    nestedUi,
    themeId,
    showStartHere,
    currentId,
    presetFavorites,
    presetRecent,
    presetShow,
    presetSort,
    presetView,
  ]);

  // Drop restored references that no longer exist (section deleted,
  // block removed, content replaced by an import or undo).
  useEffect(() => {
    const clean = sanitizeUiState(
      { ...uiRef.current, contentGroup: openContentGroup, nested: nestedUi },
      sections,
    );
    if (clean.contentGroup !== openContentGroup) setOpenContentGroup(clean.contentGroup);
    if (JSON.stringify(clean.nested) !== JSON.stringify(nestedUi)) {
      setNestedUi(clean.nested);
    }
  }, [sections, openContentGroup, nestedUi]);

  // A restored saved-design id only sticks if it is in this viewer's own
  // library. Ids saved during this session are exempt: the list may not
  // have refetched yet when Save returns the new id.
  const savedThisSessionRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (!designs.data || currentId === null) return;
    if (savedThisSessionRef.current.has(currentId)) return;
    if (!designs.data.designs.some((d) => d.id === currentId)) {
      setCurrentId(null);
    }
  }, [designs.data, currentId]);

  function restoreScrollPositions() {
    if (interactedRef.current) return;
    const clamp = (value: number, max: number) =>
      Math.max(0, Math.min(value, Math.max(0, max)));
    const editor = editorPaneRef.current;
    if (editor && splitActiveRef.current) {
      editor.scrollTop = clamp(
        scrollRef.current.editor,
        editor.scrollHeight - editor.clientHeight,
      );
      restoredPanesRef.current.editor = true;
    }
    const preview = previewPaneRef.current;
    if (preview && preview.clientHeight > 0) {
      preview.scrollTop = clamp(
        scrollRef.current.previewTop,
        preview.scrollHeight - preview.clientHeight,
      );
      preview.scrollLeft = clamp(
        scrollRef.current.previewLeft,
        preview.scrollWidth - preview.clientWidth,
      );
      restoredPanesRef.current.preview = true;
    }
    if (!splitActiveRef.current) {
      // The shell may scroll the root element rather than the window;
      // restore on both so the position lands wherever scrolling lives.
      const root = document.querySelector<HTMLElement>("[data-app-root]");
      // No pre-clamp: when the shell wrapper is the scroller, the
      // document/root maxes are 0 and would zero the restore. Assigning
      // scrollTop past the end clamps itself in the browser.
      const y = Math.max(0, scrollRef.current.window);
      window.scrollTo(0, y);
      if (root) root.scrollTop = y;
      document.documentElement.scrollTop = y;
      if (document.body) document.body.scrollTop = y;
      if (document.scrollingElement) document.scrollingElement.scrollTop = y;
      // The shell may scroll the page through a wrapper element we do not
      // own; restore on any scrollable container that is not one of the
      // editor panes (those track their own positions).
      document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
        if (el === editorPaneRef.current || el === previewPaneRef.current) return;
        if (el.scrollHeight - el.clientHeight <= 50) return;
        const overflowY = getComputedStyle(el).overflowY;
        if (overflowY !== "auto" && overflowY !== "scroll" && overflowY !== "overlay") return;
        el.scrollTop = clamp(y, el.scrollHeight - el.clientHeight);
      });
      restoredPanesRef.current.window = true;
    }
  }

  // Restore scroll after first render, with a couple of retries while
  // fonts and images settle; any real interaction cancels the retries so
  // the page never fights the person using it.
  useLayoutEffect(() => {
    restoreScrollPositions();
    const raf = requestAnimationFrame(restoreScrollPositions);
    const retry = window.setTimeout(() => {
      restoreScrollPositions();
      restoringScrollRef.current = false;
    }, 300);
    const interact = () => {
      if (!identityReadyRef.current) return;
      interactedRef.current = true;
      restoringScrollRef.current = false;
    };
    window.addEventListener("pointerdown", interact);
    window.addEventListener("keydown", interact);
    window.addEventListener("wheel", interact, { passive: true });
    window.addEventListener("touchstart", interact, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(retry);
      window.removeEventListener("pointerdown", interact);
      window.removeEventListener("keydown", interact);
      window.removeEventListener("wheel", interact);
      window.removeEventListener("touchstart", interact);
    };
    // Mount-only restore; later visibility changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A pane hidden at load (single-pane Preview vs editor) restores its
  // scroll the first time it becomes visible.
  useEffect(() => {
    if (interactedRef.current) return;
    const editorVisible = splitActive || tab !== "preview";
    const previewVisible = splitActive || tab === "preview";
    if (
      (editorVisible && !restoredPanesRef.current.editor) ||
      (previewVisible && !restoredPanesRef.current.preview)
    ) {
      const raf = requestAnimationFrame(restoreScrollPositions);
      return () => cancelAnimationFrame(raf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, splitActive]);

  // Track window scroll in the single-pane layout, and flush everything
  // when the page is hidden or closed so the last position is kept.
  useEffect(() => {
    // Page scroll may live on the shell root element instead of the
    // window, so listen in the capture phase and accept either scroller
    // (but not the editor/preview panes, which track themselves).
    const pageScrollTop = (event?: Event) => {
      const root = document.querySelector<HTMLElement>("[data-app-root]");
      const target =
        event?.target instanceof HTMLElement ? event.target.scrollTop : 0;
      return Math.max(
        window.scrollY,
        document.documentElement.scrollTop,
        document.body?.scrollTop ?? 0,
        document.scrollingElement?.scrollTop ?? 0,
        root?.scrollTop ?? 0,
        target,
      );
    };
    const onWindowScroll = (event: Event) => {
      if (splitActiveRef.current || restoringScrollRef.current) return;
      // The editor/preview panes track their own scroll; anything else
      // that scrolls in single-pane layout is the page.
      if (
        event.target === editorPaneRef.current ||
        event.target === previewPaneRef.current
      ) {
        return;
      }
      scrollRef.current.window = pageScrollTop(event);
      schedulePersistUi();
    };
    const flush = () => {
      // Do not re-read the scroll position here: during unload the
      // browser may already have reset it to 0, which would overwrite
      // the tracked position. Scroll events keep scrollRef current.
      // Both persists are dirty-checked (and the draft one refuses
      // the untouched sample over real server work), so hiding an
      // unchanged editor writes nothing.
      persistUi();
      persistDraft(snapshotRef.current);
      // Send the server copy now rather than after its debounce, so a
      // last-second change (dismissing Start here, switching tab) is
      // already durable when the person leaves. Keepalive keeps the
      // request alive past pagehide where the payload is small
      // enough for it.
      flushServerSaveNow(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("scroll", onWindowScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("scroll", onWindowScroll, { capture: true });
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyUiState(rawUi: UiState): UiState {
    // Null split/theme/signpost mean "no saved choice": the screen
    // keeps its current values for those, so resolve them here.
    // Otherwise the persist effect rebuilds the UI from state with
    // concrete values, the content key never matches the restored
    // copy's, and every load re-saves unchanged interface state.
    const ui: UiState = {
      ...rawUi,
      splitView: rawUi.splitView ?? splitViewRef.current,
      themeId: rawUi.themeId ?? themeIdRef.current,
      startHere: rawUi.startHere ?? showStartHereRef.current,
    };
    uiRef.current = ui;
    scrollRef.current = {
      editor: ui.editorScroll,
      previewTop: ui.previewScrollTop,
      previewLeft: ui.previewScrollLeft,
      window: ui.windowScroll,
    };
    restoredPanesRef.current = { editor: false, preview: false, window: false };
    restoringScrollRef.current = true;
    setTab(ui.tab);
    setPanel(ui.panel);
    if (ui.splitView !== null) setSplitView(ui.splitView);
    setPreviewWidth(ui.previewWidth);
    setPageDark(ui.pageDark);
    setOpenStyleGroup(ui.styleGroup);
    setOpenContentGroup(ui.contentGroup);
    setOpenExportGroup(ui.exportGroup);
    setNestedUi(ui.nested);
    if (ui.themeId !== null) setThemeId(ui.themeId);
    if (ui.startHere !== null) setShowStartHere(ui.startHere);
    setCurrentId(ui.currentId);
    setPresetFavorites(ui.presetFavorites);
    setPresetRecent(ui.presetRecent);
    setPresetShow(ui.presetShow);
    setPresetSort(ui.presetSort);
    setPresetView(ui.presetView);
    requestAnimationFrame(() => {
      restoreScrollPositions();
      window.setTimeout(() => {
        restoreScrollPositions();
        restoringScrollRef.current = false;
      }, 300);
    });
    return ui;
  }

  // Per-person restore. The editor holds (see identityReady) until the
  // platform identifies the viewer and their server copy loads, so
  // nobody is shown — or adopts — another person's draft, and defaults
  // never overwrite the saved place before it arrives. The server copy
  // (private per person) is the durable one: browser storage inside
  // the shell may be dropped between visits, which is what reset the
  // interface on every return. The local copy is a cache/fallback; the
  // newer of the two (by savedAt) wins, and a local winner is migrated
  // up to the server. The local copy is namespaced by the server-
  // verified cacheKey, so a different viewer with no copy of their
  // own starts fresh (signpost included) and never sees another's.
  // If identity never arrives (bare share link), the editor stays
  // fresh with no local cache at all.
  useEffect(() => {
    let cancelled = false;
    let settled = false;
    const release = () => {
      identityGateRef.current = false;
      identityReadyRef.current = true;
      setIdentityReady(true);
    };
    const flushCurrent = () => {
      // Only called when what is on screen is known to belong to the
      // identified viewer (or to nobody in particular).
      persistUi();
      // Never stamp or migrate the untouched sample draft: it carries
      // no work, and a fresh stamp on it is how defaults used to
      // outrank a real draft. Explicit reset/new actions opt in.
      if (
        snapshotRef.current === PRISTINE_DRAFT_KEY &&
        !allowPristineDraftSaveRef.current
      ) {
        return;
      }
      persistDraft(snapshotRef.current);
    };
    // The draft loaded synchronously is already the stored copy;
    // recording its key keeps hydration (and the page-hide flush)
    // from re-stamping it as if it changed. Applying a restored
    // draft overwrites this key with the restored content's.
    if (lastPersistedDraftKeyRef.current === null) {
      lastPersistedDraftKeyRef.current = initialSnapshotRef.current;
    }
    // Fetch the server copy in parallel with identity; the server keys
    // it by the verified viewer, so this is safe before we know who
    // that is. One retry, then local state carries the visit.
    const serverStatePromise = Promise.race([
      (async () => {
        try {
          return await api.getViewerState({});
        } catch {
          try {
            await new Promise((resolve) => window.setTimeout(resolve, 1000));
            return await api.getViewerState({});
          } catch {
            return null;
          }
        }
      })(),
      // Never hold the editor hostage to a hung fetch: after this,
      // local state carries the visit and the server copy is left
      // untouched (no writes) so it can't be overwritten stale.
      new Promise<null>((resolve) =>
        window.setTimeout(() => resolve(null), 6000),
      ),
    ]);
    // Identity normally resolves immediately (or as null on a bare share
    // link). If it hangs, never release a cached copy on a guess:
    // show a fresh editor instead, keep writes gated, and reconcile
    // properly if identity arrives later.
    let limboFresh = false;
    const timeout = window.setTimeout(() => {
      if (cancelled || settled) return;
      limboFresh = true;
      setName("Untitled design");
      setConfig(DEFAULT_CONFIG);
      setSections(DEFAULT_SECTIONS);
      sectionsRef.current = DEFAULT_SECTIONS;
      setCard(sanitizeCard(undefined));
      setAvatar(null);
      applyUiState({
        ...sanitizeUiState(null, DEFAULT_SECTIONS),
        splitView: true,
        themeId: "default",
        startHere: true,
      });
      identityReadyRef.current = true;
      setIdentityReady(true);
    }, 4000);
    const settleNoViewer = () => {
      // No distinct identity: no cache namespace, and say so in the
      // Saved panel. The legacy unscoped copies could belong to
      // whoever used this browser last, so they are cleared here
      // rather than read — an unidentified view must never be shown
      // or adopt another person's draft. The last-viewer marker goes
      // too, so the next visit can't synchronously restore a scoped
      // copy on a guess. Work already typed on the limbo screen is
      // kept for this visit; it just has nowhere per-person to save.
      setPlaceSync("browser");
      cacheKeyRef.current = null;
      clearLegacyUnscopedCache();
      removeValue(LAST_VIEWER_KEY);
      if (!interactedRef.current) {
        const fresh = freshDraft();
        setName(fresh.name);
        setConfig(fresh.config);
        setSections(fresh.sections);
        setCard(fresh.card);
        sectionsRef.current = fresh.sections;
        setAvatar(null);
        applyUiState({
          ...sanitizeUiState(null, fresh.sections),
          splitView: true,
          themeId: "default",
          startHere: true,
        });
        release();
        return;
      }
      release();
      flushCurrent();
    };
    getSpaceViewer()
      .then(async (viewer) => {
        if (cancelled) return;
        if (!viewer?.you?.id) {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            settleNoViewer();
          }
          return;
        }
        const id = viewer.you.id;
        const isOwner = viewer.you.owner === true;
        settled = true;
        window.clearTimeout(timeout);
        viewerIdRef.current = id;
        viewerIsOwnerRef.current = isOwner;
        // Hold the gate until the server copy is in hand (the limbo
        // timeout may already have shown a fresh editor; writes stay
        // gated either way, so nothing overwrites the saved place).
        const server = await serverStatePromise;
        if (cancelled) return;
        serverCanSaveRef.current = server?.canSave === true;
        // The browser cache namespace is the server-verified key,
        // never anything the page derived itself.
        cacheKeyRef.current = server?.cacheKey ?? null;
        storeValue(
          LAST_VIEWER_KEY,
          JSON.stringify({ id, owner: isOwner, cacheKey: cacheKeyRef.current }),
        );
        setPlaceSync(
          server === null ? "error" : server.canSave ? "server" : "browser",
        );
        const serverDraft = parseDraftRaw(server?.draft);
        // Record before any flushCurrent below: an untouched sample
        // on screen (limbo placeholder, a stray click) must never
        // stamp over this real server draft.
        if (serverDraft && !isPristineDraft(serverDraft)) {
          serverDraftWasRealRef.current = true;
        }
        const untouched =
          !interactedRef.current &&
          (limboFresh ||
            snapshotRef.current === initialSnapshotRef.current);
        if (!untouched && !(limboFresh && (serverDraft || server?.uiState))) {
          // Already working (identity arrived after the timeout): keep
          // their work, save it under their own key only. The exception
          // is the limbo placeholder: if the server holds their real
          // draft/place, that wins over edits made on the fresh screen
          // that was only shown while identity was missing.
          release();
          flushCurrent();
          return;
        }
        // What was loaded synchronously may be the previous viewer's
        // copy; only trust it when it is this viewer's own.
        // Unknown provenance (state from before per-person copies, no
        // last-viewer marker) belongs to the owner only — never assume
        // it is a non-owner's own work.
        const cacheKey = cacheKeyRef.current;
        const initialWasOwn = lastViewer
          ? cacheKey && lastViewer.cacheKey
            ? lastViewer.cacheKey === cacheKey
            : lastViewer.id === id
          : isOwner;
        // This viewer's own local copies: their cacheKey-scoped copy,
        // or — once, migrating — the owner's legacy unscoped copy.
        // Never another person's. The legacy keys are cleared after
        // the owner reads them into their scoped namespace.
        const localDraftRaw =
          (cacheKey ? readValue(DRAFT_KEY + ":" + cacheKey) : null) ??
          (isOwner ? readValue(DRAFT_KEY) : null);
        const localDraft = parseDraftRaw(localDraftRaw);
        const localUiRaw =
          (cacheKey ? readValue(UI_KEY + ":" + cacheKey) : null) ??
          (isOwner ? readValue(UI_KEY) : null);
        if (isOwner && cacheKey) clearLegacyUnscopedCache();

        // Draft: newer copy wins; ties go to the server. One exception:
        // an untouched sample draft never beats real work, however
        // fresh its stamp — that stamp is how a defaults visit used to
        // poison every later open with the empty display.
        if (serverDraft && !isPristineDraft(serverDraft)) {
          serverDraftWasRealRef.current = true;
        }
        const restoredSavedAt = Math.max(
          savedAtOf(server?.draft),
          savedAtOf(server?.uiState),
        );
        if (restoredSavedAt > 0) setLastPlaceSavedAt(restoredSavedAt);
        let draftApplied = false;
        const applyDraft = (draft: Snapshot) => {
          setName(draft.name);
          setConfig(draft.config);
          setSections(draft.sections);
          setCard(draft.card);
          sectionsRef.current = draft.sections;
          lastPersistedDraftKeyRef.current = draftContentKey(draft);
          draftApplied = true;
        };
        const serverDraftWins =
          serverDraft !== null &&
          (!localDraft ||
            (isPristineDraft(localDraft) && !isPristineDraft(serverDraft)) ||
            (!(isPristineDraft(serverDraft) && !isPristineDraft(localDraft)) &&
              savedAtOf(server?.draft) >= savedAtOf(localDraftRaw)));
        if (serverDraft && serverDraftWins) {
          applyDraft(serverDraft);
          // Already durable; don't re-send it on the render effects.
          serverDraftContentRef.current = contentKeyOf(draftContentKey(serverDraft));
        } else if (localDraft) {
          applyDraft(localDraft);
          // Migrate the local winner up so it survives the shell
          // dropping browser storage before the next visit.
          queueServerSave({
            draft: withSavedAt(
              JSON.stringify({
                name: localDraft.name,
                config: localDraft.config,
                sections: localDraft.sections,
                card: localDraft.card,
              }),
              Date.now(),
            ),
          });
        } else if (!initialWasOwn) {
          // Nothing of theirs anywhere and the screen may hold someone
          // else's copy: start fresh, their copy untouched.
          applyDraft(freshDraft());
          setAvatar(null);
        }

        // Interface state: same newer-wins rule, validated against the
        // sections that will actually be on screen.
        const serverUi = server?.uiState
          ? (() => {
              try {
                return sanitizeUiState(
                  JSON.parse(server.uiState),
                  sectionsRef.current,
                );
              } catch {
                return null;
              }
            })()
          : null;
        const localUi = localUiRaw
          ? (() => {
              try {
                return sanitizeUiState(
                  JSON.parse(localUiRaw),
                  sectionsRef.current,
                );
              } catch {
                return null;
              }
            })()
          : null;
        let uiApplied = false;
        // Same anti-poison rule as the draft: untouched-default
        // interface state never beats a real saved place on stamp alone.
        const serverUiWins =
          serverUi !== null &&
          (!localUi ||
            (isDefaultUi(localUi) && !isDefaultUi(serverUi)) ||
            (!(isDefaultUi(serverUi) && !isDefaultUi(localUi)) &&
              savedAtOf(server?.uiState) >= savedAtOf(localUiRaw)));
        if (serverUi && serverUiWins) {
          // Keys come from the resolved copy applyUiState put on
          // screen, so the persist effect sees unchanged state and
          // doesn't re-save it moments after load.
          const appliedUi = applyUiState(serverUi);
          uiApplied = true;
          serverUiContentRef.current = contentKeyOf(JSON.stringify(appliedUi));
          lastPersistedUiKeyRef.current = serverUiContentRef.current;
        } else if (localUi) {
          const appliedUi = applyUiState(localUi);
          uiApplied = true;
          lastPersistedUiKeyRef.current = contentKeyOf(
            JSON.stringify(appliedUi),
          );
          queueServerSave({
            uiState: JSON.stringify({ ...appliedUi, savedAt: Date.now() }),
          });
        } else if (!initialWasOwn) {
          applyUiState({
            ...sanitizeUiState(null, sectionsRef.current),
            splitView: true,
            themeId: "default",
            startHere: true,
          });
          uiApplied = true;
        }
        release();
        if (!draftApplied && !uiApplied) {
          // On-screen state is already this viewer's own (the same
          // viewer returning) and no
          // copy existed to apply: record it under their keys and on
          // the server. Applied state persists through the normal
          // effects once it renders — never from the stale
          // pre-identification snapshot.
          flushCurrent();
        }
      })
      .catch(() => {
        if (cancelled || settled) return;
        settled = true;
        window.clearTimeout(timeout);
        settleNoViewer();
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
    // Mount-only: identity is read once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Scroll restore runs once the editor is actually shown.
  useEffect(() => {
    if (!identityReady) return;
    restoreScrollPositions();
    const retry = window.setTimeout(restoreScrollPositions, 300);
    const lateRetry = window.setTimeout(() => {
      restoreScrollPositions();
      restoringScrollRef.current = false;
    }, 900);
    return () => {
      window.clearTimeout(retry);
      window.clearTimeout(lateRetry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identityReady]);

  const save = useMutation({
    mutationFn: (asNew: boolean) =>
      api.saveDesign({
        id: asNew ? null : currentId,
        name: name.trim(),
        // Card fields always persist; the avatar image only when the whole
        // payload fits the server limit (the card panel says which).
        payload: JSON.stringify({
          name,
          config,
          sections,
          card,
          ...(avatarFitsSave && avatar
            ? { avatarDataUrl: avatar.dataUrl }
            : {}),
        }),
      }),
    onSuccess: (res, asNew) => {
      savedThisSessionRef.current.add(res.id);
      setCurrentId(res.id);
      setSaveError("");
      setNotice(asNew ? `Saved “${name.trim()}” as a new design.` : `Saved “${name.trim()}”.`);
      invalidate();
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : "Save failed."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteDesign({ id }),
    onSuccess: (_res, id) => {
      if (id === currentId) setCurrentId(null);
      setConfirmDeleteId(null);
      setNotice("Design deleted.");
      invalidate();
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : "Delete failed."),
  });
  const duplicate = useMutation({
    mutationFn: (id: number) => api.duplicateDesign({ id }),
    onSuccess: () => {
      setNotice("Design duplicated.");
      invalidate();
    },
    onError: (e) => setSaveError(e instanceof Error ? e.message : "Duplicate failed."),
  });

  // ---------- section presets ----------
  // A preset is one section's whole setup — style overrides (panel,
  // paper, tilt, closing included), blocks with their settings, and
  // its heading/body for full applies — saved under a name in the
  // viewer's own private library, so it persists across designs.
  // Applying one is an ordinary section edit: Undo brings the target
  // section back.
  const sectionPresets = useQuery({
    queryKey: ["section-presets"],
    queryFn: () => api.listSectionPresets({}),
  });
  const invalidatePresets = () =>
    queryClient.invalidateQueries({ queryKey: ["section-presets"] });
  const saveSectionPreset = useMutation({
    mutationFn: (args: { id: number | null; name: string; payload: string }) =>
      api.saveSectionPreset(args),
    onSuccess: (_res, args) => {
      setPresetError("");
      setNotice(
        args.id !== null
          ? `Updated section preset “${args.name}”.`
          : `Saved section preset “${args.name}”. Apply it to any section from the list here, in this design or another.`,
      );
      invalidatePresets();
    },
    onError: (e) =>
      setPresetError(e instanceof Error ? e.message : "The preset couldn't be saved."),
  });
  const renameSectionPreset = useMutation({
    mutationFn: (args: { id: number; name: string }) =>
      api.renameSectionPreset(args),
    onSuccess: (_res, args) => {
      setPresetError("");
      setNotice(`Renamed section preset to “${args.name}”.`);
      invalidatePresets();
    },
    onError: (e) =>
      setPresetError(e instanceof Error ? e.message : "The preset couldn't be renamed."),
  });
  const deleteSectionPreset = useMutation({
    mutationFn: (id: number) => api.deleteSectionPreset({ id }),
    onSuccess: () => {
      setPresetError("");
      setNotice("Section preset deleted. Sections it was applied to keep their setup.");
      invalidatePresets();
    },
    onError: (e) =>
      setPresetError(e instanceof Error ? e.message : "The preset couldn't be deleted."),
  });
  const presetBusy =
    saveSectionPreset.isPending ||
    renameSectionPreset.isPending ||
    deleteSectionPreset.isPending;

  // ---------- shared themes ----------
  // Style-only looks in a library everyone this editor is shared
  // with can see and apply, each labeled with its maker. This is the
  // one shared layer: saved designs, the draft, and section presets
  // carry a person's own words and stay private per person. Only a
  // theme's maker can update, rename, or delete it — tweaking
  // someone else's means copying it under your own name.
  const sharedThemes = useQuery({
    queryKey: ["shared-themes"],
    queryFn: () => api.listSharedThemes({}),
  });
  const invalidateSharedThemes = () =>
    queryClient.invalidateQueries({ queryKey: ["shared-themes"] });
  const saveSharedTheme = useMutation({
    mutationFn: (args: { id: number | null; name: string; payload: string }) =>
      api.saveSharedTheme(args),
    onSuccess: (_res, args) => {
      setSharedThemeError("");
      setNotice(
        args.id !== null
          ? `Updated your shared theme “${args.name}” with the current look.`
          : `Saved “${args.name}” to this browser's theme library, labeled as yours.`,
      );
      invalidateSharedThemes();
    },
    onError: (e) =>
      setSharedThemeError(
        e instanceof Error ? e.message : "The theme couldn't be saved.",
      ),
  });
  const copySharedTheme = useMutation({
    mutationFn: (id: number) => api.copySharedTheme({ id }),
    onSuccess: (_res, id) => {
      const source = sharedThemes.data?.themes.find((t) => t.id === id);
      setSharedThemeError("");
      setNotice(
        source
          ? `Copied “${source.name}” under your name. Apply your copy, tweak the look, then “Update with current look” on your copy saves your version — ${source.maker_label}'s original is unchanged.`
          : "Theme copied under your name.",
      );
      invalidateSharedThemes();
    },
    onError: (e) =>
      setSharedThemeError(
        e instanceof Error ? e.message : "The theme couldn't be copied.",
      ),
  });
  const renameSharedTheme = useMutation({
    mutationFn: (args: { id: number; name: string }) =>
      api.renameSharedTheme(args),
    onSuccess: (_res, args) => {
      setSharedThemeError("");
      setNotice(`Renamed your shared theme to “${args.name}”.`);
      invalidateSharedThemes();
    },
    onError: (e) =>
      setSharedThemeError(
        e instanceof Error ? e.message : "The theme couldn't be renamed.",
      ),
  });
  const deleteSharedTheme = useMutation({
    mutationFn: (id: number) => api.deleteSharedTheme({ id }),
    onSuccess: () => {
      setSharedThemeError("");
      setNotice(
        "Shared theme deleted. Designs already wearing that look keep it.",
      );
      invalidateSharedThemes();
    },
    onError: (e) =>
      setSharedThemeError(
        e instanceof Error ? e.message : "The theme couldn't be deleted.",
      ),
  });
  const sharedThemeBusy =
    saveSharedTheme.isPending ||
    copySharedTheme.isPending ||
    renameSharedTheme.isPending ||
    deleteSharedTheme.isPending;

  function set<K extends keyof Config>(key: K, value: Config[K]) {
    setConfig((c) => ({ ...c, [key]: value }));
  }
  function updateSectionStyle(
    idx: number,
    key: keyof SectionStyle,
    value: SectionStyle[keyof SectionStyle],
  ) {
    setSections((ss) =>
      ss.map((s, i) => (i === idx ? { ...s, style: { ...s.style, [key]: value } } : s)),
    );
  }
  function clearSectionStyle(idx: number, key: keyof SectionStyle) {
    setSections((ss) =>
      ss.map((s, i) => {
        if (i !== idx || !s.style) return s;
        const style = { ...s.style };
        delete style[key];
        return { ...s, style: Object.keys(style).length ? style : undefined };
      }),
    );
  }
  function resetSectionStyle(idx: number) {
    setSections((ss) =>
      ss.map((s, i) => (i === idx ? { ...s, style: undefined } : s)),
    );
  }
  function updateSectionBlocks(idx: number, blocks: Block[]) {
    setSections((ss) =>
      ss.map((s, i) =>
        i === idx ? { ...s, blocks: blocks.length ? blocks : undefined } : s,
      ),
    );
  }

  /**
   * Replace the section list as one discrete edit — reordering,
   * duplicating, deleting, applying a section preset. Unlike typing,
   * these record an undo step immediately, so Undo right after a move
   * or an apply restores the previous order/setup instead of waiting
   * out the typing debounce.
   */
  function commitSections(
    next: Section[],
    nextConfig: Config = config,
    nextCard: CardFields = card,
  ) {
    const nextJson = JSON.stringify({
      name,
      config: nextConfig,
      sections: next,
      card: nextCard,
    });
    if (nextJson === snapshotJson) return;
    // Pending typing becomes its own step first, so undoing this
    // discrete edit doesn't also undo the last keystrokes.
    flushPendingHistory();
    pastRef.current = [...pastRef.current.slice(-59), snapshotJson];
    futureRef.current = [];
    lastRecordedRef.current = nextJson;
    if (nextConfig !== config) setConfig(nextConfig);
    if (nextCard !== card) setCard(nextCard);
    setSections(next);
    sectionsRef.current = next;
    setHistoryTick((n) => n + 1);
  }

  /** Keep nested accordion state and the open Content group attached
   *  to their sections when the list is permuted. `order[newIndex]`
   *  is the old index now sitting there. */
  function remapSectionUi(order: number[]) {
    setNestedUi((prev) => {
      const next: Record<string, NestedSectionUi> = {};
      order.forEach((oldIdx, newIdx) => {
        const value = prev[String(oldIdx)];
        if (value) next[String(newIdx)] = value;
      });
      return next;
    });
    const match = openContentGroup
      ? /^content-section-(\d+)$/.exec(openContentGroup)
      : null;
    if (match) {
      const newIdx = order.indexOf(Number(match[1]));
      if (newIdx >= 0) setOpenContentGroup(`content-section-${newIdx}`);
    }
    // Preset source/target picks follow their sections too.
    const follow = (idx: number) => {
      const at = order.indexOf(idx);
      return at >= 0 ? at : Math.min(idx, Math.max(0, order.length - 1));
    };
    setPresetSourceIdx((idx) => follow(idx));
    setPresetTargetIdx((idx) => follow(idx));
  }

  /** Move a section to a new position in export order. */
  function reorderSection(from: number, to: number) {
    if (from === to || from < 0 || to < 0) return;
    if (from >= sections.length || to >= sections.length) return;
    const order = sections.map((_, i) => i);
    const [moved] = order.splice(from, 1);
    if (moved === undefined) return;
    order.splice(to, 0, moved);
    commitSections(order.map((oldIdx) => sections[oldIdx]!));
    remapSectionUi(order);
  }

  function moveSection(idx: number, direction: -1 | 1) {
    reorderSection(idx, idx + direction);
  }

  /**
   * Move one block one step in export order. `orderedIdx` is its
   * position among the section's blocks in load order (before-body
   * blocks, then after-body). Stepping across the body flips
   * placement; stepping past the section's first/last item carries
   * the block into the neighboring section (end of the one above,
   * start of the one below), so blocks can travel the whole list.
   */
  function moveBlockInExportOrder(sectionIdx: number, orderedIdx: number, direction: -1 | 1) {
    const section = sections[sectionIdx];
    if (!section?.blocks?.length) return;
    const ordered = orderBlocks(section.blocks);
    const nextBlocks = moveBlockOrder(ordered, orderedIdx, direction);
    if (nextBlocks) {
      commitSections(
        sections.map((s, i) => (i === sectionIdx ? { ...s, blocks: nextBlocks } : s)),
      );
      return;
    }
    const block = ordered[orderedIdx];
    const neighborIdx = sectionIdx + direction;
    const neighbor = sections[neighborIdx];
    if (!block || !neighbor) return;
    const remaining = ordered.filter((_, i) => i !== orderedIdx);
    const moved: Block = {
      ...block,
      placement: direction === -1 ? "after" : "before",
    };
    const neighborBlocks =
      direction === -1
        ? [...orderBlocks(neighbor.blocks ?? []), moved]
        : [moved, ...orderBlocks(neighbor.blocks ?? [])];
    commitSections(
      sections.map((s, i) => {
        if (i === sectionIdx)
          return { ...s, blocks: remaining.length ? remaining : undefined };
        if (i === neighborIdx) return { ...s, blocks: neighborBlocks };
        return s;
      }),
    );
    setNotice(
      `Moved the ${BLOCK_LABELS[block.type].toLowerCase()} block into section ${neighborIdx + 1}. Undo brings it back.`,
    );
  }

  /** Whether a block can step that way, counting the neighboring section. */
  function canMoveBlockInExportOrder(
    sectionIdx: number,
    orderedIdx: number,
    direction: -1 | 1,
  ): boolean {
    const section = sections[sectionIdx];
    if (!section?.blocks?.length) return false;
    if (moveBlockOrder(orderBlocks(section.blocks), orderedIdx, direction)) return true;
    return sections[sectionIdx + direction] !== undefined;
  }

  /** Duplicate one block right below itself in export order. */
  function duplicateBlockInExportOrder(sectionIdx: number, blockId: string) {
    const section = sections[sectionIdx];
    if (!section?.blocks) return;
    const ordered = orderBlocks(section.blocks);
    const at = ordered.findIndex((b) => b.id === blockId);
    const source = ordered[at];
    if (!source) return;
    const next = [...ordered];
    next.splice(at + 1, 0, cloneBlock(source));
    commitSections(
      sections.map((s, i) => (i === sectionIdx ? { ...s, blocks: next } : s)),
    );
    setNotice(
      `Duplicated the ${BLOCK_LABELS[source.type].toLowerCase()} block in section ${sectionIdx + 1}. Undo removes the copy.`,
    );
  }

  function duplicateSection(idx: number) {
    const source = sections[idx];
    if (!source) return;
    commitSections([
      ...sections.slice(0, idx + 1),
      cloneSection(source),
      ...sections.slice(idx + 1),
    ]);
    setNestedUi((prev) => {
      const next: Record<string, NestedSectionUi> = {};
      for (const [key, value] of Object.entries(prev)) {
        const at = Number(key);
        next[String(at > idx ? at + 1 : at)] = value;
      }
      return next;
    });
    setOpenContentGroup(`content-section-${idx + 1}`);
    setNotice(
      `Duplicated section ${idx + 1}. The copy sits right below it — reorder in Export order if it belongs elsewhere. Undo removes it.`,
    );
  }

  // ---------- Export order organizer ----------
  // One sequence (banner / title / subtitle / sections / footer) with
  // "+" insert points between every pair of load items, so a new
  // banner, intro, middle, or warnings piece can be added exactly
  // where it belongs instead of rebuilt into the document by hand.
  // The same controls render in In / Out (their home) and Content.

  const MATTER_SLOT_FIELD = {
    banner: "bannerSlot",
    title: "titleSlot",
    subtitle: "subtitleSlot",
    footer: "footerSlot",
  } as const;

  function configWithMatter(
    slots: Partial<Record<MatterKind, number>>,
    order?: MatterKind[],
    extra: Partial<Config> = {},
  ): Config {
    const next: Config = { ...config, ...extra };
    for (const kind of MATTER_KINDS) {
      const slot = slots[kind];
      if (slot !== undefined) {
        next[MATTER_SLOT_FIELD[kind]] = Math.max(0, Math.min(999, Math.round(slot)));
      }
    }
    if (order) next.matterOrder = order.join(",");
    return next;
  }

  /** Keep per-section interface state attached when sections are inserted. */
  function shiftSectionUiForInsert(pos: number, count = 1) {
    setNestedUi((prev) => {
      const next: Record<string, NestedSectionUi> = {};
      for (const [key, value] of Object.entries(prev)) {
        const at = Number(key);
        next[String(at >= pos ? at + count : at)] = value;
      }
      return next;
    });
    const match = openContentGroup
      ? /^content-section-(\d+)$/.exec(openContentGroup)
      : null;
    if (match && Number(match[1]) >= pos) {
      setOpenContentGroup(`content-section-${Number(match[1]) + count}`);
    }
    setPresetSourceIdx((at) => (at >= pos ? at + count : at));
    setPresetTargetIdx((at) => (at >= pos ? at + count : at));
  }

  /**
   * Insert sections at a "+" point in the load sequence, as one
   * undoable edit. Frame pieces below the point shift down so they
   * stay after the same sections; pieces above keep their slots.
   * `matterAtPoint` pieces (brought in from another design) land at
   * the point itself, ahead of the inserted sections, and
   * `extraConfig` / `nextCard` ride along in the same undo step.
   */
  function insertSectionsAtLoadPoint(
    point: number,
    inserted: Section[],
    notice: string,
    opts: {
      extraConfig?: Partial<Config>;
      matterAtPoint?: MatterKind[];
      nextCard?: CardFields;
    } = {},
  ) {
    const sequence = loadSequence(config, sections.length);
    const pos = sequence
      .slice(0, point)
      .filter((item) => item.kind === "section").length;
    const present = matterPresent(config);
    const slots: Partial<Record<MatterKind, number>> = {};
    for (const kind of MATTER_KINDS) {
      const at = sequence.findIndex(
        (item) => item.kind === "matter" && item.matter === kind,
      );
      const belowPoint = present[kind]
        ? at >= point
        : config[MATTER_SLOT_FIELD[kind]] >= pos &&
          config[MATTER_SLOT_FIELD[kind]] < 999;
      if (belowPoint) {
        slots[kind] = config[MATTER_SLOT_FIELD[kind]] + inserted.length;
      }
    }
    for (const kind of opts.matterAtPoint ?? []) slots[kind] = pos;
    commitSections(
      [...sections.slice(0, pos), ...inserted, ...sections.slice(pos)],
      configWithMatter(slots, undefined, opts.extraConfig ?? {}),
      opts.nextCard ?? card,
    );
    if (inserted.length) shiftSectionUiForInsert(pos, inserted.length);
    setOrganizerInsert(null);
    setNotice(notice);
  }

  /** Insert one section at a "+" point in the load sequence. */
  function insertSectionAtLoadPoint(point: number, section: Section, label: string) {
    const pos = loadSequence(config, sections.length)
      .slice(0, point)
      .filter((item) => item.kind === "section").length;
    insertSectionsAtLoadPoint(
      point,
      [section],
      `${label} added as section ${pos + 1} in export order. Edit its heading and body in Content. Undo removes it.`,
    );
  }

  /** Starter sections for the common load-ins, ready to edit. */
  function starterSection(
    kind: "section" | "banner" | "intro" | "middle" | "warnings",
  ): { section: Section; label: string } {
    switch (kind) {
      case "banner": {
        const block = createBlock("image");
        return {
          section: {
            heading: "",
            body: "",
            blocks: [{ ...block, placement: "before" }],
          },
          label: "Banner image section",
        };
      }
      case "intro":
        return { section: { heading: "Introduction", body: "" }, label: "Intro section" };
      case "middle":
        return { section: { heading: "Middle", body: "" }, label: "Middle section" };
      case "warnings": {
        const block = createBlock("warning");
        return {
          section: { heading: "Warnings", body: "", blocks: [block] },
          label: "Warnings section",
        };
      }
      default:
        return { section: { heading: "New section", body: "" }, label: "New section" };
    }
  }

  /**
   * Insert a block at a "+" point inside a section. Points count the
   * body text as an item, so a block can land before it, after it, or
   * between two blocks on either side.
   */
  function insertBlockAt(sectionIdx: number, point: number, type: BlockType) {
    const section = sections[sectionIdx];
    if (!section) return;
    const ordered = orderBlocks(section.blocks ?? []);
    const beforeCount = ordered.filter((b) => b.placement === "before").length;
    const block = createBlock(type);
    const placed: Block = {
      ...block,
      placement: point <= beforeCount ? "before" : "after",
    };
    const at =
      point <= beforeCount ? point : beforeCount + (point - beforeCount - 1);
    const next = [...ordered];
    next.splice(Math.max(0, Math.min(next.length, at)), 0, placed);
    commitSections(
      sections.map((s, i) => (i === sectionIdx ? { ...s, blocks: next } : s)),
    );
    updateNestedUi(sectionIdx, { blocksOpen: true, openBlockId: placed.id });
    setOrganizerInsert(null);
    setNotice(
      `${BLOCK_LABELS[type]} block added to section ${sectionIdx + 1}, ${placed.placement} its body text. Edit it in Content under “Blocks in this section.” Undo removes it.`,
    );
  }

  /** Move the banner/title/subtitle/footer one step in the sequence. */
  function moveMatter(kind: MatterKind, direction: -1 | 1) {
    const sequence = loadSequence(config, sections.length);
    const at = sequence.findIndex(
      (item) => item.kind === "matter" && item.matter === kind,
    );
    const neighbor = sequence[at + direction];
    if (at < 0 || !neighbor) return;
    if (neighbor.kind === "matter") {
      const order = matterOrderList(config);
      const a = order.indexOf(kind);
      const b = order.indexOf(neighbor.matter);
      [order[a], order[b]] = [order[b]!, order[a]!];
      commitSections(sections, configWithMatter({}, order));
    } else {
      const slot = matterSlot(config, kind, sections.length) + direction;
      commitSections(sections, configWithMatter({ [kind]: slot }));
    }
  }

  /**
   * Put a frame piece (banner/title/subtitle/footer) at a "+" point,
   * creating placeholder text when it doesn't exist yet. The banner
   * needs an image URL, so that one jumps to its Content field with
   * its slot already set — paste the URL and it loads right there.
   */
  function insertMatterAt(point: number, kind: MatterKind) {
    const sequence = loadSequence(config, sections.length);
    const pos = sequence
      .slice(0, point)
      .filter((item) => item.kind === "section").length;
    const order = matterOrderList(config).filter((k) => k !== kind);
    const lastBefore = [...sequence.slice(0, point)]
      .reverse()
      .find((item) => item.kind === "matter");
    const firstAfter = sequence
      .slice(point)
      .find((item) => item.kind === "matter");
    const at =
      lastBefore?.kind === "matter"
        ? order.indexOf(lastBefore.matter) + 1
        : firstAfter?.kind === "matter"
          ? order.indexOf(firstAfter.matter)
          : order.length;
    order.splice(Math.max(0, at), 0, kind);
    const present = matterPresent(config)[kind];
    const extra: Partial<Config> = {};
    if (!present) {
      if (kind === "title") extra.titleText = "New title";
      if (kind === "subtitle") extra.subtitleText = "New subtitle";
      if (kind === "footer") extra.footerText = "Footer line";
    }
    commitSections(sections, configWithMatter({ [kind]: pos }, order, extra));
    setOrganizerInsert(null);
    if (kind === "banner" && !present) {
      setOpenContentGroup("Title, subtitle, banner & footer");
      changeTab("content");
      setNotice(
        "Banner slot set in export order. Paste a banner image URL here and it will load at that point. Undo removes the slot.",
      );
    } else {
      setNotice(
        present
          ? `${MATTER_LABELS[kind]} moved to that point in export order. Undo brings it back.`
          : `${MATTER_LABELS[kind]} added at that point in export order — edit its text in Content under “Title, subtitle, banner & footer.” Undo removes it.`,
      );
    }
  }

  // ---------- bring pieces in from another saved design ----------
  // The library is private per person (listDesigns only ever returns
  // the viewer's own designs), and importing only reads the source:
  // ticked sections/blocks/frame pieces are copied into the design
  // being edited at the chosen "+" point, with fresh block ids, as
  // one undoable edit. The source design is never written.

  /** The saved design picked in the import panel, parsed; null if none. */
  function importSource(): { row: SavedDesignRowData; parsed: Snapshot } | null {
    const row = designs.data?.designs.find((d) => d.id === importDesignId);
    if (!row) return null;
    const parsed = parseSavedDesign(row.payload);
    return parsed ? { row, parsed } : null;
  }

  function toggleImportPiece(key: string) {
    setImportSelection((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
    setImportDesignError("");
  }

  /**
   * Copy one source section (or, with `blocksOnly`, just ticked blocks
   * from it in a blank wrapper section) for import. "Keep" bakes the
   * source design's effective section look into style overrides —
   * only where it differs from this design's global look — so the
   * piece arrives looking as it did at home. "Adopt" strips section
   * overrides and block color/font overrides so the piece takes on
   * this design's theme. Either way blocks get fresh ids.
   */
  function importedSectionCopy(
    section: Section,
    sourceConfig: Config,
    sourceIdx: number,
    blocksOnly?: Block[],
  ): Section {
    const base: Section = blocksOnly
      ? { heading: "", body: "", style: section.style, blocks: blocksOnly }
      : section;
    const clone = cloneSection(base);
    if (importStyleMode === "adopt") {
      delete clone.style;
      for (const block of clone.blocks ?? []) {
        const fields = block as unknown as Record<string, unknown>;
        for (const key of Object.keys(fields)) {
          // "color" is DividerBlock/WaxSealBlock's own color field;
          // it adopts the theme like every *Color override.
          if (key.endsWith("Color") || key === "color" || key === "titleFont")
            fields[key] = null;
        }
      }
      return clone;
    }
    const style: Record<string, unknown> = {};
    for (const key of SECTION_STYLE_KEYS) {
      if (key === "dropCap") continue;
      const effective = section.style?.[key] ?? sourceConfig[key];
      if (effective !== config[key]) style[key] = effective;
    }
    // Drop caps are positional in the source ("first" = its first
    // section only); pin the on/off this section actually had.
    const dropCapOn =
      section.style?.dropCap !== undefined
        ? section.style.dropCap !== "none"
        : sourceConfig.dropCap === "each" ||
          (sourceConfig.dropCap === "first" && sourceIdx === 0);
    style.dropCap = dropCapOn ? "each" : "none";
    clone.style = style as SectionStyle;
    return clone;
  }

  /** Card fields after merging the source design's, per the chosen mode. */
  function mergedCardFields(source: CardFields): CardFields {
    if (importCardMode === "none") return card;
    if (importCardMode === "replace") return sanitizeCard(source);
    const next: CardFields = {
      ...card,
      alternateGreetings: [...card.alternateGreetings],
      extensions: { ...source.extensions, ...card.extensions },
    };
    const scalarKeys = [
      "title",
      "previewHook",
      "personality",
      "scenario",
      "firstMessage",
      "creator",
      "creatorNotes",
      "mesExample",
      "systemPrompt",
      "postHistoryInstructions",
      "characterVersion",
    ] as const;
    for (const key of scalarKeys) {
      if (!next[key].trim() && source[key].trim()) next[key] = source[key];
    }
    // Greetings (intros) and tags accumulate rather than only filling
    // a blank: assembling one document from several is the point.
    for (const greeting of source.alternateGreetings) {
      if (greeting.trim() && !next.alternateGreetings.includes(greeting)) {
        next.alternateGreetings.push(greeting);
      }
    }
    const tags = next.tags.split(",").map((t) => t.trim()).filter(Boolean);
    for (const tag of source.tags.split(",").map((t) => t.trim()).filter(Boolean)) {
      if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) tags.push(tag);
    }
    next.tags = tags.join(", ");
    return next;
  }

  /** Import the ticked pieces of the picked saved design at a "+" point. */
  function importFromSavedDesign(point: number) {
    const source = importSource();
    if (!source) {
      setImportDesignError(
        "Pick one of your saved designs first — its sections will list here to tick.",
      );
      return;
    }
    const { row, parsed } = source;
    const picked = new Set(
      importSelection
        .filter((key) => key.startsWith(`${row.id}:`))
        .map((key) => key.slice(String(row.id).length + 1)),
    );
    const inserted: Section[] = [];
    let sectionCount = 0;
    parsed.sections.forEach((section, idx) => {
      if (picked.has(`s:${idx}`)) {
        inserted.push(importedSectionCopy(section, parsed.config, idx));
        sectionCount += 1;
        return;
      }
      const blocks = (section.blocks ?? []).filter((block) =>
        picked.has(`b:${idx}:${block.id}`),
      );
      if (blocks.length) {
        inserted.push(importedSectionCopy(section, parsed.config, idx, blocks));
      }
    });
    const matterKinds = MATTER_KINDS.filter(
      (kind) => picked.has(`m:${kind}`) && matterPresent(parsed.config)[kind],
    );
    const nextCard = mergedCardFields(parsed.card);
    const cardChanged = JSON.stringify(nextCard) !== JSON.stringify(card);
    if (!inserted.length && !matterKinds.length && !cardChanged) {
      setImportDesignError(
        importCardMode !== "none" && !cardChanged
          ? `Nothing ticked, and “${row.name}” has no card fields this design is missing. Tick a section, block, or frame piece to bring in.`
          : `Tick at least one section, block, or frame piece from “${row.name}” to bring in.`,
      );
      return;
    }
    const extraConfig: Partial<Config> = {};
    for (const kind of matterKinds) {
      if (kind === "banner") {
        extraConfig.bannerUrl = parsed.config.bannerUrl;
        extraConfig.captionText = parsed.config.captionText;
      } else if (kind === "title") {
        extraConfig.titleText = parsed.config.titleText;
      } else if (kind === "subtitle") {
        extraConfig.subtitleText = parsed.config.subtitleText;
      } else {
        extraConfig.footerText = parsed.config.footerText;
      }
    }
    const pieces: string[] = [];
    if (sectionCount) {
      pieces.push(`${sectionCount} section${sectionCount === 1 ? "" : "s"}`);
    }
    if (inserted.length > sectionCount) {
      pieces.push(
        `${inserted.length - sectionCount} block-only section${inserted.length - sectionCount === 1 ? "" : "s"}`,
      );
    }
    if (matterKinds.length) {
      pieces.push(matterKinds.map((kind) => MATTER_LABELS[kind].toLowerCase()).join(", "));
    }
    if (cardChanged) pieces.push("card fields");
    insertSectionsAtLoadPoint(
      point,
      inserted,
      `Brought ${pieces.join(" + ")} from “${row.name}” into this design${
        inserted.length ? " at that point in export order" : ""
      } (${importStyleMode === "keep" ? "keeping their source look" : "adopting this design's theme"}). “${row.name}” itself is unchanged. Undo removes the import.`,
      { extraConfig, matterAtPoint: matterKinds, nextCard },
    );
    setImportSelection((prev) =>
      prev.filter((key) => !key.startsWith(`${row.id}:`)),
    );
    setImportDesignError("");
  }

  function scrollEditorToTop() {
    window.setTimeout(() => {
      if (splitActive) editorPaneRef.current?.scrollTo({ top: 0 });
      else editorPaneRef.current?.scrollIntoView({ block: "start" });
    }, 50);
  }

  /** Jump from the organizer to a section's editor in Content. */
  function jumpToSection(idx: number) {
    setOpenContentGroup(`content-section-${idx}`);
    changeTab("content");
    scrollEditorToTop();
  }

  /** Jump from the organizer to the banner/title/subtitle/footer fields. */
  function jumpToMatter() {
    setOpenContentGroup("Title, subtitle, banner & footer");
    changeTab("content");
    scrollEditorToTop();
  }

  function deleteSection(idx: number) {
    if (sections.length <= 1) return;
    // Frame pieces below the deleted section shift up one slot so
    // they stay anchored to the same following section.
    const slots: Partial<Record<MatterKind, number>> = {};
    for (const kind of MATTER_KINDS) {
      const slot = config[MATTER_SLOT_FIELD[kind]];
      if (slot > idx && slot < 999) slots[kind] = slot - 1;
    }
    commitSections(
      sections.filter((_, i) => i !== idx),
      configWithMatter(slots),
    );
    setNestedUi((prev) => {
      const next: Record<string, NestedSectionUi> = {};
      for (const [key, value] of Object.entries(prev)) {
        const at = Number(key);
        if (at === idx) continue;
        next[String(at > idx ? at - 1 : at)] = value;
      }
      return next;
    });
    if (openContentGroup === `content-section-${idx}`) {
      setOpenContentGroup(null);
    }
    setPresetSourceIdx((at) => Math.min(at, sections.length - 2));
    setPresetTargetIdx((at) => Math.min(at, sections.length - 2));
  }

  function sectionLabel(idx: number): string {
    const heading = sections[idx]?.heading.trim();
    return heading ? `Section ${idx + 1} — ${heading}` : `Section ${idx + 1}`;
  }

  /** Section presets lives below the sections now; bring it on screen. */
  function scrollSectionPresetsIntoView() {
    requestAnimationFrame(() => {
      document
        .getElementById("section-presets-anchor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  /** Open Section presets with this section picked as the save source. */
  function saveSectionAsPreset(idx: number) {
    setPresetSourceIdx(idx);
    const heading = sections[idx]?.heading.trim();
    setPresetName(heading ? `${heading} setup` : `Section ${idx + 1} setup`);
    setPresetError("");
    setOpenContentGroup("Section presets");
    scrollSectionPresetsIntoView();
  }

  /** Open Section presets with this section picked as the apply target. */
  function applyPresetToSection(idx: number) {
    setPresetTargetIdx(idx);
    setPresetError("");
    setOpenContentGroup("Section presets");
    scrollSectionPresetsIntoView();
  }

  function savePresetFromSection() {
    const source = sections[presetSourceIdx];
    const trimmed = presetName.trim();
    if (!source) {
      setPresetError("Pick a section to save as a preset first.");
      return;
    }
    if (!trimmed) {
      setPresetError("Give the preset a name first.");
      return;
    }
    // Saving under an existing preset's name updates that preset, so
    // refining a section and re-saving keeps one current version.
    const existing = sectionPresets.data?.presets.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase(),
    );
    saveSectionPreset.mutate({
      id: existing?.id ?? null,
      name: trimmed,
      payload: JSON.stringify(source),
    });
  }

  const PRESET_MODE_LABELS: Record<SectionPresetMode, string> = {
    "style-blocks": "style + blocks, keep target text",
    "style-only": "style only, keep target text and blocks",
    full: "full section, including heading and body",
  };

  function applyPresetToTarget(presetName: string, presetSection: Section) {
    const target = sections[presetTargetIdx];
    if (!target) {
      setPresetError("Pick a section to apply the preset to first.");
      return;
    }
    commitSections(
      sections.map((s, i) =>
        i === presetTargetIdx ? applySectionPreset(s, presetSection, presetMode) : s,
      ),
    );
    setPresetError("");
    setNotice(
      `Applied preset “${presetName}” to ${sectionLabel(presetTargetIdx)} (${PRESET_MODE_LABELS[presetMode]}). Undo brings the old section back.`,
    );
  }

  function addPresetAsNewSection(presetName: string, presetSection: Section) {
    commitSections([...sections, cloneSection(presetSection)]);
    setOpenContentGroup(`content-section-${sections.length}`);
    setPresetError("");
    setNotice(
      `Added preset “${presetName}” as section ${sections.length + 1}. Reorder it in Export order if it belongs elsewhere. Undo removes it.`,
    );
  }
  // A preset replaces style values only: the design's own text (title,
  // subtitle, banner, caption, footer, hint word), its sections, and every
  // saved design stay exactly as they are. The debounced snapshot history
  // records the previous look, so Undo restores it.
  function applyPreset(preset: Preset) {
    setConfig((c) => ({
      ...preset.config,
      titleText: c.titleText,
      subtitleText: c.subtitleText,
      bannerUrl: c.bannerUrl,
      captionText: c.captionText,
      footerText: c.footerText,
      summaryHint: c.summaryHint,
      bannerSlot: c.bannerSlot,
      titleSlot: c.titleSlot,
      subtitleSlot: c.subtitleSlot,
      footerSlot: c.footerSlot,
      matterOrder: c.matterOrder,
    }));
    setPresetRecent((recent) =>
      [preset.name, ...recent.filter((n) => n !== preset.name)].slice(0, 8),
    );
    setNotice(`Applied the ${preset.name} preset. Undo brings the old look back.`);
  }
  // A shared theme applies like a preset — style values only, the
  // design's own words and section order untouched — and the maker
  // stays credited in the notice.
  function applySharedTheme(theme: SharedThemeRowData, style: Config) {
    setConfig((c) => ({
      ...style,
      titleText: c.titleText,
      subtitleText: c.subtitleText,
      bannerUrl: c.bannerUrl,
      captionText: c.captionText,
      footerText: c.footerText,
      summaryHint: c.summaryHint,
      bannerSlot: c.bannerSlot,
      titleSlot: c.titleSlot,
      subtitleSlot: c.subtitleSlot,
      footerSlot: c.footerSlot,
      matterOrder: c.matterOrder,
    }));
    setNotice(
      `Applied “${theme.name}” by ${theme.maker_label}. Your words and sections didn't change, and Undo brings the old look back.`,
    );
  }
  function saveCurrentAsSharedTheme() {
    const trimmed = sharedThemeName.trim();
    if (!trimmed) {
      setSharedThemeError("Give the theme a name first.");
      return;
    }
    // Saving under the name of a theme you already made updates it;
    // a name someone else used makes your own theme beside theirs,
    // told apart by the maker label.
    const existing = sharedThemes.data?.themes.find(
      (t) => t.is_mine && t.name.toLowerCase() === trimmed.toLowerCase(),
    );
    saveSharedTheme.mutate({
      id: existing?.id ?? null,
      name: trimmed,
      payload: themePayloadOf(config),
    });
    if (!existing) setSharedThemeName("");
  }
  function updateSharedThemeWithCurrent(theme: SharedThemeRowData) {
    saveSharedTheme.mutate({
      id: theme.id,
      name: theme.name,
      payload: themePayloadOf(config),
    });
  }
  function togglePresetFavorite(name: string) {
    setPresetFavorites((favorites) =>
      favorites.includes(name)
        ? favorites.filter((n) => n !== name)
        : [...favorites, name],
    );
  }
  function surprise() {
    const others = PRESETS.filter((p) => !matchesPreset(config, p));
    const preset = others[Math.floor(Math.random() * others.length)] ?? PRESETS[0]!;
    applyPreset(preset);
  }
  function resetStyle() {
    setConfig((c) => ({
      ...DEFAULT_CONFIG,
      titleText: c.titleText,
      subtitleText: c.subtitleText,
      bannerUrl: c.bannerUrl,
      captionText: c.captionText,
      footerText: c.footerText,
      summaryHint: c.summaryHint,
      bannerSlot: c.bannerSlot,
      titleSlot: c.titleSlot,
      subtitleSlot: c.subtitleSlot,
      footerSlot: c.footerSlot,
      matterOrder: c.matterOrder,
    }));
    setNotice("Style reset to the editor default. Undo brings the old look back.");
  }

  // Saved storage meter: re-measure when the Saved tab opens and
  // whenever the library lists change (a save/delete/duplicate/
  // restore just landed), plus on focus and cross-tab storage
  // changes so edits in the companion editor show up too.
  useEffect(() => {
    const refresh = () => setStorageUsedBytes(measureLocalStorageBytes());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [tab, designs.data, sectionPresets.data, sharedThemes.data]);

  /** Legacy clipboard path for contexts where the async Clipboard
   *  API is missing or refused (permissions, non-secure origin,
   *  some in-app WebViews): a temporary off-screen textarea. */
  function copyTextFallback(text: string): boolean {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }

  async function copyText(text: string, label: string, copiedKey?: string) {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) copied = copyTextFallback(text);
    if (copied) {
      setNotice(`${label} copied — ${text.length.toLocaleString()} characters.`);
      if (copiedKey) {
        setCopiedField(copiedKey);
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(
          () => setCopiedField(null),
          2500,
        );
      }
    } else {
      setNotice(
        `Couldn't copy ${label} automatically. Select the text and copy it manually.`,
      );
    }
  }
  function downloadBlob(filename: string, blob: Blob): boolean {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      // Some mobile WebViews ignore clicks on detached anchors, and
      // revoking the object URL too soon after click() can cancel
      // the download in Safari/WebViews before it starts — a large
      // card PNG makes that window longer, so keep the URL alive
      // for a full minute.
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return true;
    } catch {
      return false;
    }
  }
  function download(filename: string, text: string, type: string) {
    downloadBlob(filename, new Blob([text], { type }));
  }

  // Full-library backup: every saved design and section preset in one
  // JSON file (single-design bundles in In / Out don't carry section
  // presets). Restoring adds copies alongside what's already here —
  // it never overwrites or deletes — so restoring the same backup
  // twice duplicates rather than clobbers.
  function downloadLibraryBackup() {
    const backup = {
      kind: "praesidium-css-editor-library",
      version: 1,
      exportedAt: new Date().toISOString(),
      designs: (designs.data?.designs ?? []).map((d) => ({
        name: d.name,
        payload: d.payload,
        updated_at: d.updated_at,
      })),
      sectionPresets: (sectionPresets.data?.presets ?? []).map((preset) => ({
        name: preset.name,
        payload: preset.payload,
        updated_at: preset.updated_at,
      })),
      // Only themes you made: other people's stay in the shared
      // library under their names, and a restore must not republish
      // them as yours.
      sharedThemes: (sharedThemes.data?.themes ?? [])
        .filter((theme) => theme.is_mine)
        .map((theme) => ({
          name: theme.name,
          payload: theme.payload,
          updated_at: theme.updated_at,
        })),
    };
    download(
      "praesidium-css-editor-library-backup.json",
      JSON.stringify(backup, null, 2),
      "application/json",
    );
    setBackupError("");
    setNotice(
      `Library backup downloaded — ${backup.designs.length} saved design${backup.designs.length === 1 ? "" : "s"}, ${backup.sectionPresets.length} section preset${backup.sectionPresets.length === 1 ? "" : "s"}, and ${backup.sharedThemes.length} shared theme${backup.sharedThemes.length === 1 ? "" : "s"} you made.`,
    );
  }

  async function restoreLibraryBackup(file: File) {
    setBackupBusy(true);
    setBackupError("");
    try {
      if (file.size > 20_000_000) {
        throw new Error("That backup file is too large to restore here.");
      }
      const parsed = JSON.parse(await file.text()) as {
        kind?: unknown;
        designs?: unknown;
        sectionPresets?: unknown;
        sharedThemes?: unknown;
      };
      if (
        parsed.kind !== "praesidium-css-editor-library" ||
        !Array.isArray(parsed.designs) ||
        !Array.isArray(parsed.sectionPresets) ||
        (parsed.sharedThemes !== undefined &&
          !Array.isArray(parsed.sharedThemes))
      ) {
        throw new Error(
          "That isn't a library backup from this editor (Saved → Download backup).",
        );
      }
      const backupThemes = Array.isArray(parsed.sharedThemes)
        ? parsed.sharedThemes
        : [];
      if (
        parsed.designs.length > 200 ||
        parsed.sectionPresets.length > 200 ||
        backupThemes.length > 200
      ) {
        throw new Error("That backup holds more entries than a restore allows (200 of each).");
      }
      const entries = (
        rows: unknown[],
        payloadLimit: number,
      ): { name: string; payload: string }[] =>
        rows.map((row) => {
          const entry = row as { name?: unknown; payload?: unknown };
          if (
            typeof entry.name !== "string" ||
            !entry.name.trim() ||
            typeof entry.payload !== "string" ||
            entry.payload.length < 2 ||
            entry.payload.length > payloadLimit
          ) {
            throw new Error("That backup contains an entry that can't be restored.");
          }
          const payload: unknown = JSON.parse(entry.payload);
          if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
            throw new Error("That backup contains an entry that can't be restored.");
          }
          return { name: entry.name.trim().slice(0, 120), payload: entry.payload };
        });
      const designEntries = entries(parsed.designs, 400_000);
      const presetEntries = entries(parsed.sectionPresets, 200_000);
      const themeEntries = entries(backupThemes, 50_000);
      let restoredDesigns = 0;
      let restoredPresets = 0;
      let restoredThemes = 0;
      const failures: string[] = [];
      for (const entry of designEntries) {
        try {
          await api.saveDesign({ id: null, name: entry.name, payload: entry.payload });
          restoredDesigns += 1;
        } catch (error) {
          failures.push(
            `“${entry.name}” (${error instanceof Error ? error.message : "couldn't save"})`,
          );
        }
      }
      for (const entry of presetEntries) {
        try {
          await api.saveSectionPreset({
            id: null,
            name: entry.name,
            payload: entry.payload,
          });
          restoredPresets += 1;
        } catch (error) {
          failures.push(
            `preset “${entry.name}” (${error instanceof Error ? error.message : "couldn't save"})`,
          );
        }
      }
      for (const entry of themeEntries) {
        try {
          await api.saveSharedTheme({
            id: null,
            name: entry.name,
            payload: entry.payload,
          });
          restoredThemes += 1;
        } catch (error) {
          failures.push(
            `theme “${entry.name}” (${error instanceof Error ? error.message : "couldn't save"})`,
          );
        }
      }
      invalidate();
      invalidatePresets();
      invalidateSharedThemes();
      const summary = `Restored ${restoredDesigns} saved design${restoredDesigns === 1 ? "" : "s"}, ${restoredPresets} section preset${restoredPresets === 1 ? "" : "s"}, and ${restoredThemes} shared theme${restoredThemes === 1 ? "" : "s"} as new copies.`;
      if (failures.length) {
        setBackupError(`${summary} Couldn't restore: ${failures.join("; ")}`);
      } else {
        setNotice(summary);
      }
    } catch (error) {
      setBackupError(
        error instanceof Error
          ? error.message
          : "That backup couldn't be restored.",
      );
    } finally {
      setBackupBusy(false);
    }
  }
  function loadDesign(
    design: { id: number; name: string; payload: string },
    keepTab = false,
  ) {
    try {
      const parsed = JSON.parse(design.payload) as Partial<Snapshot> & {
        avatarDataUrl?: unknown;
      };
      if (!parsed.config || !Array.isArray(parsed.sections)) throw new Error("bad payload");
      setName(design.name);
      setConfig(sanitizeConfig(parsed.config));
      setSections(sanitizeSections(parsed.sections));
      setNestedUi({});
      // Designs saved before card export existed simply have no card fields.
      setCard(sanitizeCard(parsed.card));
      setAvatar(avatarFromDataUrl(++avatarIdRef.current, parsed.avatarDataUrl));
      setBuiltCard(null);
      setCardError("");
      setCurrentId(design.id);
      setNotice(
        keepTab ? `Resumed “${design.name}”.` : `Loaded “${design.name}”.`,
      );
      if (!keepTab) changeTab("preview");
    } catch {
      setSaveError(`“${design.name}” couldn't be read.`);
    }
  }
  function importAs(kind: "auto" | "plaintext" | "html" | "bundle") {
    const text = importText.trim();
    if (!text) return;
    const detected =
      kind !== "auto"
        ? kind
        : text.startsWith("{")
          ? "bundle"
          : /<\/?(div|p|span|details|summary|strong|em|img|br)\b/i.test(text)
            ? "html"
            : "plaintext";
    try {
      if (detected === "bundle") {
        const parsed = JSON.parse(text) as Partial<Snapshot> & {
          avatarDataUrl?: unknown;
        };
        if (!parsed.config || !Array.isArray(parsed.sections)) throw new Error("bad");
        if (typeof parsed.name === "string") setName(parsed.name);
        setConfig(sanitizeConfig(parsed.config));
        setSections(sanitizeSections(parsed.sections));
        setNestedUi({});
        setCard(sanitizeCard(parsed.card));
        setAvatar(avatarFromDataUrl(++avatarIdRef.current, parsed.avatarDataUrl));
        setBuiltCard(null);
        setNotice("Design bundle imported with its style variables. Save it to keep it in the list.");
      } else if (detected === "html") {
        const result = parseInlineHtml(text);
        // The imported bio's own title/subtitle/footer win (the
        // importer recovers them into result.config, empty when
        // absent) — preserving the current design's here left
        // Card A's title sitting on Card B's bio.
        setConfig((c) => ({ ...c, ...result.config }));
        setSections(sanitizeSections(result.sections));
        setNestedUi({});
        setNotice(
          `Imported ${result.sections.length} section${result.sections.length === 1 ? "" : "s"} from HTML` +
            (result.recovered.length ? `; recovered ${result.recovered.join(", ")}.` : ".") +
            " Fine-tune in Style, then copy back out.",
        );
      } else {
        const parsed = parsePlaintext(text);
        setSections(sanitizeSections(parsed));
        setNestedUi({});
        setNotice(
          `Imported ${parsed.length} section${parsed.length === 1 ? "" : "s"} from plaintext. ` +
            "Short title-like lines became headings — adjust in Content if one landed wrong.",
        );
      }
      setCurrentId(null);
      setImportText("");
      setSaveError("");
      changeTab("preview");
    } catch {
      setSaveError("That couldn't be imported. Check it's plaintext, inline HTML, or a design bundle from this editor.");
    }
  }

  // ---------- character card (PNG) ----------

  const cardDescription = useMemo(
    () => buildDescription(card.previewHook, html),
    [card.previewHook, html],
  );
  const cardPreviewText = useMemo(
    () => descriptionPlainText(cardDescription).slice(0, 150),
    [cardDescription],
  );
  const cardFingerprint = builtCard
    ? JSON.stringify({ card, description: cardDescription, avatarId: avatar?.id ?? null })
    : "";
  const builtCardStale =
    builtCard !== null && builtCard.fingerprint !== cardFingerprint;

  function setCardField<K extends keyof CardFields>(key: K, value: CardFields[K]) {
    setCard((c) => ({ ...c, [key]: value }));
  }

  async function handleAvatarFile(file: File) {
    setCardError("");
    const okType = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
    const okExt = /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!okType && !okExt) {
      setCardError("Avatar must be a PNG, JPG, or WebP image.");
      return;
    }
    setCardBusy(true);
    try {
      const converted = await fileToAvatarPng(file);
      setAvatar(
        makeAvatar(++avatarIdRef.current, converted.bytes, file.name, converted),
      );
      setNotice(
        `Avatar ready: ${converted.width}×${converted.height}px PNG, ` +
          `${Math.max(1, Math.round(converted.bytes.length / 1024)).toLocaleString()} KB.`,
      );
    } catch (e) {
      setCardError(e instanceof Error ? e.message : "That image couldn't be read.");
    } finally {
      setCardBusy(false);
    }
  }

  async function handleCardFile(file: File) {
    setCardError("");
    setCardBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extracted = extractCardFromPng(bytes);
      const { fields, description } = cardJsonToFields(extracted.parsed);
      const { html: descriptionHtml } = splitDescription(description);
      let recoveredNote = "";
      if (descriptionHtml.includes("<")) {
        const result = parseInlineHtml(descriptionHtml);
        // The imported bio's own title/subtitle/footer win (the
        // importer recovers them into result.config, empty when
        // absent) — preserving the current design's here left
        // Card A's title sitting on Card B's bio.
        setConfig((c) => ({ ...c, ...result.config }));
        setSections(sanitizeSections(result.sections));
        setNestedUi({});
        recoveredNote =
          ` Description brought into the editor (${result.sections.length} section` +
          `${result.sections.length === 1 ? "" : "s"}` +
          (result.recovered.length
            ? `; recovered ${result.recovered.join(", ")}`
            : "") +
          "). Check the preview before re-exporting — re-import recovers " +
          "content, blocks, and main style values, not every fine setting.";
        if (
          !descriptionHtml.includes("data-jce-block") &&
          !descriptionHtml.includes("data-jce-panel")
        ) {
          recoveredNote +=
            " Heads up: this card's description has HTML but no editor" +
            " recovery data (data-jce-block / data-jce-panel) — it was" +
            " hand-edited outside the editor or round-tripped through" +
            " Janitor, so blocks and panels fell back to best-effort" +
            " recovery and may come back as plain sections.";
        }
      } else if (descriptionHtml.trim()) {
        const parsed = parsePlaintext(descriptionHtml);
        setSections(sanitizeSections(parsed));
        setNestedUi({});
        // A plain-text description carries no title/subtitle/footer
        // fields, so clear the previous design's rather than leaving
        // them on this card's bio.
        setConfig((c) => ({
          ...c,
          titleText: "",
          subtitleText: "",
          captionText: "",
          footerText: "",
        }));
        recoveredNote = " Its plain-text description was brought into the editor.";
      } else {
        recoveredNote = " It had no description, so the editor content was left as-is.";
      }
      setCard(fields);
      // Re-embed into this same image on the next build.
      setAvatar(makeAvatar(++avatarIdRef.current, bytes, file.name));
      setBuiltCard(null);
      setCurrentId(null);
      if (name === "Untitled design" && fields.title.trim()) {
        setName(fields.title.trim());
      }
      const preserved: string[] = [];
      if (fields.mesExample.trim()) preserved.push("example messages");
      if (fields.systemPrompt.trim()) preserved.push("system prompt");
      if (fields.postHistoryInstructions.trim())
        preserved.push("post-history instructions");
      if (Object.keys(fields.extensions).length) preserved.push("extensions");
      setNotice(
        `Opened card “${fields.title || file.name}”: fields loaded for editing.` +
          recoveredNote +
          (preserved.length
            ? ` Untouched ${preserved.join(", ")} will be carried into the re-export.`
            : "") +
          " Undo restores the previous design and card fields (the avatar image stays).",
      );
      setOpenExportGroup("Character card (PNG)");
    } catch (e) {
      setCardError(
        e instanceof Error ? e.message : "That card PNG couldn't be opened.",
      );
    } finally {
      setCardBusy(false);
    }
  }

  function buildCard() {
    setCardError("");
    if (!avatar) {
      setCardError("Add an avatar image first — the card data embeds into it.");
      return;
    }
    if (!card.title.trim()) {
      setCardError("Give the exact character title first — it can't be edited after Janitor import.");
      return;
    }
    try {
      const cardJson = buildCardJson(card, cardDescription);
      const bytes = embedCardInPng(avatar.pngBytes, cardJson);
      const verification = verifyCardPng(bytes, cardJson);
      const safeTitle =
        card.title.trim().replace(/[\\/:*?"<>|]/g, "").trim() || "character";
      setBuiltCard({
        bytes,
        fileName: `${safeTitle} card.png`,
        verification,
        fingerprint: JSON.stringify({
          card,
          description: cardDescription,
          avatarId: avatar.id,
        }),
      });
      if (!verification.ok) {
        setCardError(
          "Verification failed — the card was not made downloadable. See the checks below.",
        );
      } else {
        setCardSaveHelpOpen(false);
        setNotice(
          `Card built and verified: ${safeTitle} card.png ` +
            `(${Math.max(1, Math.round(bytes.length / 1024)).toLocaleString()} KB). ` +
            "Save it with the button below, then import it at character creation.",
        );
      }
    } catch (e) {
      setCardError(e instanceof Error ? e.message : "The card couldn't be built.");
    }
  }

  async function saveCard() {
    if (!builtCard) {
      setCardError("Build & verify the card first — then it can be saved.");
      return;
    }
    if (builtCardStale || !builtCard.verification.ok) {
      setCardError(
        "This built card is out of date or failed verification, so it wasn't saved. Rebuild & verify, then save the fresh one.",
      );
      return;
    }
    setCardError("");
    const file = new File([builtCard.bytes as BlobPart], builtCard.fileName, {
      type: "image/png",
    });
    if (cardSave.method === "share" && canShareFile(navigator, file)) {
      // No await before this call: Safari only opens the share sheet
      // while the tap that asked for it is still "active".
      try {
        const outcome = await shareFile(navigator, file);
        if (outcome === "cancelled") {
          setNotice(
            `Save cancelled — ${builtCard.fileName} is still built and verified. Tap Save again when you're ready.`,
          );
        } else {
          setNotice(
            `Share sheet closed. If you chose Save to Files, ${builtCard.fileName} is saved there with its card data intact.`,
          );
        }
      } catch (e) {
        setCardSaveHelpOpen(true);
        setCardError(
          `The share sheet couldn't save the card${e instanceof Error && e.message ? ` (${e.message})` : ""}. ` +
            "Use the direct links below instead: open the PNG, then Share → Save to Files. " +
            "Don't save it to Photos — that can strip the card data out of the PNG.",
        );
      }
      return;
    }
    if (cardSave.appleTouch) {
      // No file sharing here, and this kind of app WebView silently
      // swallows blob downloads — a button that pretends to download
      // would do nothing. Show the tappable links instead.
      setCardSaveHelpOpen(true);
      setNotice(
        "This app can't download files directly, so use the links below: open the PNG, then Share → Save to Files. " +
          "Don't save it to Photos — that can strip the card data out of the PNG.",
      );
      return;
    }
    if (!downloadBlob(builtCard.fileName, file)) {
      setCardSaveHelpOpen(true);
      setCardError(
        "The download couldn't start in this browser. Use the direct links below instead.",
      );
      return;
    }
    setNotice(
      `Download started for ${builtCard.fileName} — check your downloads. ` +
        "If nothing arrives, use “Nothing downloaded?” below the button.",
    );
  }

  // The exact Build & verify gate, named in plain words beside the
  // button. Avatar + title are the only requirements for a valid
  // Tavern V2 PNG here — blank tags, an empty hook, and the other
  // advisory warnings below never block building, so they are kept
  // out of this list to avoid reading as blockers.
  const cardBuildBlockers: {
    message: string;
    jumpToId?: string;
    jumpLabel?: string;
  }[] = [];
  if (cardBusy)
    cardBuildBlockers.push({
      message:
        "Still working on that image — the button enables when it's ready.",
    });
  if (!avatar)
    cardBuildBlockers.push({
      message:
        "Choose an avatar image to build the card — the card data embeds into it.",
      jumpToId: "card-avatar-input",
      jumpLabel: "Go to avatar image",
    });
  if (!card.title.trim())
    cardBuildBlockers.push({
      message:
        "Add the exact character title to build the card — it can't be edited after Janitor import.",
      jumpToId: "card-title-input",
      jumpLabel: "Go to character title",
    });

  function jumpToCardField(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }

  // Card PNG import lives in the Character card group; this is the
  // signpost to it from "Bring content in", where people look first.
  function jumpToCardImport() {
    setOpenExportGroup("Character card (PNG)");
    window.setTimeout(() => {
      document
        .getElementById("card-import-input")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  // Non-empty alternate greetings, counted the way the card export
  // filters them (card.ts drops blanks). Janitor's PNG import ignores
  // alternate_greetings and keeps only the first message, so the
  // count is named beside the field and again at build time.
  const alternateGreetingCount = card.alternateGreetings.filter((g) =>
    g.trim(),
  ).length;

  const cardWarnings: string[] = [];
  if (!card.previewHook.trim())
    cardWarnings.push(
      "No preview hook: Janitor's list/search preview will start with whatever text comes first in the styled bio (often the title). A one-line hook reads better there.",
    );
  // Measure the hook as the preview reads it — link labels only — so
  // a long address behind a short label doesn't count against it.
  const hookPlainLength = previewHookPlainText(card.previewHook).length;
  if (hookPlainLength > 150)
    cardWarnings.push(
      `Preview hook is ${hookPlainLength} characters — longer than the ~150-character preview, so it will be cut off there.`,
    );
  if (/<\/?[a-z][^>]*>/i.test(card.previewHook))
    cardWarnings.push("The preview hook looks like it contains HTML. It's plain text plus [label](https://…) links, and HTML will show literally at the top of the bio.");
  if (hasUnsupportedHookLink(card.previewHook))
    cardWarnings.push("A [label](…) link in the preview hook won't become clickable — only [label](https://…) with an http or https address works. It will show as typed.");
  if (!card.personality.trim())
    cardWarnings.push("Personality is empty — that's the character's core instructions to the model.");
  if (/<\/?[a-z][^>]*>/i.test(card.personality))
    cardWarnings.push("Personality contains HTML tags. It should be plain text; Janitor may show the tags literally or mangle them.");
  if (!card.firstMessage.trim())
    cardWarnings.push("First message is empty — the opening message starts every chat.");
  const disabled = disabledMarkupIn(cardDescription);
  if (disabled.length) {
    // Locate each hit: re-render fragments (empty frame, each section,
    // each block alone) and see which fragment introduces the label, so
    // the warning can point at "Section 2, Warning card" instead of a
    // bare property list.
    const baseline = new Set(
      disabledMarkupIn(generateHtml(config, [{ heading: "", body: "" }])),
    );
    const located = disabled.map((label) => {
      if (baseline.has(label)) return `${label} (global frame/style)`;
      const places: string[] = [];
      sections.forEach((section, sectionIdx) => {
        (section.blocks ?? []).forEach((block) => {
          const fragment = generateHtml(config, [
            { heading: "", body: "", style: section.style, blocks: [block] },
          ]);
          if (disabledMarkupIn(fragment).includes(label))
            places.push(
              `Section ${sectionIdx + 1}, ${BLOCK_LABELS[block.type]}`,
            );
        });
        if (!places.length) {
          const fragment = generateHtml(config, [section]);
          if (disabledMarkupIn(fragment).includes(label))
            places.push(`Section ${sectionIdx + 1}`);
        }
      });
      return places.length
        ? `${label} (${[...new Set(places)].join("; ")})`
        : label;
    });
    cardWarnings.push(
      `The description contains Janitor-disabled markup: ${located.join(", ")}. Janitor may strip or break those parts.` +
        (disabled.includes("gap")
          ? " For spacing, use margins on the items themselves (space after each, none after the last) instead of gap."
          : ""),
    );
  }
  if (cardDescription.length > 30000)
    cardWarnings.push(
      `The description is ${cardDescription.length.toLocaleString()} characters. Very long bios can hit Janitor's description limits.`,
    );
  if (avatar && avatar.pngBytes.length > 5_000_000)
    cardWarnings.push(
      `The avatar PNG is ${(avatar.pngBytes.length / 1_000_000).toFixed(1)} MB before card data. Janitor may refuse a very large upload — a smaller image is safer.`,
    );
  if (builtCard && builtCard.bytes.length > 5_000_000)
    cardWarnings.push(
      `The built card is ${(builtCard.bytes.length / 1_000_000).toFixed(1)} MB. Janitor may refuse a very large upload.`,
    );

  const warnings: string[] = [];
  // Warn-only contrast checks for every global text field, measured
  // against the frame or section panel it renders on. They never block
  // export and never recolor the design.
  warnings.push(...globalContrastWarnings(config, sections));
  if ((config.shape === "clipped" || config.shape === "torn") && config.borderWidth > 0)
    warnings.push(
      "Clipped/torn edges cut the border off, so the border settings won't show. The shadow is kept as a drop-shadow instead.",
    );
  if (config.bannerUrl.trim() && !config.bannerUrl.trim().startsWith("https://"))
    warnings.push("The banner image URL isn't https:// — Janitor may refuse to load it.");
  warnings.push(...blockWarnings(config, sections));
  if (
    sections.every(
      (s) => !s.body.trim() && !s.heading.trim() && !(s.blocks?.length),
    )
  )
    warnings.push("All sections are empty, so the export is just an empty frame.");
  if (html.length > 30000)
    warnings.push(
      `The export is ${html.length.toLocaleString()} characters. Very long bios can hit Janitor's description limits — check before pasting.`,
    );

  const subTab: Panel = tab === "preview" ? panel : tab;

  // --- look-preset picker: search + show/sort/view over the catalog ---
  const appliedPreset = PRESETS.find((preset) => matchesPreset(config, preset));
  const presetQuery = presetSearch.trim().toLowerCase();
  const visiblePresets = PRESETS.filter((preset) => {
    if (presetShow === "favorites" && !presetFavorites.includes(preset.name))
      return false;
    if (presetShow === "recent" && !presetRecent.includes(preset.name))
      return false;
    if (
      presetShow !== "all" &&
      presetShow !== "favorites" &&
      presetShow !== "recent" &&
      preset.category !== presetShow
    )
      return false;
    if (
      presetQuery &&
      !`${preset.name} ${preset.category} ${preset.blurb}`
        .toLowerCase()
        .includes(presetQuery)
    )
      return false;
    return true;
  });
  const recentRank = (name: string) => {
    const i = presetRecent.indexOf(name);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const sortedPresets = [...visiblePresets].sort((a, b) => {
    if (presetSort === "recent" || presetShow === "recent")
      return recentRank(a.name) - recentRank(b.name) || a.name.localeCompare(b.name);
    if (presetSort === "favorites") {
      const fav =
        Number(presetFavorites.includes(b.name)) -
        Number(presetFavorites.includes(a.name));
      if (fav !== 0) return fav;
    }
    if (presetSort === "category") {
      const cat =
        PRESET_CATEGORIES.indexOf(a.category) -
        PRESET_CATEGORIES.indexOf(b.category);
      if (cat !== 0) return cat;
    }
    return a.name.localeCompare(b.name);
  });
  // Category headings only when the list is actually grouped by them;
  // a search, favorites, or recent list is one flat shelf.
  const presetShelves: { heading: string | null; presets: Preset[] }[] =
    presetSort === "category" && presetShow === "all" && !presetQuery
      ? PRESET_CATEGORIES.map((category) => ({
          heading: category,
          presets: sortedPresets.filter((preset) => preset.category === category),
        })).filter((shelf) => shelf.presets.length > 0)
      : [{ heading: null, presets: sortedPresets }];
  const presetPickerActive =
    presetQuery !== "" || presetShow !== "all";
  // Editor themes are derived from the presets, so they filter by the
  // same categories; the Default theme stays under "all".
  const themeQuery = themeSearch.trim().toLowerCase();
  const visibleThemes = editorThemes.filter((theme) => {
    const preset = PRESETS.find((candidate) => candidate.name === theme.id);
    if (themeCategory !== "all" && preset?.category !== themeCategory)
      return false;
    if (themeQuery && !theme.name.toLowerCase().includes(themeQuery))
      return false;
    return true;
  });

  const styleControls = (
    <Accordion openId={openStyleGroup} onOpenChange={setOpenStyleGroup}>
      <Group title="Presets" hint="complete looks and shared themes — tap to apply">
      <div className="flex flex-col gap-3">
        <Note>
          A preset sets the whole look at once; your words, sections, and
          saved designs don't change, and Undo brings the old look back.
          Dots are background, panel, accent, and text colors. Star a
          preset to keep it under Favorites.
          {appliedPreset
            ? ` Currently applied: ${appliedPreset.name}.`
            : " The current look doesn't match a preset exactly — it has your own tweaks on it."}
        </Note>
        <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
          <span>Search presets</span>
          <input
            aria-label="Search presets by name, category, or description"
            type="search"
            className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
            value={presetSearch}
            placeholder="Try “brass”, “polaroid”, “noir”…"
            onChange={(e) => setPresetSearch(e.target.value)}
          />
        </label>
        <div className="flex flex-col gap-2">
          <SelectField
            label="Show"
            ariaLabel="Show which presets"
            value={presetShow}
            onChange={setPresetShow}
            options={[
              { label: `All presets (${PRESETS.length})`, value: "all" },
              {
                label: `★ Favorites (${presetFavorites.length})`,
                value: "favorites",
              },
              { label: `Recent (${presetRecent.length})`, value: "recent" },
              ...PRESET_CATEGORIES.map((category) => ({
                label: `${category} (${PRESETS.filter((preset) => preset.category === category).length})`,
                value: category,
              })),
            ]}
          />
          <SelectField
            label="Sort"
            ariaLabel="Sort presets"
            value={presetSort}
            onChange={setPresetSort}
            options={[
              { label: "By category", value: "category" },
              { label: "Name A–Z", value: "name" },
              { label: "Favorites first", value: "favorites" },
              { label: "Recently used", value: "recent" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-[var(--dim)]" role="status">
            Showing {sortedPresets.length} of {PRESETS.length} presets
          </span>
          <span className="flex-1" />
          <button
            type="button"
            aria-pressed={presetView === "grid"}
            className={`rounded-md px-3 py-1.5 text-sm ${presetView === "grid" ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border-strong)] bg-[var(--surface)] font-medium text-[var(--text)]"}`}
            onClick={() => setPresetView("grid")}
          >
            Grid
          </button>
          <button
            type="button"
            aria-pressed={presetView === "list"}
            className={`rounded-md px-3 py-1.5 text-sm ${presetView === "list" ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]" : "border border-[var(--border-strong)] bg-[var(--surface)] font-medium text-[var(--text)]"}`}
            onClick={() => setPresetView("list")}
          >
            List with descriptions
          </button>
        </div>
        {sortedPresets.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-[var(--dim)]">
              {presetShow === "favorites" && !presetQuery
                ? "No favorites yet — tap the ☆ on any preset to star it, then it lives here."
                : presetShow === "recent" && !presetQuery
                  ? "Nothing recent yet — presets you apply will line up here, most recent first."
                  : "No presets match that search in this view."}
            </p>
            {presetPickerActive && (
              <button
                type="button"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
                onClick={() => {
                  setPresetSearch("");
                  setPresetShow("all");
                }}
              >
                Show all presets
              </button>
            )}
          </div>
        ) : (
          presetShelves.map((shelf) => (
            <div key={shelf.heading ?? "all"} className="flex flex-col gap-1.5">
              {shelf.heading && (
                <h4 className="mt-1 text-[13px] font-bold uppercase tracking-wide text-[var(--dim)]">
                  {shelf.heading} · {shelf.presets.length}
                </h4>
              )}
              <div
                className={
                  presetView === "grid"
                    ? "grid grid-cols-2 gap-1.5"
                    : "flex flex-col gap-1.5"
                }
              >
                {shelf.presets.map((preset) => (
                  <PresetButton
                    key={preset.name}
                    preset={preset}
                    applied={appliedPreset?.name === preset.name}
                    favorite={presetFavorites.includes(preset.name)}
                    layout={presetView}
                    onApply={() => applyPreset(preset)}
                    onToggleFavorite={() => togglePresetFavorite(preset.name)}
                  />
                ))}
              </div>
            </div>
          ))
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
            onClick={surprise}
          >
            Surprise me
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
            onClick={resetStyle}
          >
            Reset style
          </button>
        </div>
        <div className="mt-2 flex flex-col gap-3 border-t border-[var(--border)] pt-3">
          <h4 className="text-[15px] font-bold text-[var(--text)]">
            Shared themes
          </h4>
          <Note>
            Looks saved here live in this browser's theme library.
            A theme is style only — frame, background, fonts, and
            colors. It never carries a title, banner, sections, or
            any other words.
          </Note>
          {sharedThemes.data && !sharedThemes.data.canSave ? (
            <Note>
              This view can't save themes, but you can still apply the
              ones here.
            </Note>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-sm font-medium text-[var(--text)]">
                <span>Save the current look as a shared theme</span>
                <input
                  {...FIELDS.saveSharedTheme.name}
                  aria-label="Name for the shared theme"
                  type="text"
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
                  value={sharedThemeName}
                  placeholder="e.g. Brass &amp; bone"
                  onChange={(e) => setSharedThemeName(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
                disabled={sharedThemeBusy || sharedThemes.isPending}
                onClick={saveCurrentAsSharedTheme}
              >
                Save shared theme
              </button>
            </div>
          )}
          {sharedThemeError && (
            <p className="text-sm text-[var(--danger)]" role="alert">
              {sharedThemeError}
            </p>
          )}
          {sharedThemes.isPending ? (
            <p className="text-sm text-[var(--dim)]">Loading shared themes…</p>
          ) : sharedThemes.isError ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-sm text-[var(--dim)]">
                The shared themes couldn't be loaded just now.
              </p>
              <button
                type="button"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
                onClick={() => sharedThemes.refetch()}
              >
                Try again
              </button>
            </div>
          ) : sharedThemes.data.themes.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">
              No shared themes yet.
              {sharedThemes.data.canSave
                ? " Tune a look you like, name it above, and it lands here in this browser."
                : ""}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {sharedThemes.data.themes.map((theme) => {
                const style = parseSharedTheme(theme.payload);
                return (
                  <SharedThemeRow
                    key={theme.id}
                    theme={theme}
                    applied={!!style && matchesTheme(config, style)}
                    busy={sharedThemeBusy}
                    canSave={sharedThemes.data.canSave}
                    onApply={(s) => applySharedTheme(theme, s)}
                    onCopy={(id) => copySharedTheme.mutate(id)}
                    onUpdate={updateSharedThemeWithCurrent}
                    onRename={(id, name) =>
                      renameSharedTheme.mutate({ id, name })
                    }
                    onDelete={(id) => deleteSharedTheme.mutate(id)}
                  />
                );
              })}
            </div>
          )}
        </div>
        <Note>
          Style here is global. Each section can override any of its heading,
          body, emphasis, drop-cap, and panel settings in the Content tab —
          overrides inherit these values until changed, and presets leave
          section overrides in place.
        </Note>
      </div>
      </Group>

      <Group title="Frame & layout" hint="the box itself">
        <SelectField
          label="Edge shape"
          value={config.shape}
          onChange={(v) => set("shape", v)}
          options={[
            { label: "Torn / irregular", value: "torn" },
            { label: "Clipped corners", value: "clipped" },
            { label: "Rounded", value: "rounded" },
            { label: "Arch top", value: "arch" },
            { label: "Double frame", value: "double" },
            { label: "No frame", value: "none" },
          ]}
        />
        <Toggle label="Full width (no max width)" value={config.fullWidth} onChange={(v) => set("fullWidth", v)} />
        {!config.fullWidth && (
          <Slider label="Max width" value={config.maxWidth} min={320} max={900} step={10} unit="px" onChange={(v) => set("maxWidth", v)} />
        )}
        <Toggle label="Center on page" value={config.alignCenter} onChange={(v) => set("alignCenter", v)} />
        <Slider label="Side padding" value={config.paddingX} min={0} max={72} unit="px" onChange={(v) => set("paddingX", v)} />
        <Slider label="Top/bottom padding" value={config.paddingY} min={0} max={80} unit="px" onChange={(v) => set("paddingY", v)} />
        <Slider label="Space between sections" value={config.sectionGap} min={0} max={72} unit="px" onChange={(v) => set("sectionGap", v)} />
        <Slider label="Outer top/bottom margin" value={config.outerMarginY} min={0} max={64} unit="px" onChange={(v) => set("outerMarginY", v)} />
        <Slider label="Corner radius / clip size" value={config.radius} min={0} max={48} unit="px" onChange={(v) => set("radius", v)} />
        <Slider label="Border width" value={config.borderWidth} min={0} max={8} unit="px" onChange={(v) => set("borderWidth", v)} />
        <SelectField label="Border style" value={config.borderStyle} options={BORDER_STYLES} onChange={(v) => set("borderStyle", v)} />
        <ColorField label="Border color" value={config.borderColor} onChange={(v) => set("borderColor", v)} />
        <Slider label="Border opacity" value={config.borderOpacity} min={0} max={100} unit="%" onChange={(v) => set("borderOpacity", v)} />
        {config.shape === "double" && (
          <>
            <Slider label="Outer frame width" value={config.outlineWidth} min={0} max={6} unit="px" onChange={(v) => set("outlineWidth", v)} />
            <ColorField label="Outer frame color" value={config.outlineColor} onChange={(v) => set("outlineColor", v)} />
            <Slider label="Outer frame gap" value={config.outlineOffset} min={0} max={24} unit="px" onChange={(v) => set("outlineOffset", v)} />
            <Note>
              The outer ring is a solid shadow ring, not an outline —
              outline-offset is Janitor-risky, so the gap is painted in
              frame color instead of see-through.
            </Note>
          </>
        )}
        <Slider label="Shadow blur" value={config.shadowBlur} min={0} max={90} unit="px" onChange={(v) => set("shadowBlur", v)} />
        <Slider label="Shadow down" value={config.shadowY} min={-40} max={60} unit="px" onChange={(v) => set("shadowY", v)} />
        <Slider label="Shadow sideways" value={config.shadowX} min={-40} max={40} unit="px" onChange={(v) => set("shadowX", v)} />
        <ColorField label="Shadow color" value={config.shadowColor} onChange={(v) => set("shadowColor", v)} />
        <Slider label="Shadow opacity" value={config.shadowOpacity} min={0} max={100} unit="%" onChange={(v) => set("shadowOpacity", v)} />
      </Group>

      <Group title="Background & texture">
        <SelectField
          label="Background type"
          value={config.bgType}
          onChange={(v) => set("bgType", v)}
          options={[
            { label: "Layered (glow + gradient)", value: "layered" },
            { label: "Linear gradient", value: "linear" },
            { label: "Radial gradient", value: "radial" },
            { label: "Solid", value: "solid" },
          ]}
        />
        <ColorField label="Background color 1" value={config.bgColor1} onChange={(v) => set("bgColor1", v)} />
        <ColorField label="Background color 2" value={config.bgColor2} onChange={(v) => set("bgColor2", v)} />
        <ColorField label="Background color 3" value={config.bgColor3} onChange={(v) => set("bgColor3", v)} />
        <Slider label="Gradient angle" value={config.bgAngle} min={0} max={360} unit="°" onChange={(v) => set("bgAngle", v)} />
        <Slider label="Background opacity" value={config.bgOpacity} min={10} max={100} unit="%" onChange={(v) => set("bgOpacity", v)} />
        <p className="border-t border-[var(--border)] pt-3 text-sm font-semibold text-[var(--text)]">Fade toward the end</p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: "Subtle", strength: 40, start: 60 },
            { label: "Clear", strength: 65, start: 55 },
            { label: "Blood-dark", strength: 85, start: 40 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              aria-label={`End fade preset: ${preset.label}, dark red at ${preset.strength}% strength, beginning ${preset.start}% of the way down so the final ${100 - preset.start}% darkens`}
              className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
              onClick={() =>
                setConfig((c) => ({
                  ...c,
                  bgEndFadeColor: "#5b0b14",
                  bgEndFadeStrength: preset.strength,
                  bgEndFadeStart: preset.start,
                  bgEndFadePanels: true,
                }))
              }
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            aria-label="End fade off"
            className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
            onClick={() => set("bgEndFadeStrength", 0)}
          >
            Off
          </button>
        </div>
        <ColorField label="Fade color" value={config.bgEndFadeColor} onChange={(v) => set("bgEndFadeColor", v)} />
        <Slider label="Fade strength" value={config.bgEndFadeStrength} min={0} max={100} unit="%" onChange={(v) => set("bgEndFadeStrength", v)} />
        <Slider label="Fade begins" value={config.bgEndFadeStart} min={0} max={95} unit="%" onChange={(v) => set("bgEndFadeStart", v)} />
        {/* Plain-language readout for the percentage above: it is a
            position down the bio, not an amount of fade. The stored
            value and rendering are unchanged — this only explains
            what the number already meant. */}
        <div className="rounded-md bg-[var(--surface2)] px-3 py-2">
          <p className="text-sm font-medium leading-relaxed text-[var(--text)]">
            {config.bgEndFadeStrength <= 0 ? (
              <>
                The fade is off right now (strength 0). When it&rsquo;s
                on, it begins {Math.round(config.bgEndFadeStart)}% of
                the way down, so the final{" "}
                {100 - Math.round(config.bgEndFadeStart)}% darkens
                toward the end.
              </>
            ) : Math.round(config.bgEndFadeStart) <= 0 ? (
              <>
                Starts at the very top — the whole bio darkens toward
                the end.
              </>
            ) : (
              <>
                Starts {Math.round(config.bgEndFadeStart)}% of the way
                down — the final {100 - Math.round(config.bgEndFadeStart)}
                % darkens toward the end.
              </>
            )}
          </p>
          <div
            aria-hidden="true"
            className={`mt-2 ${config.bgEndFadeStrength <= 0 ? "opacity-50" : ""}`}
          >
            <div
              className="relative h-2.5 overflow-hidden rounded-full border border-[var(--border-strong)]"
              style={{
                background: `linear-gradient(90deg, transparent ${Math.round(config.bgEndFadeStart)}%, ${
                  /^#[0-9a-f]{6}$/i.test(config.bgEndFadeColor)
                    ? config.bgEndFadeColor
                    : "var(--accent)"
                } 100%), var(--surface)`,
              }}
            >
              <span
                className="absolute inset-y-0 w-0.5 bg-[var(--text)]"
                style={{
                  left: `calc(${Math.round(config.bgEndFadeStart)}% - 1px)`,
                }}
              />
            </div>
            <div className="mt-1 flex justify-between text-xs font-medium text-[var(--dim)]">
              <span>Top of bio</span>
              <span>Bottom</span>
            </div>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--dim)]">
            Lower begins higher up and covers more of the bio; higher
            leaves only the very end to fade.
          </p>
        </div>
        <Toggle label="Carry the fade through panels & blocks" value={config.bgEndFadePanels} onChange={(v) => set("bgEndFadePanels", v)} />
        <Note>
          The whole description deepens into the fade color toward
          the bottom — background, section panels, blocks, headings,
          rules, and dividers all follow the same ramp, so the last
          sections sit in the deep end instead of only the gaps
          between panels changing. The color is used at a vivid
          saturation, so a very dark pick still reads as its hue
          rather than muddying the panels. Turn the carry-through
          off to fade only the background behind the panels —
          blocks keep their set colors while the background (texture
          included) deepens around them. Strength 0 is off.
        </Note>
        <SelectField
          label="Texture"
          value={config.texture}
          onChange={(v) => set("texture", v)}
          options={[
            { label: "Mist", value: "mist" },
            { label: "Frost corners", value: "frost" },
            { label: "Vignette", value: "vignette" },
            { label: "Striations (ruled)", value: "striations" },
            { label: "Reeds (vertical)", value: "reeds" },
            { label: "Grain (crosshatch)", value: "grain" },
            { label: "Rings from top", value: "rings" },
            { label: "Grid (blueprint)", value: "grid" },
            { label: "Perforated dots", value: "dots" },
            { label: "Diagonal stripes", value: "diagonal" },
            { label: "Pinstripe (vertical)", value: "pinstripe" },
            { label: "Iron grille", value: "grille" },
            { label: "Hazard stripes", value: "hazard" },
            { label: "Sunburst rays", value: "sunburst" },
            { label: "Checkerboard", value: "checker" },
            { label: "Brickwork", value: "bricks" },
            { label: "Scanlines (CRT)", value: "scanlines" },
            { label: "Rain streaks (fine, sparse)", value: "rain" },
            { label: "Venetian blinds shadow", value: "blinds" },
            { label: "Falling snow", value: "snow" },
            { label: "Gingham check", value: "gingham" },
            { label: "Damask lattice", value: "damask" },
            { label: "Corkboard speckle", value: "cork" },
            { label: "Halftone dots", value: "halftone" },
            { label: "Wood shelf planks", value: "wood" },
            { label: "Waves (scallop rows)", value: "waves" },
            { label: "Diamonds (argyle)", value: "diamonds" },
            { label: "Star field", value: "stars" },
            { label: "Gear train (steampunk)", value: "gears" },
            { label: "None", value: "none" },
          ]}
        />
        <Slider label="Texture intensity" value={config.textureIntensity} min={0} max={100} unit="%" onChange={(v) => set("textureIntensity", v)} />
        <ColorField label="Texture color" value={config.textureColor} onChange={(v) => set("textureColor", v)} />
        <Note>Textures are layered gradients, so they survive in inline CSS with no image files. Solid backgrounds use color 1 only; the angle applies to linear and layered types.</Note>
      </Group>

      <Group title="Banner & caption" hint="image set in Content">
        <SelectField
          label="Banner fit"
          value={config.bannerFit}
          onChange={(v) => set("bannerFit", v)}
          options={[
            { label: "Show whole width — shrink height on narrow screens", value: "whole" },
            { label: "Fill the height — may crop the sides", value: "cover" },
          ]}
        />
        <SelectField
          label="Banner alignment"
          value={config.bannerAlign}
          onChange={(v) => set("bannerAlign", v)}
          options={[
            { label: "Center", value: "center" },
            { label: "Left", value: "left" },
            { label: "Right", value: "right" },
          ]}
        />
        <Note>
          “Show whole width” always shows the image's full width: in a narrow column
          (Janitor on a phone) the banner gets shorter instead of cropping its sides,
          so words baked into the image edges aren't cut off. In a wide column the
          banner stops growing at the max height, which can leave it narrower than
          the column — Banner alignment chooses where it sits in that space (Center
          unless you change it). “Fill the height” always uses the full banner
          height and crops whatever doesn't fit. The caption has its own alignment
          below.
        </Note>
        <Slider label={config.bannerFit === "cover" ? "Banner height" : "Banner max height"} value={config.bannerHeight} min={60} max={480} step={10} unit="px" onChange={(v) => set("bannerHeight", v)} />
        <Slider label="Banner opacity" value={config.bannerOpacity} min={10} max={100} unit="%" onChange={(v) => set("bannerOpacity", v)} />
        <Slider label="Banner corner radius" value={config.bannerRadius} min={0} max={48} unit="px" onChange={(v) => set("bannerRadius", v)} />
        <SelectField
          label="Banner crop focus (top to bottom)"
          value={config.bannerPosition}
          onChange={(v) => set("bannerPosition", v)}
          options={[
            { label: "Middle", value: "center" },
            { label: "Top", value: "top" },
            { label: "Bottom", value: "bottom" },
          ]}
        />
        <Toggle label="Fade banner bottom edge" value={config.bannerFade} onChange={(v) => set("bannerFade", v)} />
        <SelectField label="Banner filter" value={config.bannerFilter} options={IMAGE_FILTERS} onChange={(v) => set("bannerFilter", v)} />
        <Note>Filters are always-on: a hover-to-color restore needs :hover, which inline styles can't express.</Note>
        <p className="border-t border-[var(--border)] pt-3 text-sm font-semibold text-[var(--text)]">Caption</p>
        <TextStyleControls
          prefix="Caption"
          config={config}
          set={set}
          keys={{
            font: "captionFont", size: "captionSize", weight: "captionWeight",
            italic: "captionItalic", transform: "captionTransform",
            spacing: "captionSpacing", color: "captionColor",
            align: "captionAlign", lineHeight: "captionLineHeight",
          }}
        />
      </Group>

      <Group title="Title & subtitle" hint="text set in Content">
        <TextStyleControls
          prefix="Title"
          config={config}
          set={set}
          keys={{
            font: "titleFont", size: "titleSize", weight: "titleWeight",
            italic: "titleItalic", transform: "titleTransform",
            spacing: "titleSpacing", color: "titleColor",
            align: "titleAlign", lineHeight: "titleLineHeight",
          }}
        />
        <SelectField label="Title effect" value={config.titleEffect} options={TEXT_EFFECTS} onChange={(v) => set("titleEffect", v)} />
        <ColorField label="Title effect color" value={config.titleEffectColor} onChange={(v) => set("titleEffectColor", v)} />
        <Note>
          Engraved, embossed, underline fade, double shadow, neon glow,
          foil gradient, a still chromatic split, pixel offset, or a sticker halo — all static, because inline
          styles can't hover or animate. Neon also works as a panel
          surface and a chip shape (Section panels &amp; accents).
        </Note>
        <p className="border-t border-[var(--border)] pt-3 text-sm font-semibold text-[var(--text)]">Subtitle</p>
        <TextStyleControls
          prefix="Subtitle"
          config={config}
          set={set}
          keys={{
            font: "subtitleFont", size: "subtitleSize", weight: "subtitleWeight",
            italic: "subtitleItalic", transform: "subtitleTransform",
            spacing: "subtitleSpacing", color: "subtitleColor",
            align: "subtitleAlign", lineHeight: "subtitleLineHeight",
          }}
        />
      </Group>

      <Group title="Headings" hint="every section; override per section in Content">
        <TextStyleControls
          prefix="Heading"
          config={config}
          set={set}
          keys={{
            font: "headingFont", size: "headingSize", weight: "headingWeight",
            italic: "headingItalic", transform: "headingTransform",
            spacing: "headingSpacing", color: "headingColor",
            align: "headingAlign", lineHeight: "headingLineHeight",
          }}
        />
        <Slider label="Space above heading" value={config.headingMarginTop} min={0} max={64} unit="px" onChange={(v) => set("headingMarginTop", v)} />
        <Slider label="Space below heading" value={config.headingMarginBottom} min={0} max={64} unit="px" onChange={(v) => set("headingMarginBottom", v)} />
        <SelectField
          label="Heading rule"
          value={config.headingRule}
          onChange={(v) => set("headingRule", v)}
          options={[
            { label: "Lines either side", value: "sides" },
            { label: "Line below", value: "below" },
            { label: "Line above", value: "above" },
            { label: "Lines above & below", value: "both" },
            { label: "None", value: "none" },
          ]}
        />
        <SelectField label="Rule style" value={config.ruleStyle} options={BORDER_STYLES} onChange={(v) => set("ruleStyle", v)} />
        <Slider label="Rule thickness" value={config.ruleWidth} min={1} max={6} unit="px" onChange={(v) => set("ruleWidth", v)} />
        <ColorField label="Rule color" value={config.ruleColor} onChange={(v) => set("ruleColor", v)} />
        <Slider label="Rule opacity" value={config.ruleOpacity} min={0} max={100} unit="%" onChange={(v) => set("ruleOpacity", v)} />
        <Slider label="Rule length (above/below rules)" value={config.ruleLength} min={10} max={100} unit="%" onChange={(v) => set("ruleLength", v)} />
        <SelectField label="Ornament beside heading" value={config.ornament} options={ORNAMENTS} onChange={(v) => set("ornament", v)} />
        <ColorField label="Ornament color" value={config.ornamentColor} onChange={(v) => set("ornamentColor", v)} />
        <Slider label="Heading glow" value={config.headingShadowBlur} min={0} max={32} unit="px" onChange={(v) => set("headingShadowBlur", v)} />
        <ColorField label="Glow color" value={config.headingShadowColor} onChange={(v) => set("headingShadowColor", v)} />
        <Slider label="Glow opacity" value={config.headingShadowOpacity} min={0} max={100} unit="%" onChange={(v) => set("headingShadowOpacity", v)} />
        <SelectField label="Heading effect" value={config.headingEffect} options={TEXT_EFFECTS} onChange={(v) => set("headingEffect", v)} />
        <ColorField label="Heading effect color" value={config.headingEffectColor} onChange={(v) => set("headingEffectColor", v)} />
        <Note>An effect replaces the plain glow above. Each section can override it in Content.</Note>
      </Group>

      <Group title="Body text" hint="every section; override per section in Content">
        <TextStyleControls
          prefix="Body"
          config={config}
          set={set}
          keys={{
            font: "bodyFont", size: "bodySize", weight: "bodyWeight",
            italic: "bodyItalic", transform: "bodyTransform",
            spacing: "bodyLetterSpacing", color: "bodyColor",
            align: "bodyAlign", lineHeight: "lineHeight",
          }}
        />
        <Slider label="Paragraph spacing" value={config.paraGap} min={0} max={64} unit="px" onChange={(v) => set("paraGap", v)} />
        <Slider label="First-line indent" value={config.firstLineIndent} min={-2} max={4} step={0.25} unit="em" onChange={(v) => set("firstLineIndent", v)} />
        <Toggle label="Small-caps lead-in (first paragraph)" value={config.firstParaLeadIn} onChange={(v) => set("firstParaLeadIn", v)} />
        <SelectField label="Blockquote style (> lines)" value={config.blockquoteStyle} options={BLOCKQUOTE_STYLES} onChange={(v) => set("blockquoteStyle", v)} />
        <ColorField label="Blockquote accent color" value={config.blockquoteColor} onChange={(v) => set("blockquoteColor", v)} />
        <SelectField label="List marker style (- or 1. lines)" value={config.listStyle} options={LIST_STYLES} onChange={(v) => set("listStyle", v)} />
        <ColorField label="List marker color" value={config.listMarkerColor} onChange={(v) => set("listMarkerColor", v)} />
        <Note>
          Start lines with &gt; for a blockquote, - for bullets, or 1. for a
          numbered list — in section bodies and block text alike. The
          lead-in sets each section's opening words in small caps (skipped
          where a drop cap is on). Sections can override all of this in
          Content.
        </Note>
      </Group>

      <Group title="Emphasis & drop caps" hint="**bold** and *italic* in Content">
        <ColorField label="Bold color" value={config.strongColor} onChange={(v) => set("strongColor", v)} />
        <Slider label="Bold weight" value={config.strongWeight} {...WEIGHT_RANGE} onChange={(v) => set("strongWeight", v)} />
        <Toggle label="Italic bold" value={config.strongItalic} onChange={(v) => set("strongItalic", v)} />
        <ColorField label="Emphasis color" value={config.emColor} onChange={(v) => set("emColor", v)} />
        <Slider label="Emphasis weight" value={config.emWeight} {...WEIGHT_RANGE} onChange={(v) => set("emWeight", v)} />
        <Toggle label="Italic emphasis" value={config.emItalic} onChange={(v) => set("emItalic", v)} />
        <ColorField label="Link color" value={config.linkColor} onChange={(v) => set("linkColor", v)} />
        <Slider label="Link weight" value={config.linkWeight} {...WEIGHT_RANGE} onChange={(v) => set("linkWeight", v)} />
        <Toggle label="Italic links" value={config.linkItalic} onChange={(v) => set("linkItalic", v)} />
        <Toggle label="Underline links" value={config.linkUnderline} onChange={(v) => set("linkUnderline", v)} />
        {(() => {
          const harmony = paletteHarmony(config);
          const swatch = (label: string, color: string, ratio: number) => (
            <span className="flex items-center gap-1.5 text-[13px] text-[var(--dim)]">
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-full border border-[var(--border-strong)]"
                style={{ background: color }}
              />
              {label} {color} ({ratio.toFixed(1)}:1)
            </span>
          );
          return (
            <div className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
              <p className="text-sm font-medium text-[var(--text)]">
                Palette harmony helper
              </p>
              <p className="text-[13px] leading-relaxed text-[var(--dim)]">
                Suggested from your accents, each readable (4.5:1+) on the
                section panel {harmony.panelBg}. Nothing changes until you
                apply.
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {swatch("Bold", harmony.strongColor, harmony.ratios.strong)}
                {swatch("Emphasis", harmony.emColor, harmony.ratios.em)}
                {swatch("Link", harmony.linkColor, harmony.ratios.link)}
              </div>
              <button
                type="button"
                aria-label="Apply palette harmony colors"
                className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
                onClick={() => {
                  set("strongColor", harmony.strongColor);
                  set("emColor", harmony.emColor);
                  set("linkColor", harmony.linkColor);
                }}
              >
                Apply harmony colors
              </button>
            </div>
          );
        })()}
        <p className="border-t border-[var(--border)] pt-3 text-sm font-semibold text-[var(--text)]">Drop cap</p>
        <SelectField
          label="Drop cap"
          value={config.dropCap}
          onChange={(v) => set("dropCap", v)}
          options={[
            { label: "None", value: "none" },
            { label: "First section only", value: "first" },
            { label: "Every section", value: "each" },
          ]}
        />
        <FontField label="Drop cap font" value={config.dropCapFont} options={FONTS} onChange={(v) => set("dropCapFont", v)} />
        <Slider label="Drop cap size" value={config.dropCapSize} min={1} max={6} step={0.1} unit="em" onChange={(v) => set("dropCapSize", v)} />
        <Slider label="Drop cap weight" value={config.dropCapWeight} {...WEIGHT_RANGE} onChange={(v) => set("dropCapWeight", v)} />
        <Toggle label="Italic drop cap" value={config.dropCapItalic} onChange={(v) => set("dropCapItalic", v)} />
        <ColorField label="Drop cap color" value={config.dropCapColor} onChange={(v) => set("dropCapColor", v)} />
        <Slider label="Drop cap gap to text" value={config.dropCapGap} {...DROP_GAP_RANGE} onChange={(v) => set("dropCapGap", v)} />
        <Note>
          At 0 the text sits right against the cap; the gap never goes
          negative, so the cap can't overlap the following letters. In
          centered or right-aligned sections the cap stays anchored
          beside the first word instead of floating to the left edge.
          Each section can override the drop cap (on/off, gap, and the rest)
          in Content.
        </Note>
        <Slider label="Drop cap top offset" value={config.dropCapTop} {...DROP_TOP_RANGE} onChange={(v) => set("dropCapTop", v)} />
        <Slider label="Drop cap line height" value={config.dropCapLineHeight} {...DROP_LINE_RANGE} onChange={(v) => set("dropCapLineHeight", v)} />
      </Group>

      <Group title="Section panels & accents">
        <Toggle label="Panel behind each section" value={config.sectionPanel} onChange={(v) => set("sectionPanel", v)} />
        <ColorField label="Panel color" value={config.panelBgColor} onChange={(v) => set("panelBgColor", v)} />
        <Slider label="Panel opacity" value={config.panelBgOpacity} min={0} max={100} unit="%" onChange={(v) => set("panelBgOpacity", v)} />
        <Slider label="Panel padding" value={config.panelPadding} min={0} max={64} unit="px" onChange={(v) => set("panelPadding", v)} />
        <SelectField
          label="Panel edge shape"
          value={config.panelShape}
          onChange={(v) => set("panelShape", v)}
          options={PANEL_SHAPES}
        />
        <Slider label="Panel corner radius" value={config.panelRadius} min={0} max={48} unit="px" onChange={(v) => set("panelRadius", v)} />
        <Slider label="Panel border width" value={config.panelBorderWidth} min={0} max={8} unit="px" onChange={(v) => set("panelBorderWidth", v)} />
        <SelectField label="Panel border style" value={config.panelBorderStyle} options={BORDER_STYLES} onChange={(v) => set("panelBorderStyle", v)} />
        <ColorField label="Panel border color" value={config.panelBorderColor} onChange={(v) => set("panelBorderColor", v)} />
        <Slider label="Panel border opacity" value={config.panelBorderOpacity} min={0} max={100} unit="%" onChange={(v) => set("panelBorderOpacity", v)} />
        <SelectField
          label="Panel surface"
          value={config.panelTexture}
          onChange={(v) => set("panelTexture", v)}
          options={PANEL_SURFACES}
        />
        <ColorField label="Paper color" value={config.panelPaperColor} onChange={(v) => set("panelPaperColor", v)} />
        <Toggle label="Cycle panel colors (accent 1–4)" value={config.panelCycleColors} onChange={(v) => set("panelCycleColors", v)} />
        <Toggle label="Tape strip across panel tops" value={config.panelTape} onChange={(v) => set("panelTape", v)} />
        <ColorField label="Tape color" value={config.panelTapeColor} onChange={(v) => set("panelTapeColor", v)} />
        <SelectField label="Default chip shape" value={config.chipShape} options={CHIP_SHAPES} onChange={(v) => set("chipShape", v)} />
        <Note>
          Surfaces derive from your panel and border colors: dossier
          folder, paper, scrapbook, scanlines (dashed edge), glass, hard
          offset shadow, pinstripe with glow, rocker denim, double frame,
          haunted mist, graveyard headstone, vignette, book cover with
          gilt frame and spine, stained-glass top strip in the accent
          colors, ruled index card whose lines match the body line
          height, parchment recipe card with gingham trim in accent 1,
          red margin rule, and binder holes, grid, iron grille, hazard
          edge bands, a neon tube
          frame that glows in the border color, a retro window with
          title bar, buttons, and status bar (border color is the title
          bar), a CRT screen, a perforated ticket stub, marquee bulbs,
          frosted corners, chalkboard, and a poster sunburst. The tape
          strip is an in-flow strip pulled over the edge with negative
          margins — Janitor disables positioned elements, so it isn't
          absolutely placed. Glass blur is
          unverified on Janitor — if stripped, the translucent tint still
          reads as glass. Book cover plus color cycling gives alternating
          gilt book sections. Chip rows set to inherit use the default
          chip shape above, so Dive Bar's patch tags arrive with the
          preset. Named surfaces are opaque (panel opacity doesn't
          apply to them; glass stays translucent and a flat panel keeps
          the slider), so a low opacity can't darken a surface over the
          background behind it. Pair paper with dark text. Any of these
          can be overridden
          for one section in Content.
        </Note>
        <Slider label="Panel tilt" value={config.panelRotation} min={-2} max={2} step={0.1} unit="°" onChange={(v) => set("panelRotation", v)} />
        <SelectField
          label="Closing (sign-off)"
          value={config.closingAlign}
          onChange={(v) => set("closingAlign", v)}
          options={[
            { label: "None", value: "none" },
            { label: "Right-aligned", value: "right" },
            { label: "Centered", value: "center" },
          ]}
        />
        <Toggle label="Italic closing" value={config.closingItalic} onChange={(v) => set("closingItalic", v)} />
        <Slider label="Closing paragraphs" value={config.closingCount} min={1} max={3} step={1} onChange={(v) => set("closingCount", v)} />
        <Note>
          The closing treatment sets each section's final paragraph(s)
          apart as a letter sign-off. Add a wax seal block after a
          section's body to finish the letter.
        </Note>
        <Toggle label="Different accent per section" value={config.perSectionAccent} onChange={(v) => set("perSectionAccent", v)} />
        <ColorField label="Accent 1" value={config.accent1} onChange={(v) => set("accent1", v)} />
        <ColorField label="Accent 2" value={config.accent2} onChange={(v) => set("accent2", v)} />
        <ColorField label="Accent 3" value={config.accent3} onChange={(v) => set("accent3", v)} />
        <ColorField label="Accent 4" value={config.accent4} onChange={(v) => set("accent4", v)} />
        <Note>
          Accents cycle every four sections and tint the heading, rule,
          ornament, and panel border. A section's own color overrides (in
          Content) always win over its accent.
        </Note>
        <SelectField
          label="Divider between sections"
          value={config.divider}
          onChange={(v) => set("divider", v)}
          options={[...DIVIDER_KINDS, { label: "None (space only)", value: "none" }]}
        />
        <ColorField label="Divider color" value={config.dividerColor} onChange={(v) => set("dividerColor", v)} />
        <Slider label="Divider thickness" value={config.dividerWidth} min={1} max={8} unit="px" onChange={(v) => set("dividerWidth", v)} />
        <Slider label="Divider opacity" value={config.dividerOpacity} min={0} max={100} unit="%" onChange={(v) => set("dividerOpacity", v)} />
        <Slider label="Divider ornament size" value={config.dividerOrnamentSize} min={8} max={40} unit="px" onChange={(v) => set("dividerOrnamentSize", v)} />
      </Group>

      <Group title="Collapsible sections" hint="tap heading to open/close">
        <Toggle label="Make sections collapsible" value={config.detailsMode} onChange={(v) => set("detailsMode", v)} />
        <Toggle label="Start expanded" value={config.detailsOpen} onChange={(v) => set("detailsOpen", v)} />
        <TextField label="Hint word beside heading" value={config.summaryHint} placeholder="e.g. open" onChange={(v) => set("summaryHint", v)} />
        <Note>Uses the native details/summary elements — no JavaScript, so it works in a Janitor bio. Try it in the preview.</Note>
      </Group>

      <Group
        title="Footer"
        hint="footer line set in Content → Title, subtitle, banner & footer"
      >
        <TextStyleControls
          prefix="Footer"
          config={config}
          set={set}
          keys={{
            font: "footerFont", size: "footerSize", weight: "footerWeight",
            italic: "footerItalic", transform: "footerTransform",
            spacing: "footerSpacing", color: "footerColor",
            align: "footerAlign", lineHeight: "footerLineHeight",
          }}
        />
        <SelectField
          label="Divider above footer"
          value={config.footerDivider}
          onChange={(v) => set("footerDivider", v)}
          options={[{ label: "None", value: "none" }, ...DIVIDER_KINDS]}
        />
        <Slider label="Space above footer" value={config.footerMarginTop} min={0} max={64} unit="px" onChange={(v) => set("footerMarginTop", v)} />
        <Note>
          The divider and space show when a footer line is set in Content
          → Title, subtitle, banner &amp; footer. The divider uses the
          same color, thickness, opacity, and ornament size as the divider
          between sections (in Section panels &amp; accents), and sits
          centered in the space above the footer.
        </Note>
      </Group>

      <Group title="What inline export can't do" hint="flagged, not faked">
        <Note>
          Implemented inline: dossier, glass, scrapbook, rocker, haunted,
          graveyard headstone, vignette, gilt book-cover cycling,
          ruled-index, recipe-card, neon tube, retro window, CRT, ticket stub,
          marquee bulb, frosted, chalkboard, poster, noir blinds,
          book-page, bottle-label, and polaroid, evidence, zine, and
          séance photo panel surfaces; clipped, arch, torn, and framed
          shapes; sunburst, checker, brick, scanline, fine rain,
          venetian blinds, snow, gingham, damask, cork, halftone, wood,
          wave, diamond, star, grid, grille, hazard, and pinstripe
          patterns; engraved, neon, gold-foil,
          chromatic, pixel, and sticker text; patch and neon chips;
          taskbar, bulb, and scallop dividers; always-on image filters;
          tape; and polaroids with chin, static tilt, and evidence,
          zine, and séance variants. Every preset is composed around
          its own signature moves, not only a palette.
        </Note>
        <Note>
          The export is inline styles only — no classes, no style tag — so
          some familiar CSS simply has no inline form and is left out
          rather than faked: hover effects (lift, crooked tilt,
          color-restore, split-shadow hover), animation and keyframes
          (candle flicker, a blinking REC dot), custom scrollbars,
          text-selection colors, and pseudo-elements. Where a still
          version exists, that's what's offered: chromatic headings,
          always-on image filters, tilted polaroids that stay tilted
          (no hover-to-straighten), and the drop cap (built from a styled
          first letter, not ::first-letter).
        </Note>
        <Note>
          Janitor disables CSS variables, gap, and url() — including font
          @imports — so the export uses literal values, margin spacing
          between items, and fonts Janitor already loads (plus device
          fonts with fallbacks). Double frames are shadow rings because
          outline-offset is Janitor-risky. Glass blur
          (backdrop-filter) is unverified on Janitor and degrades to its
          translucent tint.
        </Note>
        <Note>
          Every look here is a generic technique — gradients, shadows,
          clip paths, letter spacing — reimplemented with adjustable
          colors and this editor's own names. No other creator's template,
          class names, or fixed palette is copied in, so a design you
          export is yours to post. If you bring in someone else's CSS by
          hand, that part is on you: get permission and credit them.
        </Note>
      </Group>
    </Accordion>
  );


  const sectionPresetControls = (
    <Group
      title="Section presets"
      hint="save one section's setup, apply it to others"
    >
      <Note>
        A section preset saves one section's whole setup — its style
        overrides (panel, paper, tilt, closing), its blocks with their
        settings, and its heading and body — under a name, in this
        browser's library. Presets persist across designs, so a setup you
        built for one section (the banner section, say) can dress the
        others and keep the theme consistent. Applying defaults to style
        + blocks and keeps the target section's own heading and body;
        choose full to bring the words too. Undo brings the target
        section back. Saving under an existing preset's name updates
        that preset.
      </Note>
      <SelectField
        label="Save this section"
        ariaLabel="Section to save as a preset"
        value={String(Math.min(presetSourceIdx, sections.length - 1))}
        options={sections.map((_, i) => ({
          label: sectionLabel(i),
          value: String(i),
        }))}
        onChange={(v) => setPresetSourceIdx(Number(v))}
      />
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-sm font-medium text-[var(--text)]">
          <span>Preset name</span>
          <input
            {...FIELDS.saveSectionPreset.name}
            aria-label="Section preset name"
            type="text"
            className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-[15px] text-[var(--text)]"
            value={presetName}
            placeholder="e.g. Banner setup"
            onChange={(e) => setPresetName(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
          disabled={
            presetBusy ||
            !presetName.trim() ||
            sectionPresets.data?.canSave === false
          }
          onClick={savePresetFromSection}
        >
          Save as preset
        </button>
      </div>
      {!presetName.trim() && (
        <p className="text-[13px] text-[var(--dim)]">
          Give the preset a name to save it — the “Save as preset” button
          inside a section fills one in from its heading.
        </p>
      )}
      {presetError && (
        <p role="alert" className="text-sm text-[var(--danger)]">
          {presetError}
        </p>
      )}
      {sectionPresets.data && !sectionPresets.data.canSave && (
        <p className="text-sm text-[var(--danger)]">
          This browser is blocking local storage, so there's no library
          to save presets into. Duplicate a section instead to reuse its
          setup within this design.
        </p>
      )}
      <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
        <SelectField
          label="Apply presets to"
          ariaLabel="Section to apply a preset to"
          value={String(Math.min(presetTargetIdx, sections.length - 1))}
          options={sections.map((_, i) => ({
            label: sectionLabel(i),
            value: String(i),
          }))}
          onChange={(v) => setPresetTargetIdx(Number(v))}
        />
        <SelectField
          label="What applying brings"
          ariaLabel="What applying a section preset brings"
          value={presetMode}
          options={[
            {
              label: "Style + blocks — keep target heading & body",
              value: "style-blocks",
            },
            {
              label: "Style only — keep target text & blocks",
              value: "style-only",
            },
            {
              label: "Full section — heading, body, style & blocks",
              value: "full",
            },
          ]}
          onChange={(v) => setPresetMode(v as SectionPresetMode)}
        />
        {sectionPresets.isPending && (
          <p className="text-sm text-[var(--dim)]">Loading section presets…</p>
        )}
        {sectionPresets.error && (
          <p className="text-sm text-[var(--danger)]">
            Section presets couldn't load. Your current work is still in
            the editor.
          </p>
        )}
        {sectionPresets.data?.presets.length === 0 &&
          sectionPresets.data.canSave && (
            <p className="text-sm text-[var(--dim)]">
              No section presets yet — set a section up the way you like,
              then save it above to reuse its setup on other sections.
            </p>
          )}
        {sectionPresets.data?.presets.map((preset) => (
          <SectionPresetRow
            key={`${preset.id}-${preset.updated_at}`}
            preset={preset}
            targetLabel={sectionLabel(
              Math.min(presetTargetIdx, sections.length - 1),
            )}
            modeLabel={PRESET_MODE_LABELS[presetMode]}
            busy={presetBusy}
            onApply={(section) => applyPresetToTarget(preset.name, section)}
            onAddAsNew={(section) => addPresetAsNewSection(preset.name, section)}
            onRename={(id, name) => renameSectionPreset.mutate({ id, name })}
            onDelete={(id) => deleteSectionPreset.mutate(id)}
          />
        ))}
      </div>
    </Group>
  );

  // The exact sequence items load into the bot export — preview, HTML,
  // card PNG, and plaintext all read this order. It is a real
  // organizer, not just a readout: "+" points between items insert new
  // load-ins (starter sections, a block in its own section, a saved
  // section preset, or the banner/title/subtitle/footer) exactly
  // where they belong, and every row moves — banner, title, subtitle,
  // and footer included, since they carry slots among the sections
  // (see loadSequence in editor.ts). Blocks step across their body
  // text and into neighboring sections. The same controls render in
  // In / Out (their home, beside the export) and in Content; both
  // read and write the one design state, so they can't diverge.
  const loadItems = loadSequence(config, sections.length);
  const presentMatter = matterPresent(config);
  const BLOCK_TYPE_LIST: BlockType[] = [
    "collapsible",
    "chipRow",
    "sectionHeader",
    "divider",
    "warning",
    "callout",
    "metaStrip",
    "image",
    "waxSeal",
  ];
  const insertChipClass =
    "rounded-md border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-1.5 text-sm font-medium text-[var(--text)]";
  const rowButtonClass =
    "rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40";

  function loadPointLabel(point: number): string {
    if (point === 0) return "at the top";
    if (point === loadItems.length) return "at the end";
    return `between items ${point} and ${point + 1}`;
  }

  /**
   * The saved-design picker inside a "+" panel: choose another of your
   * saved designs, tick its sections / blocks / frame pieces, and
   * bring copies in at this point — assembling one document (banner,
   * intros, middle, warnings) from pieces saved across several,
   * without leaving this editing screen or touching the source.
   */
  function savedDesignImportPanel(point: number) {
    const where = loadPointLabel(point);
    const rows = designs.data?.designs ?? [];
    const source = importSource();
    const pickedCount = source
      ? importSelection.filter((key) => key.startsWith(`${source.row.id}:`)).length
      : 0;
    const selectClass =
      "w-full rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]";
    return (
      <div className="mt-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-2">
        <p className="text-sm font-semibold text-[var(--text)]">
          From another saved design
        </p>
        <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">
          Bring pieces of a saved document into this one {where} —
          tick whole sections, single blocks, or the banner / title /
          subtitle / footer. Copies land here; the saved design itself
          stays exactly as it is.
        </p>
        {designs.isPending && (
          <p className="mt-1 text-[13px] text-[var(--dim)]">Loading your saved designs…</p>
        )}
        {designs.error && (
          <p className="mt-1 text-[13px] text-[var(--danger)]">
            Saved designs couldn't load, so there's nothing to bring in
            right now. Your current work is still in the editor.
          </p>
        )}
        {designs.data && !designs.data.canSave && (
          <p className="mt-1 text-[13px] text-[var(--danger)]">
            This browser is blocking local storage, so there's no
            library of saved designs to bring pieces from.
          </p>
        )}
        {designs.data?.canSave && rows.length === 0 && (
          <p className="mt-1 text-[13px] text-[var(--dim)]">
            No saved designs yet — save a document in Saved and its
            pieces can be brought into other designs from here.
          </p>
        )}
        {rows.length > 0 && (
          <>
            <label className="mt-2 flex flex-col gap-1 text-[13px] font-medium text-[var(--text)]">
              <span>Saved design to bring pieces from</span>
              <select
                aria-label={`Saved design to bring pieces from ${where}`}
                className={selectClass}
                value={importDesignId === null ? "" : String(importDesignId)}
                onChange={(e) => {
                  setImportDesignId(e.target.value ? Number(e.target.value) : null);
                  setImportDesignError("");
                }}
              >
                <option value="">Choose a saved design…</option>
                {rows.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                    {row.id === currentId ? " (currently open — saved version)" : ""}
                  </option>
                ))}
              </select>
            </label>
            {importDesignId !== null && !source && (
              <p className="mt-1 text-[13px] text-[var(--danger)]">
                That saved design couldn't be read, so its pieces can't
                be brought in. Loading it from Saved will show the same
                problem.
              </p>
            )}
            {source && (
              <>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-label={`Tick every section of ${source.row.name} for import`}
                    className={insertChipClass}
                    onClick={() => {
                      const keys = source.parsed.sections.map(
                        (_, idx) => `${source.row.id}:s:${idx}`,
                      );
                      setImportSelection((prev) => [
                        ...prev.filter(
                          (key) => !key.startsWith(`${source.row.id}:`),
                        ),
                        ...keys,
                      ]);
                      setImportDesignError("");
                    }}
                  >
                    Tick all sections
                  </button>
                  <button
                    type="button"
                    aria-label={`Clear import ticks for ${source.row.name}`}
                    className={insertChipClass}
                    onClick={() =>
                      setImportSelection((prev) =>
                        prev.filter(
                          (key) => !key.startsWith(`${source.row.id}:`),
                        ),
                      )
                    }
                  >
                    Clear ticks
                  </button>
                </div>
                <div className="mt-2 flex max-h-80 flex-col gap-1.5 overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--surface2)] px-2.5 py-2">
                  {MATTER_KINDS.filter(
                    (kind) => matterPresent(source.parsed.config)[kind],
                  ).map((kind) => {
                    const key = `${source.row.id}:m:${kind}`;
                    const text =
                      kind === "banner"
                        ? source.parsed.config.captionText.trim() ||
                          source.parsed.config.bannerUrl.trim()
                        : kind === "title"
                          ? source.parsed.config.titleText.trim()
                          : kind === "subtitle"
                            ? source.parsed.config.subtitleText.trim()
                            : source.parsed.config.footerText.trim();
                    return (
                      <label
                        key={kind}
                        className="flex items-start gap-2 text-sm text-[var(--text)]"
                      >
                        <input
                          type="checkbox"
                          aria-label={`Import ${MATTER_LABELS[kind].toLowerCase()} from ${source.row.name}`}
                          className="mt-1 h-4 w-4 shrink-0"
                          checked={importSelection.includes(key)}
                          onChange={() => toggleImportPiece(key)}
                        />
                        <span className="min-w-0">
                          <span className="font-semibold">{MATTER_LABELS[kind]}</span>
                          {text ? (
                            <span className="text-[var(--dim)]"> — {text.slice(0, 60)}</span>
                          ) : null}
                          {presentMatter[kind] ? (
                            <span className="block text-[12px] text-[var(--dim)]">
                              Replaces this design's {MATTER_LABELS[kind].toLowerCase()} and moves it here.
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                  {source.parsed.sections.map((section, idx) => {
                    const sectionKey = `${source.row.id}:s:${idx}`;
                    const sectionPicked = importSelection.includes(sectionKey);
                    const words = section.body.trim()
                      ? section.body.trim().split(/\s+/).length
                      : 0;
                    return (
                      <div key={idx} className="flex flex-col gap-1">
                        <label className="flex items-start gap-2 text-sm text-[var(--text)]">
                          <input
                            type="checkbox"
                            aria-label={`Import section ${idx + 1}${section.heading.trim() ? ` (${section.heading.trim()})` : ""} from ${source.row.name}`}
                            className="mt-1 h-4 w-4 shrink-0"
                            checked={sectionPicked}
                            onChange={() => toggleImportPiece(sectionKey)}
                          />
                          <span className="min-w-0">
                            <span className="font-semibold">
                              Section {idx + 1}
                              {section.heading.trim()
                                ? ` — ${section.heading.trim()}`
                                : " — (no heading)"}
                            </span>
                            <span className="block text-[12px] text-[var(--dim)]">
                              {words ? `${words} words` : "empty body"}
                              {section.blocks?.length
                                ? ` · ${section.blocks.length} block${section.blocks.length === 1 ? "" : "s"}`
                                : ""}
                              {section.style && Object.keys(section.style).length
                                ? ` · ${Object.keys(section.style).length} style overrides`
                                : ""}
                            </span>
                          </span>
                        </label>
                        {(section.blocks ?? []).map((block) => {
                          const blockKey = `${source.row.id}:b:${idx}:${block.id}`;
                          return (
                            <label
                              key={block.id}
                              className="ml-6 flex items-start gap-2 text-[13px] text-[var(--text)]"
                            >
                              <input
                                type="checkbox"
                                aria-label={`Import ${blockPieceLabel(block)} block from section ${idx + 1} of ${source.row.name}`}
                                className="mt-0.5 h-4 w-4 shrink-0"
                                checked={sectionPicked || importSelection.includes(blockKey)}
                                disabled={sectionPicked}
                                onChange={() => toggleImportPiece(blockKey)}
                              />
                              <span className="min-w-0">
                                {blockPieceLabel(block)}
                                <span className="text-[var(--dim)]">
                                  {" "}
                                  · {block.placement} body
                                  {sectionPicked ? " · included with its section" : " · on its own if ticked alone"}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  <label className="flex flex-col gap-1 text-[13px] font-medium text-[var(--text)]">
                    <span>Imported sections' look</span>
                    <select
                      aria-label="Imported sections' look"
                      className={selectClass}
                      value={importStyleMode}
                      onChange={(e) =>
                        setImportStyleMode(e.target.value as "keep" | "adopt")
                      }
                    >
                      <option value="keep">
                        Keep their source look (bake it into section overrides)
                      </option>
                      <option value="adopt">
                        Adopt this design's theme (drop their overrides)
                      </option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-medium text-[var(--text)]">
                    <span>Character-card fields from “{source.row.name}”</span>
                    <select
                      aria-label={`Character-card fields to bring from ${source.row.name}`}
                      className={selectClass}
                      value={importCardMode}
                      onChange={(e) =>
                        setImportCardMode(
                          e.target.value as "none" | "fill" | "replace",
                        )
                      }
                    >
                      <option value="none">Don't bring card fields</option>
                      <option value="fill">
                        Fill empty fields; add missing greetings &amp; tags
                      </option>
                      <option value="replace">Replace this design's card fields</option>
                    </select>
                  </label>
                </div>
                {importDesignError && (
                  <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">
                    {importDesignError}
                  </p>
                )}
                <button
                  type="button"
                  aria-label={`Bring ticked pieces from ${source.row.name} into this design ${where}`}
                  className="mt-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]"
                  onClick={() => importFromSavedDesign(point)}
                >
                  Bring in ticked pieces{pickedCount ? ` (${pickedCount})` : ""} {where}
                </button>
              </>
            )}
          </>
        )}
      </div>
    );
  }

  /** The "+" panel between top-level load items: add a new load-in here. */
  function loadInsertPanel(point: number) {
    const where = loadPointLabel(point);
    const presets = sectionPresets.data?.presets ?? [];
    return (
      <li className="rounded-lg border-2 border-dashed border-[var(--accent)] bg-[var(--surface2)] px-3 py-2">
        <p className="text-sm font-semibold text-[var(--text)]">
          Add a load-in {where}
        </p>
        {savedDesignImportPanel(point)}
        <p className="mt-2 text-[13px] font-medium text-[var(--dim)]">
          Starter sections
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {(
            [
              ["section", "New section"],
              ["banner", "Banner"],
              ["intro", "Intro"],
              ["middle", "Middle"],
              ["warnings", "Warnings"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              aria-label={`Insert ${label.toLowerCase()} section ${where} in export order`}
              className={insertChipClass}
              onClick={() => {
                const starter = starterSection(kind);
                insertSectionAtLoadPoint(point, starter.section, starter.label);
              }}
            >
              + {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] font-medium text-[var(--dim)]">
          Block in its own new section
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {BLOCK_TYPE_LIST.map((type) => (
            <button
              key={type}
              type="button"
              aria-label={`Insert ${BLOCK_LABELS[type].toLowerCase()} block in a new section ${where} in export order`}
              className={insertChipClass}
              onClick={() =>
                insertSectionAtLoadPoint(
                  point,
                  {
                    heading: "",
                    body: "",
                    blocks: [{ ...createBlock(type), placement: "before" }],
                  },
                  `${BLOCK_LABELS[type]} section`,
                )
              }
            >
              + {BLOCK_LABELS[type]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] font-medium text-[var(--dim)]">
          Saved section preset
        </p>
        {presets.length ? (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const parsed = parseSectionPreset(preset.payload);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={`Insert preset ${preset.name} ${where} in export order`}
                  className={`${insertChipClass} disabled:opacity-40`}
                  disabled={!parsed}
                  onClick={() =>
                    parsed &&
                    insertSectionAtLoadPoint(
                      point,
                      cloneSection(parsed),
                      `Preset “${preset.name}”`,
                    )
                  }
                >
                  + {preset.name}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-1 text-[13px] text-[var(--dim)]">
            No section presets saved yet — save one in Content → Section
            presets and it can be inserted here.
          </p>
        )}
        <p className="mt-2 text-[13px] font-medium text-[var(--dim)]">
          Banner, title, subtitle &amp; footer
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {MATTER_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-label={`${presentMatter[kind] ? "Move" : "Add"} ${MATTER_LABELS[kind].toLowerCase()} ${where} in export order`}
              className={insertChipClass}
              onClick={() => insertMatterAt(point, kind)}
            >
              {presentMatter[kind] ? "Move" : "+"} {MATTER_LABELS[kind]} here
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={`Close add load-in panel ${where}`}
          className="mt-2 rounded-md border border-[var(--border)] px-2.5 py-1 text-sm text-[var(--text)]"
          onClick={() => setOrganizerInsert(null)}
        >
          Close
        </button>
      </li>
    );
  }

  /** The "+" panel inside a section: add a block at this exact point. */
  function blockInsertPanel(sectionIdx: number, point: number) {
    return (
      <li className="rounded-md border-2 border-dashed border-[var(--accent)] bg-[var(--surface2)] px-2 py-1.5">
        <p className="text-[13px] font-semibold text-[var(--text)]">
          Add a block here in section {sectionIdx + 1}
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {BLOCK_TYPE_LIST.map((type) => (
            <button
              key={type}
              type="button"
              aria-label={`Insert ${BLOCK_LABELS[type].toLowerCase()} block in section ${sectionIdx + 1} at position ${point + 1}`}
              className={insertChipClass}
              onClick={() => insertBlockAt(sectionIdx, point, type)}
            >
              + {BLOCK_LABELS[type]}
            </button>
          ))}
          <button
            type="button"
            aria-label={`Close add block panel in section ${sectionIdx + 1}`}
            className="rounded-md border border-[var(--border)] px-2.5 py-1.5 text-sm text-[var(--text)]"
            onClick={() => setOrganizerInsert(null)}
          >
            Close
          </button>
        </div>
      </li>
    );
  }

  function loadInsertPoint(point: number) {
    const key = `load:${point}`;
    if (organizerInsert === key) return loadInsertPanel(point);
    return (
      <li>
        <button
          type="button"
          aria-label={`Add a load-in ${loadPointLabel(point)} in export order`}
          className="w-full rounded-md border border-dashed border-[var(--border-strong)] px-3 py-1 text-[13px] font-semibold text-[var(--dim)] hover:border-[var(--accent)] hover:text-[var(--text)]"
          onClick={() => setOrganizerInsert(key)}
        >
          + Add here
        </button>
      </li>
    );
  }

  function blockInsertPoint(sectionIdx: number, point: number) {
    const key = `block:${sectionIdx}:${point}`;
    if (organizerInsert === key) return blockInsertPanel(sectionIdx, point);
    return (
      <li>
        <button
          type="button"
          aria-label={`Add a block in section ${sectionIdx + 1} at position ${point + 1}`}
          className="w-full rounded-md border border-dashed border-[var(--border)] px-2 py-0.5 text-[12px] font-semibold text-[var(--dim)] hover:border-[var(--accent)] hover:text-[var(--text)]"
          onClick={() => setOrganizerInsert(key)}
        >
          + Add block here
        </button>
      </li>
    );
  }

  const exportOrderControls = (
    <Group
      title="Export order"
      hint="add, arrange & reorder the load-ins"
    >
      <Note>
        This is the exact order the preview, Janitor HTML, character-card
        PNG, and plaintext use — and where new pieces go in. Tap{" "}
        <strong>+ Add here</strong> between any two items to insert a
        banner, intro, middle, or warnings section, a block, a saved
        section preset, or the title/subtitle/footer at that point —
        or bring in pieces of your other saved designs: pick one,
        tick its sections, blocks, or banner/title/subtitle/footer,
        choose whether they keep their source look or adopt this
        design's theme, and they land here as copies. The saved
        design they came from is never changed.
        ↑ and ↓ (or drag a section by its handle) rearrange everything,
        banner and footer included; blocks step across their body text
        and into neighboring sections. Undo reverses any of it.
      </Note>
      <ol className="flex flex-col gap-1.5">
        {loadInsertPoint(0)}
        {loadItems.map((item, itemIdx) => {
          if (item.kind === "matter") {
            const kind = item.matter;
            const text =
              kind === "banner"
                ? config.captionText.trim()
                : kind === "title"
                  ? config.titleText.trim()
                  : kind === "subtitle"
                    ? config.subtitleText.trim()
                    : config.footerText.trim();
            return (
              <Fragment key={`matter-${kind}`}>
                <li
                  className="rounded-lg border-2 border-[var(--border-strong)] bg-[var(--surface2)] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] text-sm font-bold text-[var(--text)]">
                      {itemIdx + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[var(--text)]">
                        {MATTER_LABELS[kind]}
                        {text ? ` — ${text}` : ""}
                      </span>
                      <span className="block text-[13px] text-[var(--dim)]">
                        {kind === "banner"
                          ? "image + caption, from Content"
                          : "text from Content"}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${MATTER_LABELS[kind].toLowerCase()} up in export order`}
                      className={rowButtonClass}
                      disabled={itemIdx === 0}
                      onClick={() => moveMatter(kind, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${MATTER_LABELS[kind].toLowerCase()} down in export order`}
                      className={rowButtonClass}
                      disabled={itemIdx === loadItems.length - 1}
                      onClick={() => moveMatter(kind, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${MATTER_LABELS[kind].toLowerCase()} in Content`}
                      className={rowButtonClass}
                      onClick={jumpToMatter}
                    >
                      Edit
                    </button>
                  </div>
                </li>
                {loadInsertPoint(itemIdx + 1)}
              </Fragment>
            );
          }
          const idx = item.index;
          const section = sections[idx]!;
          const blocks = orderBlocks(section.blocks ?? []);
          const items: (
            | { kind: "block"; block: Block; orderedIdx: number }
            | { kind: "body" }
          )[] = [
            ...blocks
              .map((block, orderedIdx) => ({
                kind: "block" as const,
                block,
                orderedIdx,
              }))
              .filter((entry) => entry.block.placement === "before"),
            { kind: "body" as const },
            ...blocks
              .map((block, orderedIdx) => ({
                kind: "block" as const,
                block,
                orderedIdx,
              }))
              .filter((entry) => entry.block.placement === "after"),
          ];
          const fallbackLabel = blocks.length
            ? `${BLOCK_LABELS[blocks[0]!.type]} section`
            : "(no heading)";
          return (
            <Fragment key={`section-${idx}`}>
              <li
                onDragOver={(e) => {
                  if (dragSectionIdx === null) return;
                  e.preventDefault();
                  setDragOverSectionIdx(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragSectionIdx !== null) reorderSection(dragSectionIdx, idx);
                  setDragSectionIdx(null);
                  setDragOverSectionIdx(null);
                }}
                className={`rounded-lg border-2 bg-[var(--surface)] px-3 py-2 ${
                  dragOverSectionIdx === idx && dragSectionIdx !== null && dragSectionIdx !== idx
                    ? "border-[var(--accent)]"
                    : "border-[var(--border-strong)]"
                } ${dragSectionIdx === idx ? "opacity-60" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    title="Drag to reorder"
                    draggable
                    onDragStart={(e) => {
                      setDragSectionIdx(idx);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(idx));
                    }}
                    onDragEnd={() => {
                      setDragSectionIdx(null);
                      setDragOverSectionIdx(null);
                    }}
                    className="cursor-grab select-none px-1 text-lg leading-none text-[var(--dim)] active:cursor-grabbing"
                  >
                    ⠿
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-[var(--accent)] text-sm font-bold text-[var(--on-accent)]">
                    {itemIdx + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--text)]">
                      {section.heading.trim() || fallbackLabel}
                    </span>
                    <span className="block text-[13px] text-[var(--dim)]">
                      Section {idx + 1} ·{" "}
                      {section.body.trim()
                        ? `${section.body.trim().split(/\s+/).length} words`
                        : "empty body"}
                      {blocks.length
                        ? ` · ${blocks.length} block${blocks.length === 1 ? "" : "s"}`
                        : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Move section ${idx + 1} up in export order`}
                    className={rowButtonClass}
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move section ${idx + 1} down in export order`}
                    className={rowButtonClass}
                    disabled={idx === sections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                  >
                    ↓
                  </button>
                </div>
                <div className="ml-9 mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit section ${idx + 1} in Content`}
                    className={rowButtonClass}
                    onClick={() => jumpToSection(idx)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate section ${idx + 1} in export order`}
                    className={rowButtonClass}
                    onClick={() =>
                      insertSectionAtLoadPoint(
                        itemIdx + 1,
                        cloneSection(section),
                        `Copy of section ${idx + 1}`,
                      )
                    }
                  >
                    Duplicate
                  </button>
                </div>
                <ol className="ml-9 mt-1.5 flex flex-col gap-1">
                  {blockInsertPoint(idx, 0)}
                  {items.map((entry, pos) => (
                    <Fragment key={entry.kind === "body" ? "body" : entry.block.id}>
                      {entry.kind === "body" ? (
                        <li
                          key="body"
                          className="flex items-center gap-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface2)] px-2 py-1 text-[13px] text-[var(--dim)]"
                        >
                          <span className="font-bold text-[var(--text)]">
                            {idx + 1}.{pos + 1}
                          </span>
                          <span className="flex-1 font-semibold">Body text</span>
                        </li>
                      ) : (
                        <li
                          key={entry.block.id}
                          className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[13px] text-[var(--text)]"
                        >
                          <span className="font-bold">
                            {idx + 1}.{pos + 1}
                          </span>
                          <span className="min-w-[7rem] flex-1">
                            {BLOCK_LABELS[entry.block.type]}
                            <span className="text-[var(--dim)]">
                              {" "}
                              · {entry.block.placement === "before" ? "before" : "after"} body
                            </span>
                          </span>
                          <button
                            type="button"
                            aria-label={`Move section ${idx + 1} block ${entry.orderedIdx + 1} up in export order`}
                            className={rowButtonClass}
                            disabled={
                              !canMoveBlockInExportOrder(idx, entry.orderedIdx, -1)
                            }
                            onClick={() =>
                              moveBlockInExportOrder(idx, entry.orderedIdx, -1)
                            }
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move section ${idx + 1} block ${entry.orderedIdx + 1} down in export order`}
                            className={rowButtonClass}
                            disabled={
                              !canMoveBlockInExportOrder(idx, entry.orderedIdx, 1)
                            }
                            onClick={() =>
                              moveBlockInExportOrder(idx, entry.orderedIdx, 1)
                            }
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            aria-label={`Duplicate section ${idx + 1} block ${entry.orderedIdx + 1} in export order`}
                            className={rowButtonClass}
                            onClick={() =>
                              duplicateBlockInExportOrder(idx, entry.block.id)
                            }
                          >
                            Duplicate
                          </button>
                        </li>
                      )}
                      {blockInsertPoint(idx, pos + 1)}
                    </Fragment>
                  ))}
                </ol>
              </li>
              {loadInsertPoint(itemIdx + 1)}
            </Fragment>
          );
        })}
      </ol>
    </Group>
  );

  const contentControls = (
    <div className="flex flex-col gap-3">
      <Note>
        Blank line = new paragraph; <strong>**bold**</strong>, <em>*italic*</em>,
        and [label](https://…) links convert, everything else is escaped.
        Paste a whole draft in from In / Out. Inside each section:
        “Blocks in this section” (collapsibles, chip rows, headers,
        dividers, warning cards, callouts, metadata strips, image slots,
        wax seals) and its own
        style overrides, both inheriting Style until changed. Below
        your sections: Section presets (reuse one section's setup) and
        Export order (arrange what loads in, + Add here to insert).
      </Note>
      <Accordion openId={openContentGroup} onOpenChange={setOpenContentGroup}>
      <Group
        title="Title, subtitle, banner & footer"
        hint="the top of the description & the closing line"
      >
        <TextField label="Title (optional)" value={config.titleText} placeholder="Character or scene name" onChange={(v) => set("titleText", v)} />
        <TextField label="Subtitle (optional)" value={config.subtitleText} placeholder="A short tagline" onChange={(v) => set("subtitleText", v)} />
        <TextField
          label="Banner image URL (optional)"
          value={config.bannerUrl}
          placeholder="Paste a Janitor-hosted image link"
          onChange={(v) => set("bannerUrl", v)}
        />
        <TextField label="Banner caption (optional)" value={config.captionText} onChange={(v) => set("captionText", v)} />
        <TextField label="Footer line (optional)" value={config.footerText} placeholder="A closing line" onChange={(v) => set("footerText", v)} />
        <Note>
          The footer line closes the description, below the last section.
          Its font, color, divider, and spacing are in Style → Footer.
        </Note>
      </Group>
      <Group
        title="Section style uniformity"
        hint="global style vs per-section overrides"
      >
        <p className="text-sm leading-relaxed text-[var(--dim)]">
          {sections.some((section) => section.style && Object.keys(section.style).length)
            ? `${sections.filter((section) => section.style && Object.keys(section.style).length).length} of ${sections.length} sections carry style overrides. Applying the global style clears every override so all sections follow Style exactly — one Undo step brings them back.`
            : "No section carries style overrides, so every section already follows the global Style exactly."}
        </p>
        <button
          type="button"
          aria-label="Apply global style to all sections"
          className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-medium text-[var(--text)] disabled:opacity-40"
          disabled={
            !sections.some(
              (section) => section.style && Object.keys(section.style).length,
            )
          }
          onClick={() => {
            commitSections(
              sections.map((section) => ({ ...section, style: undefined })),
            );
            setNotice(
              "Global style applied to all sections; per-section overrides cleared. Undo restores them.",
            );
          }}
        >
          Apply global style to all sections
        </button>
      </Group>
      {sections.map((section, idx) => (
        <Group
          key={idx}
          id={`content-section-${idx}`}
          title={`Section ${idx + 1}${section.heading.trim() ? ` — ${section.heading.trim()}` : ""}`}
          hint={`${section.body.trim() ? section.body.trim().split(/\s+/).length : 0} words${section.blocks?.length ? ` · ${section.blocks.length} block${section.blocks.length === 1 ? "" : "s"}` : ""}`}
        >
          <div className="flex flex-col gap-2">
            <input
              aria-label={`Section ${idx + 1} heading`}
              type="text"
              className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-[15px] font-semibold text-[var(--text)]"
              value={section.heading}
              placeholder="Heading"
              onChange={(e) =>
                setSections((ss) => ss.map((s, i) => (i === idx ? { ...s, heading: e.target.value } : s)))
              }
            />
            <MarkdownTextArea
              ariaLabel={`Section ${idx + 1} body`}
              textareaClassName="min-h-40"
              value={section.body}
              onChange={(v) =>
                setSections((ss) => ss.map((s, i) => (i === idx ? { ...s, body: v } : s)))
              }
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--dim)]">
              <span>{section.body.trim() ? section.body.trim().split(/\s+/).length : 0} words</span>
              <span className="flex-1" />
              <button
                type="button"
                aria-label={`Move section ${idx + 1} up`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40"
                disabled={idx === 0}
                onClick={() => moveSection(idx, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move section ${idx + 1} down`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40"
                disabled={idx === sections.length - 1}
                onClick={() => moveSection(idx, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Duplicate section ${idx + 1}`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)]"
                onClick={() => duplicateSection(idx)}
              >
                Duplicate
              </button>
              <button
                type="button"
                aria-label={`Save section ${idx + 1} as a preset`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)]"
                onClick={() => saveSectionAsPreset(idx)}
              >
                Save as preset
              </button>
              <button
                type="button"
                aria-label={`Apply a section preset to section ${idx + 1}`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)]"
                onClick={() => applyPresetToSection(idx)}
              >
                Apply preset…
              </button>
              <button
                type="button"
                aria-label={`Delete section ${idx + 1}`}
                className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--danger)] disabled:opacity-40"
                disabled={sections.length <= 1}
                onClick={() => deleteSection(idx)}
              >
                Delete
              </button>
            </div>
            <Accordion
              openId={nestedUi[String(idx)]?.blocksOpen ? "Blocks in this section" : null}
              onOpenChange={(id) => updateNestedUi(idx, { blocksOpen: id !== null })}
            >
              <BlockEditor
                section={section}
                sectionIndex={idx}
                sectionCount={sections.length}
                config={config}
                onChange={(blocks) => updateSectionBlocks(idx, blocks)}
                openBlockId={nestedUi[String(idx)]?.openBlockId ?? null}
                onOpenBlockChange={(id) => updateNestedUi(idx, { openBlockId: id })}
              />
            </Accordion>
            <Accordion
              openId={nestedUi[String(idx)]?.styleOpen ? "Style overrides for this section" : null}
              onOpenChange={(id) => updateNestedUi(idx, { styleOpen: id !== null })}
            >
              <SectionStyleEditor
                section={section}
                index={idx}
                config={config}
                update={(key, value) => updateSectionStyle(idx, key, value)}
                clear={(key) => clearSectionStyle(idx, key)}
                resetAll={() => resetSectionStyle(idx)}
                openGroup={nestedUi[String(idx)]?.styleGroup ?? null}
                onOpenGroupChange={(id) => updateNestedUi(idx, { styleGroup: id })}
              />
            </Accordion>
          </div>
        </Group>
      ))}
      <Group title="Add & reset sections" hint="the section list">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--on-accent)]"
          onClick={() => {
            commitSections([...sections, { heading: "New section", body: "" }]);
            setOpenContentGroup(`content-section-${sections.length}`);
          }}
        >
          Add section
        </button>
        <button
          type="button"
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--text)]"
          onClick={() => {
            allowPristineDraftSaveRef.current = true;
            setSections(DEFAULT_SECTIONS);
            setNestedUi({});
            setOpenContentGroup(null);
            setNotice("Content reset to the sample text. Undo brings yours back.");
          }}
        >
          Reset to sample text
        </button>
      </div>
      <Note>
        Looking for the footer line? It moved up to Title, subtitle,
        banner &amp; footer at the top of Content.
      </Note>
      </Group>
      <div id="section-presets-anchor">{sectionPresetControls}</div>
      {exportOrderControls}
      </Accordion>
    </div>
  );

  const cardControls = (
    <Group
      title="Character card (PNG)"
      hint="styled bio inside a Tavern PNG, for Janitor import"
    >
      <div className="flex flex-col gap-3">
        <Note>
          Janitor's bio editor strips divs, borders, backgrounds, fonts, and
          flex layout when it saves, so a styled bio can't be pasted there.
          Instead it rides inside a character-card PNG: the description below
          is this design's styled HTML, embedded in the avatar image, and
          Janitor's character-creation import installs it intact.
        </Note>

        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
            <span>Avatar image (PNG, JPG, or WebP)</span>
            <input
              id="card-avatar-input"
              aria-label="Avatar image"
              type="file"
              accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              className="text-sm text-[var(--text)]"
              disabled={cardBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handleAvatarFile(file);
              }}
            />
          </label>
          {avatar ? (
            <div className="flex items-start gap-3">
              <img
                src={avatar.dataUrl}
                alt="Card avatar preview"
                className="h-20 w-20 shrink-0 rounded-lg border border-[var(--border-strong)] object-cover"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="break-all text-sm font-medium text-[var(--text)]">
                  {avatar.fileName}
                </p>
                <p className="text-[13px] text-[var(--dim)]">
                  {avatar.width}×{avatar.height}px PNG ·{" "}
                  {Math.max(1, Math.round(avatar.pngBytes.length / 1024)).toLocaleString()} KB
                </p>
                <button
                  type="button"
                  className="self-start rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)]"
                  onClick={() => setAvatar(null)}
                >
                  Remove avatar
                </button>
              </div>
            </div>
          ) : null}
          <Note>
            Converted to PNG for embedding, aspect preserved, longest side
            capped at {AVATAR_MAX_DIMENSION}px.{" "}
            {avatar
              ? avatarFitsSave
                ? "Save design stores the avatar with the card fields, and the design bundle carries it too."
                : `This avatar is too large to store with the saved design (the whole save must stay under ~150 KB), so it's kept for this session only — re-add it after reloading.${
                    avatarFitsBundle
                      ? " The design bundle does carry it."
                      : " It's also too large for the design bundle."
                  } Either way it's in the downloaded card.`
              : "Card fields save with the design; the avatar image itself is stored too when it fits, otherwise it's kept for the session and this panel will say so."}
          </Note>
        </div>

        <div className="flex flex-col gap-1 border-t border-[var(--border)] pt-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
            <span>Import character card PNG</span>
            <input
              id="card-import-input"
              aria-label="Import character card PNG"
              type="file"
              accept="image/png,.png"
              className="text-sm text-[var(--text)]"
              disabled={cardBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) {
                  setCardError("");
                  setPendingCardImport(file);
                }
              }}
            />
          </label>
          <Note>
            Yes — just add the PNG here. This is different from Avatar
            image above, which only sets the picture. Importing a Tavern
            card PNG made here or elsewhere restores its card fields
            (title, personality, scenario, first message, alternate
            greetings, tags, and the rest) into this form and brings its
            styled bio back into the editor, blocks recovering where
            possible; re-building embeds into the same image without
            dropping untouched fields. It replaces your current card
            fields and bio sections, so you&rsquo;ll be asked to confirm
            first — and Undo can still bring the previous design back
            (the avatar image stays).
          </Note>
          {pendingCardImport && (
            <div className="rounded-lg border border-[var(--brass)] bg-[var(--surface2)] p-3">
              <p className="text-sm text-[var(--text)]">
                Import{" "}
                <strong className="break-all">{pendingCardImport.name}</strong>?
                Its card fields and bio will replace the ones currently in
                the editor. Undo restores the previous design and card
                fields (the avatar image stays).
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
                  disabled={cardBusy}
                  onClick={() => {
                    const file = pendingCardImport;
                    setPendingCardImport(null);
                    void handleCardFile(file);
                  }}
                >
                  Import and replace
                </button>
                <button
                  type="button"
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]"
                  onClick={() => setPendingCardImport(null)}
                >
                  Cancel import
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
          <TextField
            label="Character title (exact)"
            id="card-title-input"
            value={card.title}
            placeholder="The name as it will appear on Janitor"
            onChange={(v) => setCardField("title", v)}
          />
          <Note>
            ⚠ The title cannot be edited after Janitor import. Check spelling
            and punctuation now.
          </Note>
          <CardTextArea
            label="Preview hook (optional)"
            value={card.previewHook}
            rows={2}
            placeholder="One line that sells the bot in list/search results"
            hint="Prepended before the styled bio. Janitor's list/search preview shows roughly the first 150 plain-text characters, so this line is what people see there. It also shows at the top of the bio. For a clickable link, write [label](https://…) — the preview shows just the label."
            onChange={(v) => setCardField("previewHook", v)}
          />
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--dim)]">
              List preview (~150 characters)
            </p>
            <p className="mt-1 break-words text-sm leading-relaxed text-[var(--text)]">
              {cardPreviewText || "Nothing yet — add a hook or bio text."}
              {cardPreviewText.length >= 150 ? "…" : ""}
            </p>
          </div>
          <CardTextArea
            label="Personality (plain text)"
            value={card.personality}
            rows={8}
            placeholder={"Who {{char}} is: temperament, history, speech, boundaries…"}
            hint="Plain text only, no HTML. {{char}} and {{user}} macros are kept as literal text for Janitor to fill in."
            onChange={(v) => setCardField("personality", v)}
          />
          <CardTextArea
            label="Scenario"
            value={card.scenario}
            rows={4}
            placeholder="The situation {{user}} walks into"
            onChange={(v) => setCardField("scenario", v)}
          />
          <GreetingField
            label="First message"
            value={card.firstMessage}
            rows={6}
            placeholder="The opening message that starts every chat"
            charName={card.title}
            onChange={(v) => setCardField("firstMessage", v)}
          />
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[var(--text)]">
              Alternate greetings
            </p>
            <Note>
              These are stored in the card PNG, and other apps may read
              them — but Janitor&rsquo;s import keeps only the first
              message and drops alternate greetings. Use Copy beside
              each one and paste it into Janitor yourself before the
              first save there.
              {alternateGreetingCount > 0
                ? ` You have ${alternateGreetingCount} alternate greeting${alternateGreetingCount === 1 ? "" : "s"} to paste in.`
                : ""}
            </Note>
            {card.alternateGreetings.map((greeting, i) => (
              <div key={i} className="flex flex-col gap-1">
                <GreetingField
                  label={`Alternate greeting ${i + 1}`}
                  value={greeting}
                  rows={4}
                  charName={card.title}
                  onChange={(v) =>
                    setCardField(
                      "alternateGreetings",
                      card.alternateGreetings.map((g, j) => (j === i ? v : g)),
                    )
                  }
                />
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    aria-label={`Copy alternate greeting ${i + 1}`}
                    className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs font-medium text-[var(--text)] disabled:opacity-40"
                    disabled={!greeting}
                    onClick={() =>
                      copyText(
                        greeting,
                        `Alternate greeting ${i + 1}`,
                        `greeting-${i}`,
                      )
                    }
                  >
                    {copiedField === `greeting-${i}` ? "Copied ✓" : "Copy"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Move alternate greeting ${i + 1} up`}
                    className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)] disabled:opacity-40"
                    disabled={i === 0}
                    onClick={() => {
                      const next = [...card.alternateGreetings];
                      [next[i - 1], next[i]] = [next[i]!, next[i - 1]!];
                      setCardField("alternateGreetings", next);
                    }}
                  >
                    ↑ Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move alternate greeting ${i + 1} down`}
                    className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)] disabled:opacity-40"
                    disabled={i === card.alternateGreetings.length - 1}
                    onClick={() => {
                      const next = [...card.alternateGreetings];
                      [next[i], next[i + 1]] = [next[i + 1]!, next[i]!];
                      setCardField("alternateGreetings", next);
                    }}
                  >
                    ↓ Down
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate alternate greeting ${i + 1}`}
                    className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text)]"
                    onClick={() =>
                      setCardField("alternateGreetings", [
                        ...card.alternateGreetings.slice(0, i + 1),
                        greeting,
                        ...card.alternateGreetings.slice(i + 1),
                      ])
                    }
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove alternate greeting ${i + 1}`}
                    className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--danger)]"
                    onClick={() =>
                      setCardField(
                        "alternateGreetings",
                        card.alternateGreetings.filter((_, j) => j !== i),
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
              onClick={() =>
                setCardField("alternateGreetings", [...card.alternateGreetings, ""])
              }
            >
              + Add alternate greeting
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <TextField
              label="Tags (comma-separated)"
              value={card.tags}
              placeholder="slow burn, horror, any POV"
              onChange={(v) => setCardField("tags", v)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Copy tags"
                className="rounded-md border border-[var(--border)] px-2 py-0.5 text-xs font-medium text-[var(--text)] disabled:opacity-40"
                disabled={!card.tags.trim()}
                onClick={() => copyText(card.tags, "Tags", "tags")}
              >
                {copiedField === "tags" ? "Copied ✓" : "Copy tags"}
              </button>
              <span className="text-xs text-[var(--dim)]">
                Janitor asks for tags again on import — copy these in
                before the first save there.
              </span>
            </div>
          </div>
          <TextField
            label="Creator name (optional)"
            value={card.creator}
            onChange={(v) => setCardField("creator", v)}
          />
          <CardTextArea
            label="Creator notes (optional)"
            value={card.creatorNotes}
            rows={3}
            placeholder="Notes for whoever imports the card — not shown to the model"
            onChange={(v) => setCardField("creatorNotes", v)}
          />
          <CardTextArea
            label="Example messages (optional)"
            value={card.mesExample}
            rows={3}
            placeholder={"<START>\n{{char}}: …"}
            hint="Carried through from an imported card if it had any; leave empty if unused."
            onChange={(v) => setCardField("mesExample", v)}
          />
        </div>

        <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
          <p className="text-sm text-[var(--dim)]">
            Description: this design's current styled bio
            {card.previewHook.trim() ? " with the preview hook in front" : ""} —{" "}
            {cardDescription.length.toLocaleString()} characters.{" "}
            {disabled.length === 0
              ? "No Janitor-disabled elements or properties found in it."
              : ""}
          </p>
          {cardWarnings.length > 0 && (
            <ul className="flex flex-col gap-1 rounded-lg border border-[var(--brass)] p-3 text-sm text-[var(--text)]">
              {cardWarnings.map((w) => (
                <li key={w}>⚠ {w}</li>
              ))}
            </ul>
          )}
          {cardError && (
            <p role="alert" className="text-sm font-medium text-[var(--danger)]">
              {cardError}
            </p>
          )}
          {cardBuildBlockers.length > 0 ? (
            <div
              id="card-build-blockers"
              className="rounded-lg border border-[var(--brass)] bg-[var(--surface2)] p-3"
            >
              <p className="text-sm font-semibold text-[var(--text)]">
                To build the card, still needed:
              </p>
              <ul className="mt-1 flex flex-col gap-1.5">
                {cardBuildBlockers.map((blocker) => (
                  <li
                    key={blocker.message}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text)]"
                  >
                    <span>{blocker.message}</span>
                    {blocker.jumpToId && blocker.jumpLabel ? (
                      <button
                        type="button"
                        className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]"
                        onClick={() => jumpToCardField(blocker.jumpToId!)}
                      >
                        {blocker.jumpLabel} ↑
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-[var(--dim)]">
              Ready to build: avatar and title are set, the only two
              requirements. Blank tags don&rsquo;t block building — tags
              can be filled in on Janitor at import.
            </p>
          )}
          {alternateGreetingCount > 0 && (
            <Note>
              Janitor reminder: your {alternateGreetingCount} alternate
              greeting{alternateGreetingCount === 1 ? " is" : "s are"} in
              the PNG, but Janitor drops{" "}
              {alternateGreetingCount === 1 ? "it" : "them"} on import and
              keeps only the first message — paste{" "}
              {alternateGreetingCount === 1 ? "it" : "each one"} into
              Janitor before the first save there.
            </Note>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-describedby={
                cardBuildBlockers.length > 0
                  ? "card-build-blockers"
                  : undefined
              }
              className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
              disabled={cardBuildBlockers.length > 0}
              onClick={buildCard}
            >
              {builtCard ? "Rebuild & verify card" : "Build & verify card"}
            </button>
            {builtCard && (
              <button
                type="button"
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface2)] px-4 py-2 text-sm font-semibold text-[var(--text)] disabled:opacity-40"
                disabled={builtCardStale || !builtCard.verification.ok}
                onClick={() => void saveCard()}
              >
                {cardSave.method === "share" || cardSave.appleTouch
                  ? `Save ${builtCard.fileName}…`
                  : `Download ${builtCard.fileName}`}
              </button>
            )}
          </div>
          {builtCard && !builtCardStale && builtCard.verification.ok && (
            <>
              {cardSave.method === "share" ? (
                <p className="text-sm text-[var(--dim)]">
                  On this device, Save opens the share sheet — choose{" "}
                  <strong>Save to Files</strong>. Don&rsquo;t use Save Image
                  or Photos: that can re-encode the picture and strip the
                  card data out of the PNG.
                </p>
              ) : cardSave.appleTouch ? (
                <p className="text-sm text-[var(--dim)]">
                  This app can&rsquo;t download files directly, so Save
                  shows links you can open and save to Files instead.
                </p>
              ) : null}
              <div>
                <button
                  type="button"
                  aria-expanded={cardSaveHelpOpen}
                  className="text-sm font-medium text-[var(--text)] underline underline-offset-2"
                  onClick={() => setCardSaveHelpOpen((open) => !open)}
                >
                  Nothing downloaded? Another way to save it
                </button>
                {cardSaveHelpOpen && builtCardUrl && (
                  <div className="mt-2 flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3">
                    <p className="text-sm text-[var(--text)]">
                      These links point at the exact verified PNG (
                      {builtCard.fileName}):
                    </p>
                    <a
                      href={builtCardUrl}
                      download={builtCard.fileName}
                      className="text-sm font-semibold text-[var(--text)] underline underline-offset-2"
                    >
                      Download {builtCard.fileName} (direct link)
                    </a>
                    <a
                      href={builtCardUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[var(--text)] underline underline-offset-2"
                    >
                      Open the PNG in a new tab
                    </a>
                    <p className="text-sm text-[var(--text)]">
                      From the opened PNG, use Share →{" "}
                      <strong>Save to Files</strong>. Don&rsquo;t save it to
                      Photos or use Save Image — that can re-encode the
                      picture and strip the card data out, leaving a plain
                      image Janitor can&rsquo;t import as a card.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
          {builtCard && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3">
              <p className="text-sm font-semibold text-[var(--text)]">
                {builtCardStale
                  ? "Card is out of date — something changed since it was built. Rebuild before saving."
                  : builtCard.verification.ok
                    ? `Verified by decoding ${builtCard.fileName} back out of the PNG (${Math.max(1, Math.round(builtCard.bytes.length / 1024)).toLocaleString()} KB):`
                    : "Verification failed:"}
              </p>
              <ul className="mt-1 flex flex-col gap-0.5 text-sm text-[var(--text)]">
                {builtCard.verification.checks.map((check) => (
                  <li key={check.label}>
                    {check.ok ? "✓" : "✗"} {check.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="text-sm font-semibold text-[var(--text)]">
            Importing into Janitor
          </p>
          <ol className="mt-1 flex list-decimal flex-col gap-1 pl-5 text-sm leading-relaxed text-[var(--text)]">
            <li>
              At character creation, use <strong>Choose a file</strong> and
              pick the downloaded card PNG.
            </li>
            <li>
              The bio looking broken or unstyled in the creation screen is
              expected — it renders properly once saved.
            </li>
            <li>
              Before the first save, paste in each alternate greeting
              yourself — Janitor imports only the first message from the
              PNG and drops the alternates, even though they&rsquo;re
              stored in the card — and fill in tags and the in-chat name.
            </li>
            <li>
              After that, never open and save from Janitor's bio editor —
              saving there strips the styling for good. Make changes here
              and re-import a fresh card instead.
            </li>
            <li>Test on a private bot first before publishing.</li>
          </ol>
        </div>
      </div>
    </Group>
  );

  const exportControls = (
    <Accordion openId={openExportGroup} onOpenChange={setOpenExportGroup}>
      <Group title="Bring content in" hint="plaintext, inline HTML, a design bundle, or a card PNG">
      <div className="flex flex-col gap-2">
        <Note>
          Paste from chat or anywhere: plaintext (headings detected), existing inline
          HTML (content plus main style variables recovered), or a design bundle from
          this editor. Then edit here and take it back out below.
        </Note>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface2)] px-3 py-2 text-sm font-semibold text-[var(--text)]"
            onClick={jumpToCardImport}
          >
            Import character card PNG ↓
          </button>
          <Note>
            Have a card PNG? That control, in Character card (PNG) below,
            restores its card fields and styled bio — adding the PNG as
            the avatar alone doesn&rsquo;t.
          </Note>
        </div>
        <textarea
          aria-label="Paste content to import"
          className="min-h-28 rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
          value={importText}
          placeholder={"Paste plaintext, inline HTML, or a design bundle…"}
          onChange={(e) => setImportText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
            disabled={!importText.trim()}
            onClick={() => importAs("auto")}
          >
            Import (auto-detect)
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-40"
            disabled={!importText.trim()}
            onClick={() => importAs("plaintext")}
          >
            As plaintext
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-40"
            disabled={!importText.trim()}
            onClick={() => importAs("html")}
          >
            As inline HTML
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-40"
            disabled={!importText.trim()}
            onClick={() => importAs("bundle")}
          >
            As design bundle
          </button>
        </div>
        {saveError && <p role="alert" className="text-sm text-[var(--danger)]">{saveError}</p>}
      </div>
      </Group>

      {exportOrderControls}

      {cardControls}

      <Group title="Take it back out" hint="copy for Janitor, chat, or a file">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)]"
            onClick={() => copyText(html, "Janitor HTML")}
          >
            Copy Janitor HTML
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => copyText(plaintext, "Plaintext")}
          >
            Copy plaintext
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => copyText(bundleJson, "Design bundle")}
          >
            Copy design bundle
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => copyText(prettifyHtml(html), "Readable HTML")}
          >
            Copy readable HTML
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => download(`${name.trim() || "janitor-bio"}.html`, html, "text/html")}
          >
            Download .html
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => download(`${name.trim() || "janitor-bio"}.txt`, plaintext, "text/plain")}
          >
            Download .txt
          </button>
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
            onClick={() => download(`${name.trim() || "design"}.json`, bundleJson, "application/json")}
          >
            Download bundle .json
          </button>
        </div>
        <Note>
          For a styled bio that survives Janitor, use the Character card (PNG)
          panel above — pasting HTML into Janitor's bio editor strips most of
          the styling on save. Plaintext goes back to chat
          for wording passes. The design bundle carries content, every style
          variable, and the card fields{avatarFitsBundle ? " and avatar" : ""} — paste it back here, or hand it to chat, to restore this exact look.
          Blocks also carry their field values inside the exported HTML, so bringing
          that HTML back through the import box restores them as editable blocks;
          Janitor may strip that data when saving, which doesn't change how the
          bio looks.
        </Note>
      </div>
      <p className="text-sm text-[var(--dim)]">
        {html.length.toLocaleString()} characters · {sections.length} section
        {sections.length === 1 ? "" : "s"} · inline styles only, no classes, no style
        tag, no blank lines.
      </p>
      {warnings.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-[var(--brass)] p-3 text-sm text-[var(--text)]">
          {warnings.map((w) => (
            <li key={w}>⚠ {w}</li>
          ))}
        </ul>
      )}
      <Note>
        Paste the compact version into the character description. The readable version
        is for hand-editing — Janitor can turn indented or blank lines into code blocks,
        so re-compact before pasting (or bring it back through the import box above).
      </Note>
      <textarea
        aria-label="Generated HTML"
        readOnly
        className="min-h-56 rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 font-mono text-[11px] leading-relaxed text-[var(--text)]"
        value={html}
        onFocus={(e) => e.target.select()}
      />
      </Group>
    </Accordion>
  );

  // Credits & terms: courtesy credit for the community resources this
  // editor learned from (knowledge only — no one's code, templates, or
  // class names are copied into the editor or its presets), the
  // preset-use terms, and the support (Ko-fi) link.
  const creditsSection = (
    <details className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
      <summary className="cursor-pointer text-sm font-semibold text-[var(--text)]">
        Credits &amp; terms
      </summary>
      <div className="mt-2 flex flex-col gap-2 text-sm leading-relaxed text-[var(--text)]">
        <p>
          Praesidium CSS Editor by <strong>Sana Praesidium</strong>. It grew out
          of styling a bio for Vintermyr — the Vintermyr Winter preset is where
          it all started.
        </p>
        <p>
          Referenced with permission:{" "}
          <a className="underline" href="https://puppywastaken.github.io/JAI-Bio-Builder/" target="_blank" rel="noreferrer">
            Puppy&apos;s JAI Bio Builder
          </a>{" "}
          and{" "}
          <a className="underline" href="https://rentry.co/jaielements" target="_blank" rel="noreferrer">
            Puppy&apos;s JAI Page Breakdown
          </a>{" "}
          (Puppy (Permanent)) — what Janitor strips, and the font catalog, were
          learned from these.
        </p>
        <p>
          Font catalog:{" "}
          <a className="underline" href="https://tigerdropped.github.io/tigerfonts/" target="_blank" rel="noreferrer">
            Tigerfonts
          </a>{" "}
          by Tigerdropped. Preview fonts load from Google Fonts; the fonts
          themselves belong to their designers.
        </p>
        <p>
          Bio workflow:{" "}
          <a className="underline" href="https://janitorai.com/characters/6001c1ad-9a93-444f-a996-a18fe7776e40" target="_blank" rel="noreferrer">
            333Faerieology&apos;s bio tutorial
          </a>{" "}
          (who credits @Tezavrus with teaching her) — the character-card PNG
          route for styled bios.
        </p>
        <p>
          Shape and pattern techniques were studied at{" "}
          <a className="underline" href="https://css-generators.com" target="_blank" rel="noreferrer">
            CSS Generators
          </a>{" "}
          by Temani Afif, and base-code patterns in Janitor&apos;s CSS Code
          Collection (lunaxlee and contributors Ikyokeye, Maddieismystar,
          Rosewing, Ursium, weirdykins, Iorveths, Oishiidesu, Silverado, and
          Crowbirdie). Techniques are reimplemented here; no snippet is copied.
        </p>
        <p>
          <strong>Preset terms:</strong> presets are free to use on your own
          bios and character cards. Credit Sana Praesidium / Praesidium CSS
          Editor where the design appears. Please don&apos;t resell the
          presets themselves, use them for paid commissions, or claim them
          as your own work. The editor&apos;s code is MIT-licensed (see the
          repository LICENSE).
        </p>
        <p>
          <strong>Support:</strong> if the editor&apos;s useful to you, tips
          are welcome on{" "}
          <a className="underline" href="https://ko-fi.com/sanaprae" target="_blank" rel="noreferrer">
            Ko-fi (ko-fi.com/sanaprae)
          </a>
          .
        </p>
        <p className="text-[var(--dim)]">
          Not affiliated with JanitorAI. JanitorAI can change what it accepts;
          if an export stops working there, that&apos;s theirs to change and
          this editor&apos;s to chase.
        </p>
      </div>
    </details>
  );

  const storagePercent =
    storageUsedBytes === null
      ? 0
      : Math.min(
          100,
          (storageUsedBytes / BROWSER_STORAGE_QUOTA_BYTES) * 100,
        );

  const savedControls = (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-[var(--text)]">
        <span>Design name</span>
        <input
          {...FIELDS.saveDesign.name}
          aria-label="Design name"
          type="text"
          className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-[15px] text-[var(--text)]"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-50"
          disabled={save.isPending || !name.trim()}
          onClick={() => save.mutate(false)}
        >
          {currentId ? "Save changes" : "Save design"}
        </button>
        {currentId !== null && (
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-50"
            disabled={save.isPending || !name.trim()}
            onClick={() => save.mutate(true)}
          >
            Save as new
          </button>
        )}
        <button
          type="button"
          className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)]"
          onClick={() => {
            allowPristineDraftSaveRef.current = true;
            setCurrentId(null);
            setName("Untitled design");
            setConfig(DEFAULT_CONFIG);
            setSections([{ heading: "Heading", body: "Write something worth keeping." }]);
            setCard(sanitizeCard(undefined));
            setAvatar(null);
            setBuiltCard(null);
            setNotice("Started a blank design. Undo brings the old one back.");
          }}
        >
          New blank design
        </button>
      </div>
      {!name.trim() && <p className="text-sm text-[var(--danger)]">Give the design a name to save it.</p>}
      {saveError && <p role="alert" className="text-sm text-[var(--danger)]">{saveError}</p>}
      <Note>
        Saved designs live in this browser only — no account, no server.
        Clearing browser data erases them, so keep a library backup
        (below) or a design bundle from In / Out. Character-card
        fields save with the design (the avatar image too, when it fits — the
        card panel in In / Out says which).{" "}
        {placeSync === "browser"
          ? "This browser is blocking storage, so your in-progress work and interface place can't be kept after you leave. Copy a design bundle from In / Out to keep your work."
          : placeSync === "error"
            ? "Keeping your in-progress work and interface place hit a snag — browser storage may be full. Your work is still in the editor; deleting saved designs or section presets you no longer need frees room."
            : placeSync === "unknown"
              ? "Checking where your in-progress work and interface place are kept…"
              : "Your in-progress work and where you left the interface — tab, open sections, preview, Start here — are kept in this browser automatically, so leaving and coming back restores them."}
        {placeSync === "server" && lastPlaceSavedAt !== null
          ? ` Place and draft last saved ${new Date(lastPlaceSavedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}.`
          : ""}
      </Note>
      {designs.data && !designs.data.canSave && (
        <p className="text-sm text-[var(--danger)]">
          This browser is blocking local storage, so there's no library to
          save into. Copy a design bundle from In / Out to keep your work.
        </p>
      )}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="text-sm font-semibold text-[var(--text)]">
            Browser storage on this site
          </p>
          <p className="text-sm text-[var(--dim)]">
            {storageUsedBytes === null
              ? "Couldn't measure it here"
              : `~${formatStorageBytes(storageUsedBytes)} of ~5 MB used`}
          </p>
        </div>
        <div
          role="meter"
          aria-label="Browser storage used on this site"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(storagePercent)}
          className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]"
        >
          <div
            className="h-full rounded-full"
            style={{
              width: `${storagePercent}%`,
              background:
                storagePercent >= 90
                  ? "var(--danger)"
                  : storagePercent >= 75
                    ? "var(--brass)"
                    : "var(--accent)",
            }}
          />
        </div>
        <div className="mt-1.5">
          <Note>
            Both Praesidium editors on this site share this storage:
            saved designs, section presets, themes, drafts, and avatar
            images in either one count toward it. If it nears full,
            download a library backup below, then delete saved designs
            or section presets you no longer need.
          </Note>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {designs.isPending && <p className="text-sm text-[var(--dim)]">Loading saved designs…</p>}
        {designs.error && (
          <p className="text-sm text-[var(--danger)]">
            Saved designs couldn't load. Your current work is still in the editor.
          </p>
        )}
        {designs.data?.designs.length === 0 && (
          <p className="text-sm text-[var(--dim)]">No saved designs yet — save this one to start the library.</p>
        )}
        {designs.data?.designs.map((d) => (
          <div
            key={d.id}
            className={`rounded-lg border-2 bg-[var(--surface)] p-3 ${d.id === currentId ? "border-[var(--accent)]" : "border-[var(--border-strong)]"}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[15px] font-semibold text-[var(--text)]">{d.name}</p>
              <p className="shrink-0 text-xs text-[var(--dim)]">
                {new Date(d.updated_at).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </p>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                aria-label={`Load ${d.name}`}
                className="rounded-md bg-[var(--surface2)] px-3 py-1 text-sm text-[var(--text)]"
                onClick={() => loadDesign(d)}
              >
                Load
              </button>
              <button
                type="button"
                aria-label={`Bring pieces from ${d.name} into the current design`}
                className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)]"
                onClick={() => {
                  setImportDesignId(d.id);
                  setImportDesignError("");
                  setOrganizerInsert(`load:${loadItems.length}`);
                  setOpenExportGroup("Export order");
                  changeTab("export");
                  scrollEditorToTop();
                  setNotice(
                    `Tick pieces of “${d.name}” to bring into the current design — they land at the end of export order, or close that panel and tap + Add here wherever they belong.`,
                  );
                }}
              >
                Bring pieces in…
              </button>
              <button
                type="button"
                aria-label={`Duplicate ${d.name}`}
                className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)] disabled:opacity-50"
                disabled={duplicate.isPending}
                onClick={() => duplicate.mutate(d.id)}
              >
                Duplicate
              </button>
              {confirmDeleteId === d.id ? (
                <>
                  <button
                    type="button"
                    aria-label={`Confirm delete ${d.name}`}
                    className="rounded-md bg-[var(--danger)] px-3 py-1 text-sm font-medium text-[var(--on-danger)] disabled:opacity-50"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(d.id)}
                  >
                    Really delete
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--text)]"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Keep it
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  aria-label={`Delete ${d.name}`}
                  className="rounded-md border border-[var(--border)] px-3 py-1 text-sm text-[var(--danger)]"
                  onClick={() => setConfirmDeleteId(d.id)}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
        <p className="text-sm font-semibold text-[var(--text)]">Library backup</p>
        <Note>
          Download every saved design and section preset in one JSON file.
          Restoring adds copies alongside what's already here — it never
          overwrites or deletes — so it's safe to restore into a library
          that already has work in it. A design whose avatar is too large
          for this library's save limit reports why and the rest still
          restore.
        </Note>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-50"
            disabled={backupBusy || !designs.data || !sectionPresets.data}
            onClick={downloadLibraryBackup}
          >
            Download backup (JSON)
          </button>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
            <span>Restore from backup…</span>
            <input
              aria-label="Restore library backup file"
              type="file"
              accept="application/json,.json"
              className="max-w-full text-sm text-[var(--text)]"
              disabled={backupBusy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void restoreLibraryBackup(file);
              }}
            />
          </label>
        </div>
        {backupBusy && (
          <p className="text-sm text-[var(--dim)]">Restoring backup…</p>
        )}
        {backupError && (
          <p role="alert" className="text-sm text-[var(--danger)]">
            {backupError}
          </p>
        )}
      </div>
      {creditsSection}
    </div>
  );

  // Errors that live in In / Out: import/save failures and card
  // build failures. Both count toward the tab badge — flagging only
  // one class would leave the other invisible from other tabs.
  // (Warnings there are warn-only and never block export, so they
  // don't badge.)
  const exportErrorCount = (saveError ? 1 : 0) + (cardError ? 1 : 0);
  const exportErrorLabel =
    exportErrorCount === 1
      ? "In / Out, 1 error needs attention"
      : `In / Out, ${exportErrorCount} errors need attention`;
  const exportBadge =
    exportErrorCount > 0 ? (
      <span
        aria-hidden="true"
        className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-xs font-bold text-[var(--on-danger)]"
      >
        {exportErrorCount}
      </span>
    ) : null;

  const tabs: { id: Tab; label: string }[] = [
    { id: "preview", label: "Preview" },
    { id: "style", label: "Style" },
    { id: "content", label: "Content" },
    { id: "export", label: "In / Out" },
    { id: "saved", label: "Saved" },
  ];

  if (!identityReady) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-[var(--text)]"
        style={editorTheme.vars}
        role="status"
      >
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <p className="text-sm font-medium text-[var(--dim)]">
          Opening your editor…
        </p>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-[var(--bg)] text-[var(--text)] ${
        splitActive ? "flex h-dvh flex-col overflow-hidden" : ""
      }`}
      style={editorTheme.vars}
    >
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <header className="mx-auto flex w-full max-w-[1500px] shrink-0 flex-wrap items-center gap-2 px-4 pb-2 pt-4">
        <p className="min-w-[170px] flex-1 truncate text-[15px] font-semibold [font-family:Georgia,serif]">
          {name || "Untitled design"}
          {currentId !== null ? <span className="ml-2 text-xs font-normal text-[var(--dim)]">saved</span> : null}
        </p>
        <a
          href={PROFILE_EDITOR_URL}
          target="_blank"
          rel="noreferrer"
          title="Style your JanitorAI / Chub profile page in the companion editor"
          className="rounded-md px-2 py-1.5 text-sm font-medium text-[var(--dim)] underline decoration-dotted underline-offset-4 hover:text-[var(--text)]"
        >
          Profile editor ↗
        </a>
        <button
          type="button"
          aria-label="Undo"
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)] disabled:opacity-40"
          disabled={pastRef.current.length === 0}
          onClick={undo}
        >
          ↩ Undo
        </button>
        <button
          type="button"
          aria-label="Redo"
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)] disabled:opacity-40"
          disabled={futureRef.current.length === 0}
          onClick={redo}
        >
          Redo ↪
        </button>
        <button
          type="button"
          aria-pressed={splitView}
          aria-label={
            paneWidth >= SPLIT_MIN_WIDTH
              ? "Split view: editor and preview side by side"
              : `Split view needs a window at least ${SPLIT_MIN_WIDTH}px wide`
          }
          title={
            paneWidth >= SPLIT_MIN_WIDTH
              ? "Show editor and preview side by side"
              : `Split view needs a window at least ${SPLIT_MIN_WIDTH}px wide`
          }
          disabled={paneWidth < SPLIT_MIN_WIDTH}
          className={`rounded-md px-3 py-1.5 text-sm disabled:opacity-40 ${
            splitActive
              ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
              : "border border-[var(--border-strong)] bg-[var(--surface)] font-medium text-[var(--text)]"
          }`}
          onClick={toggleSplitView}
        >
          Split
        </button>
        <button
          type="button"
          aria-expanded={showThemePicker}
          aria-controls="editor-theme-picker"
          aria-label={`Editor theme: ${editorTheme.name}. Change editor theme`}
          title="Recolor the editor itself — your design and preview stay as they are"
          className="flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
          onClick={() => setShowThemePicker((open) => !open)}
        >
          Theme
          <ColorDots dots={editorTheme.dots} />
        </button>
        <button
          type="button"
          aria-expanded={showStartHere}
          aria-controls="start-here-signpost"
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
          onClick={openStartHere}
        >
          ? Start here
        </button>
        <button
          type="button"
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)] disabled:opacity-50"
          disabled={save.isPending || !name.trim()}
          onClick={() => save.mutate(false)}
        >
          Save
        </button>
        <button
          type="button"
          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)]"
          onClick={() => copyText(html, "Janitor HTML")}
        >
          Copy HTML
        </button>
      </header>
      {notice && (
        <p role="status" className="mx-auto w-full max-w-[1500px] shrink-0 px-4 pb-1 text-sm font-medium text-[var(--dim)]">
          {notice}
        </p>
      )}
      {draftIsPristine && resumeDesign && !resumeDismissed && currentId === null && (
        <section
          aria-label="Resume your last design"
          className="mx-auto w-full max-w-[1500px] shrink-0 px-4 pb-3"
        >
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-3 shadow-sm">
            <p className="min-w-[220px] flex-1 text-sm font-medium text-[var(--text)]">
              This opened on a blank sample draft. Your most recent saved
              design is{" "}
              <span className="font-semibold">“{resumeDesign.name}”</span> —
              pick up where you left off?
            </p>
            <button
              type="button"
              className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)]"
              onClick={() => loadDesign(resumeDesign)}
            >
              Resume “{resumeDesign.name}”
            </button>
            <button
              type="button"
              className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
              onClick={() => setResumeDismissed(true)}
            >
              Start fresh
            </button>
          </div>
        </section>
      )}

      {showThemePicker && (
        <section
          id="editor-theme-picker"
          aria-labelledby="editor-theme-title"
          className="mx-auto w-full max-w-[1500px] shrink-0 px-4 pb-3"
        >
          <div className="relative rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-3 pr-12 shadow-sm">
            <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2 id="editor-theme-title" className="text-base font-bold text-[var(--text)]">
                Editor theme
              </h2>
              <p className="text-[13px] font-medium text-[var(--dim)]">
                Recolors the editor only — your design, preview, and exports
                keep their own colors. The Default theme follows system light
                and dark.
              </p>
            </div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="min-w-[220px] flex-1 text-[13px] font-medium leading-snug text-[var(--dim)]">
                {!themePreferenceSettled
                  ? "Loading your saved default theme…"
                  : defaultTheme
                    ? `Your default: ${defaultTheme.name} — it loads each time you open the editor. Choosing another theme below applies it for this visit; set it as your default to keep it.`
                    : defaultThemeId
                      ? "Your saved default theme is no longer available. Clear it, or set the current theme as your new default."
                      : "No default set — the editor remembers your last theme for you. Set the current theme as your default and it will load on future visits in this browser, until site data is cleared."}
                {themePreferenceSettled && !canSaveThemeDefault
                  ? " This browser is blocking storage, so a default theme can't be remembered here."
                  : ""}
              </p>
              <button
                type="button"
                aria-label={`Set ${editorTheme.name} as my default editor theme`}
                disabled={
                  !themePreferenceSettled ||
                  setThemeDefault.isPending ||
                  defaultThemeId === editorTheme.id
                }
                onClick={() => setThemeDefault.mutate(editorTheme.id)}
                className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-[var(--on-accent)] disabled:opacity-40"
              >
                {defaultThemeId === editorTheme.id
                  ? "This is my default"
                  : "Set as my default"}
              </button>
              {defaultThemeId !== null && (
                <button
                  type="button"
                  aria-label="Clear my default editor theme"
                  disabled={setThemeDefault.isPending}
                  onClick={() => setThemeDefault.mutate(null)}
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)] disabled:opacity-40"
                >
                  Clear my default
                </button>
              )}
            </div>
            {themeDefaultError && (
              <p role="alert" className="mb-2 text-[13px] font-medium text-[var(--danger)]">
                {themeDefaultError}
              </p>
            )}
            <button
              type="button"
              aria-label="Close editor theme picker"
              title="Close editor theme picker"
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface2)] text-lg leading-none text-[var(--text)]"
              onClick={() => setShowThemePicker(false)}
            >
              ×
            </button>
            <div className="mb-2 flex flex-wrap items-end gap-2">
              <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-sm font-medium text-[var(--text)]">
                <span>Search editor themes</span>
                <input
                  aria-label="Search editor themes by name"
                  type="search"
                  className="rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]"
                  value={themeSearch}
                  placeholder="Theme name…"
                  onChange={(e) => setThemeSearch(e.target.value)}
                />
              </label>
              <SelectField
                label="Category"
                ariaLabel="Show editor themes in category"
                value={themeCategory}
                onChange={setThemeCategory}
                options={[
                  { label: `All categories (${editorThemes.length})`, value: "all" },
                  ...PRESET_CATEGORIES.map((category) => ({
                    label: category,
                    value: category,
                  })),
                ]}
              />
              <span className="text-[13px] font-medium text-[var(--dim)]" role="status">
                Showing {visibleThemes.length} of {editorThemes.length}
              </span>
            </div>
            {visibleThemes.length === 0 && (
              <p className="mb-2 text-sm text-[var(--dim)]">
                No editor themes match that search in this category.
              </p>
            )}
            <div className="editor-scroll grid max-h-[45dvh] grid-cols-2 gap-2 overflow-y-auto pr-1 min-[560px]:grid-cols-3 xl:grid-cols-5">
              {visibleThemes.map((theme) => (
                <ThemeButton
                  key={theme.id}
                  theme={theme}
                  current={theme.id === editorTheme.id}
                  isDefault={theme.id === defaultThemeId}
                  onChoose={() => chooseTheme(theme.id)}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {showStartHere && (
        <section
          id="start-here-signpost"
          aria-labelledby="start-here-title"
          className="mx-auto w-full max-w-[1500px] shrink-0 px-4 pb-3"
        >
          <div className="relative rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-3 pr-12 shadow-sm">
            <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h2 id="start-here-title" className="text-base font-bold text-[var(--text)]">
                Start here
              </h2>
              <p className="text-[13px] font-medium text-[var(--dim)]">
                Four places do almost everything. Tap one to jump there.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss Start here"
              title="Dismiss Start here"
              className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface2)] text-lg leading-none text-[var(--text)]"
              onClick={dismissStartHere}
            >
              ×
            </button>
            <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 xl:grid-cols-4">
              <button
                type="button"
                className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-left hover:bg-[var(--header-hover)]"
                onClick={() => jumpFromStartHere("content")}
              >
                <span className="block text-sm font-bold text-[var(--text)]">1. Content</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
                  Write your sections. Blocks—collapsible, chip row, section
                  header, divider, warning card, callout, metadata strip, image slot,
                  and wax seal—live inside each section under “Blocks in this section.” Body text is
                  markdown-lite: {"**bold**"}, {"*italic*"}, and links.
                  “Section presets” and “Export order” sit below your
                  sections here; Export order's home is In / Out.
                </span>
              </button>
              <button
                type="button"
                className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-left hover:bg-[var(--header-hover)]"
                onClick={() => jumpFromStartHere("style")}
              >
                <span className="block text-sm font-bold text-[var(--text)]">2. Style</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
                  Choose presets — search them, filter by category, star
                  favorites — plus fonts and colors for the whole bio.
                  “Shared themes” sits at the bottom of Presets:
                  style-only looks saved in this browser that you can
                  apply to any design.
                  Groups run outside-in: frame, background, banner, then
                  title down to footer.
                </span>
              </button>
              <button
                type="button"
                className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-left hover:bg-[var(--header-hover)]"
                onClick={() => jumpFromStartHere("export")}
              >
                <span className="block text-sm font-bold text-[var(--text)]">3. In / Out</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
                  “Export order” is the organizer: tap + Add here between
                  items to insert a banner, intro, middle, or warnings
                  load-in, a block, or a saved preset — or bring in
                  ticked sections and blocks from your other saved
                  designs, so pieces saved across documents assemble
                  into one here — and rearrange the
                  whole sequence — banner, title, subtitle, and footer
                  included — before you copy HTML or build a character
                  card PNG. In “Character card (PNG)”, below Export
                  order, enter
                  the avatar, title, hook, personality, scenario,
                  greetings, and tags manually; the description comes
                  from your styled sections.
                </span>
              </button>
              <button
                type="button"
                className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-left hover:bg-[var(--header-hover)]"
                onClick={() => jumpFromStartHere("saved")}
              >
                <span className="block text-sm font-bold text-[var(--text)]">4. Saved</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[var(--dim)]">
                  Saved in this browser only — download a library backup
                  here, or copy a design bundle in In / Out, to back up.
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      <main
        className={`mx-auto grid w-full max-w-[1500px] gap-5 px-4 ${
          splitActive ? "min-h-0 flex-1 pb-5" : "pb-28"
        }`}
        style={
          splitActive
            ? {
                gridTemplateColumns: `${paneWidth >= 1024 ? 460 : 340}px minmax(0, 1fr)`,
              }
            : undefined
        }
      >
        <section
          ref={editorPaneRef}
          aria-label="Editor controls"
          onScroll={(e) => {
            if (restoringScrollRef.current) return;
            scrollRef.current.editor = e.currentTarget.scrollTop;
            schedulePersistUi();
          }}
          className={`editor-scroll min-w-0 ${
            splitActive
              ? "block min-h-0 overflow-y-auto pb-2 pr-2"
              : tab === "preview"
                ? "hidden"
                : ""
          }`}
        >
          <nav
            aria-label="Editor panels"
            className={`mb-3 gap-1 ${splitActive ? "sticky top-0 z-10 flex bg-[var(--bg)] py-2" : "hidden"}`}
          >
            {tabs.slice(1).map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={subTab === t.id}
                aria-label={
                  t.id === "export" && exportErrorCount > 0
                    ? exportErrorLabel
                    : undefined
                }
                className={`rounded-md px-3 py-1.5 text-sm ${
                  subTab === t.id
                    ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                    : "border border-[var(--border-strong)] bg-[var(--surface)] font-medium text-[var(--text)]"
                }`}
                onClick={() => changeTab(t.id)}
              >
                {t.label}
                {t.id === "export" ? exportBadge : null}
              </button>
            ))}
          </nav>
          {subTab === "style" && styleControls}
          {subTab === "content" && contentControls}
          {subTab === "export" && exportControls}
          {subTab === "saved" && savedControls}
        </section>

        <section
          aria-label="Live preview"
          className={`min-w-0 ${
            splitActive
              ? "flex min-h-0 flex-col"
              : tab !== "preview"
                ? "hidden"
                : ""
          }`}
        >
          <div className={splitActive ? "flex min-h-0 flex-1 flex-col" : ""}>
            <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
              {(
                [
                  ["fit", "Fit"],
                  ["phone", "Phone"],
                  ["desktop", "Desktop"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={previewWidth === value}
                  className={`rounded-md px-3 py-1.5 text-sm ${
                    previewWidth === value
                      ? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]"
                      : "border border-[var(--border-strong)] bg-[var(--surface)] font-medium text-[var(--text)]"
                  }`}
                  onClick={() => setPreviewWidth(value)}
                >
                  {label}
                </button>
              ))}
              <span className="flex-1" />
              <button
                type="button"
                aria-pressed={pageDark}
                className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]"
                onClick={() => setPageDark((d) => !d)}
              >
                Preview background: {pageDark ? "Dark" : "Light"}
              </button>
            </div>
            <div
              ref={previewPaneRef}
              onScroll={(e) => {
                if (restoringScrollRef.current) return;
                scrollRef.current.previewTop = e.currentTarget.scrollTop;
                scrollRef.current.previewLeft = e.currentTarget.scrollLeft;
                schedulePersistUi();
              }}
              className={`editor-scroll overflow-x-auto rounded-xl border-2 border-[var(--border-strong)] px-3 py-5 sm:px-6 ${
                splitActive ? "min-h-0 flex-1 overflow-auto" : ""
              }`}
              style={{ background: pageDark ? "#101114" : "#f2f2f4" }}
            >
              <div
                className="mx-auto"
                style={{
                  width:
                    previewWidth === "phone"
                      ? 390
                      : previewWidth === "desktop"
                        ? 760
                        : "100%",
                  maxWidth: "100%",
                }}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </div>
            <p className="mt-2 shrink-0 text-[13px] font-medium text-[var(--dim)]">
              This is the exact HTML that gets copied — every control change re-renders it.
              {config.detailsMode ? " Headings are tappable in this mode." : ""}
            </p>
          </div>
        </section>
      </main>

      {!splitActive && (
      <nav
        aria-label="Editor"
        className="pb-safe fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border-strong)] bg-[var(--input-bg)]"
      >
        <div className="grid grid-cols-5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              aria-label={
                t.id === "export" && exportErrorCount > 0
                  ? exportErrorLabel
                  : undefined
              }
              className={`border-t-4 py-3 text-sm ${
                tab === t.id
                  ? "border-[var(--accent)] bg-[var(--header-open-bg)] font-bold text-[var(--text)]"
                  : "border-transparent font-medium text-[var(--dim)]"
              }`}
              onClick={() => changeTab(t.id)}
            >
              {t.label}
              {t.id === "export" ? exportBadge : null}
            </button>
          ))}
        </div>
      </nav>
      )}
    </div>
  );
}
