// Tavern character-card (PNG) support.
//
// Janitor's bio editor strips most inline HTML on save, so a styled bio
// travels inside a character-card PNG instead: the card JSON is base64
// encoded into a PNG tEXt chunk with keyword "chara" (Tavern V2), and
// Janitor's character-creation import reads it intact. This module is the
// pure byte/JSON layer — building the card object, embedding it into PNG
// bytes, extracting it back, and verifying a produced file by decoding it
// again. Image conversion and UI live in App.tsx.
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export interface CardFields {
  /** Exact character title/name. Janitor cannot edit this after import. */
  title: string;
  /**
   * Line prepended to the description for list previews. Plain text,
   * plus optional Markdown links — [label](https://…) — which export
   * as clickable anchors while previews show just the label.
   */
  previewHook: string;
  personality: string;
  scenario: string;
  firstMessage: string;
  alternateGreetings: string[];
  /** Comma-separated as typed; parsed to an array on export. */
  tags: string;
  creator: string;
  creatorNotes: string;
  /** Preserved from an imported card; editable, optional. */
  mesExample: string;
  /** Preserved untouched from an imported card (no UI). */
  systemPrompt: string;
  postHistoryInstructions: string;
  characterVersion: string;
  extensions: Record<string, unknown>;
}

export const DEFAULT_CARD: CardFields = {
  title: "",
  previewHook: "",
  personality: "",
  scenario: "",
  firstMessage: "",
  alternateGreetings: [],
  tags: "",
  creator: "",
  creatorNotes: "",
  mesExample: "",
  systemPrompt: "",
  postHistoryInstructions: "",
  characterVersion: "",
  extensions: {},
};

const CAPS = {
  title: 300,
  previewHook: 500,
  personality: 60_000,
  scenario: 20_000,
  firstMessage: 20_000,
  greeting: 20_000,
  greetings: 20,
  tags: 2_000,
  creator: 200,
  creatorNotes: 10_000,
  mesExample: 30_000,
  systemPrompt: 20_000,
  postHistoryInstructions: 20_000,
  characterVersion: 100,
} as const;

function str(value: unknown, cap: number): string {
  return typeof value === "string" ? value.slice(0, cap) : "";
}

/** Coerce untrusted input (saved design, bundle, imported card) to fields. */
export function sanitizeCard(input: unknown): CardFields {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ...DEFAULT_CARD, alternateGreetings: [], extensions: {} };
  }
  const raw = input as Record<string, unknown>;
  const greetings = Array.isArray(raw.alternateGreetings)
    ? raw.alternateGreetings
        .filter((g): g is string => typeof g === "string")
        .slice(0, CAPS.greetings)
        .map((g) => g.slice(0, CAPS.greeting))
    : [];
  let extensions: Record<string, unknown> = {};
  if (
    raw.extensions &&
    typeof raw.extensions === "object" &&
    !Array.isArray(raw.extensions)
  ) {
    try {
      if (JSON.stringify(raw.extensions).length <= 50_000) {
        extensions = raw.extensions as Record<string, unknown>;
      }
    } catch {
      extensions = {};
    }
  }
  return {
    title: str(raw.title, CAPS.title),
    previewHook: str(raw.previewHook, CAPS.previewHook),
    personality: str(raw.personality, CAPS.personality),
    scenario: str(raw.scenario, CAPS.scenario),
    firstMessage: str(raw.firstMessage, CAPS.firstMessage),
    alternateGreetings: greetings,
    tags: str(raw.tags, CAPS.tags),
    creator: str(raw.creator, CAPS.creator),
    creatorNotes: str(raw.creatorNotes, CAPS.creatorNotes),
    mesExample: str(raw.mesExample, CAPS.mesExample),
    systemPrompt: str(raw.systemPrompt, CAPS.systemPrompt),
    postHistoryInstructions: str(
      raw.postHistoryInstructions,
      CAPS.postHistoryInstructions,
    ),
    characterVersion: str(raw.characterVersion, CAPS.characterVersion),
    extensions,
  };
}

export function parseTags(tags: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of tags.split(",")) {
    const tag = part.trim();
    if (!tag || seen.has(tag.toLowerCase())) continue;
    seen.add(tag.toLowerCase());
    out.push(tag);
  }
  return out;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlAttr(text: string): string {
  return escapeHtmlText(text).replace(/"/g, "&quot;");
}

function unescapeHtmlText(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Preview-hook links use the same Markdown-lite syntax as bio body text:
 * [label](https://…). Only http/https addresses become links; anything
 * else stays literal text. The exported description carries a real
 * anchor, so the bio shows a clickable label while Janitor's plain-text
 * list preview (tags stripped) shows the label alone — never the URL
 * or the Markdown syntax.
 */
interface HookLink {
  label: string;
  url: string;
  start: number;
  end: number;
}

function isSafeHookUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  // Nothing that could break out of the href attribute or smuggle a
  // second scheme past the check above.
  if (/[\s<>"'`\\\u0000-\u001f\u007f]/.test(url)) return false;
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname !== ""
    );
  } catch {
    return false;
  }
}

function parseHookLinks(hook: string): HookLink[] {
  const links: HookLink[] = [];
  let i = 0;
  while (i < hook.length) {
    // A "!" before the bracket is image syntax, which the hook does
    // not support; leave it literal rather than half-converting it.
    if (hook.charAt(i) !== "[" || hook.charAt(i - 1) === "!") {
      i++;
      continue;
    }
    const close = hook.indexOf("]", i + 1);
    if (close === -1) break;
    const label = hook.slice(i + 1, close);
    if (!label.trim() || /[[\r\n]/.test(label) || hook.charAt(close + 1) !== "(") {
      i++;
      continue;
    }
    // Scan the destination with balanced parentheses so an address
    // like https://en.wikipedia.org/wiki/Foo_(bar) stays whole.
    let depth = 0;
    let end = -1;
    for (let j = close + 2; j < hook.length; j++) {
      const ch = hook.charAt(j);
      if (ch === "(") depth++;
      else if (ch === ")") {
        if (depth === 0) {
          end = j;
          break;
        }
        depth--;
      } else if (/[\s<>"'`\\]/.test(ch) || ch < " " || ch === "\u007f") {
        break;
      }
    }
    if (end === -1) {
      i++;
      continue;
    }
    const url = hook.slice(close + 2, end);
    if (!isSafeHookUrl(url)) {
      i++;
      continue;
    }
    links.push({ label, url, start: i, end: end + 1 });
    i = end + 1;
  }
  return links;
}

/**
 * The hook as exported HTML: links become anchors, every other
 * character is escaped exactly as a link-free hook always was, and
 * line breaks stay as typed. A hook with no valid link renders
 * byte-identically to the plain escaped text.
 */
function renderPreviewHook(hook: string): string {
  const links = parseHookLinks(hook);
  if (links.length === 0) return escapeHtmlText(hook);
  let out = "";
  let pos = 0;
  for (const link of links) {
    out += escapeHtmlText(hook.slice(pos, link.start));
    out += `<a href="${escapeHtmlAttr(link.url)}">${escapeHtmlText(link.label)}</a>`;
    pos = link.end;
  }
  out += escapeHtmlText(hook.slice(pos));
  return out;
}

/**
 * The hook as Janitor's plain-text preview reads it: link labels only,
 * no URLs or Markdown syntax. Used for the preview-length warning, so
 * a long address behind a short label doesn't count against the hook.
 */
export function previewHookPlainText(previewHook: string): string {
  const hook = previewHook.trim();
  const links = parseHookLinks(hook);
  if (links.length === 0) return hook;
  let out = "";
  let pos = 0;
  for (const link of links) {
    out += hook.slice(pos, link.start) + link.label;
    pos = link.end;
  }
  out += hook.slice(pos);
  return out;
}

/**
 * True when the hook holds [label](…) syntax that won't become a
 * clickable link (a non-http/https address, or image syntax), so the
 * editor can warn instead of letting it show as typed without a word.
 */
export function hasUnsupportedHookLink(previewHook: string): boolean {
  const hook = previewHook.trim();
  const supported = new Set(parseHookLinks(hook).map((link) => link.start));
  for (const match of hook.matchAll(/\[[^\]\n]+\]\([^)\s]+\)/g)) {
    if (!supported.has(match.index)) return true;
  }
  return false;
}

/**
 * The card description: optional preview hook (plain text plus any
 * [label](https://…) links), then the editor's styled inline HTML
 * exactly as exported.
 */
export function buildDescription(previewHook: string, html: string): string {
  const hook = previewHook.trim();
  return hook ? `${renderPreviewHook(hook)}\n\n${html}` : html;
}

/**
 * Recover a preview hook from the lead before the styled bio, turning
 * exported anchors back into [label](url) so re-importing a card this
 * editor made restores the hook as typed. Returns null when the lead
 * holds markup that isn't a safe hook link, so the caller can fall
 * back to the plain first-tag split.
 */
function hookFromLead(
  lead: string,
): { hook: string; links: number } | null {
  const anchorRe =
    /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a\s*>/gi;
  let hook = "";
  let pos = 0;
  let links = 0;
  for (const match of lead.matchAll(anchorRe)) {
    const textBefore = lead.slice(pos, match.index);
    if (/[<>]/.test(textBefore)) return null;
    const rawLabel = match[3] ?? "";
    if (rawLabel.includes("<")) return null;
    const href = unescapeHtmlText(match[1] ?? match[2] ?? "");
    const label = unescapeHtmlText(rawLabel);
    if (!isSafeHookUrl(href) || !label.trim() || /[[\]\r\n]/.test(label)) {
      return null;
    }
    hook += unescapeHtmlText(textBefore) + `[${label}](${href})`;
    pos = match.index + match[0].length;
    links++;
  }
  const rest = lead.slice(pos);
  if (/[<>]/.test(rest)) return null;
  hook += unescapeHtmlText(rest);
  return { hook, links };
}

/** Split a card description back into preview hook + HTML for re-import. */
export function splitDescription(description: string): {
  previewHook: string;
  html: string;
} {
  // The styled bio starts at the first tag that isn't a hook link
  // anchor; everything before it is the hook, anchors included.
  const tagRe = /<\/?([a-z][a-z0-9]*)\b[^>]*>/gi;
  let bioStart = -1;
  for (const match of description.matchAll(tagRe)) {
    if ((match[1] ?? "").toLowerCase() !== "a") {
      bioStart = match.index;
      break;
    }
  }
  if (bioStart > 0) {
    const lead = description.slice(0, bioStart).trim();
    if (lead) {
      const recovered = hookFromLead(lead);
      if (recovered) {
        return { previewHook: recovered.hook, html: description.slice(bioStart) };
      }
    }
  } else if (bioStart === -1) {
    // No styled bio at all: a hook with links (exported against an
    // empty bio) still comes back as a hook. Plain text with no
    // links stays a description, exactly as before.
    const lead = description.trim();
    if (lead) {
      const recovered = hookFromLead(lead);
      if (recovered && recovered.links > 0) {
        return { previewHook: recovered.hook, html: "" };
      }
    }
  }
  const firstTag = description.indexOf("<");
  if (firstTag > 0) {
    const lead = description.slice(0, firstTag).trim();
    if (lead) {
      return {
        previewHook: unescapeHtmlText(lead),
        html: description.slice(firstTag),
      };
    }
  }
  return { previewHook: "", html: description };
}

/** One numeric character reference as text; out-of-range values (a
 *  malformed entity in imported HTML) become the replacement character
 *  instead of throwing a RangeError into the render. */
function codePointText(cp: number): string {
  return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff
    ? String.fromCodePoint(cp)
    : "\uFFFD";
}

/** Approximate the plain text Janitor shows in list/search previews. */
export function descriptionPlainText(description: string): string {
  return description
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_m, n: string) => codePointText(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n: string) =>
      codePointText(parseInt(n, 16)),
    )
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export interface CardJson {
  spec: "chara_card_v2";
  spec_version: "2.0";
  data: {
    name: string;
    description: string;
    personality: string;
    scenario: string;
    first_mes: string;
    mes_example: string;
    creator_notes: string;
    system_prompt: string;
    post_history_instructions: string;
    alternate_greetings: string[];
    tags: string[];
    creator: string;
    character_version: string;
    extensions: Record<string, unknown>;
  };
}

/**
 * Pure Tavern V2 card object: spec, spec_version, and data only. Do NOT add
 * top-level V1 mirror fields (name/description/personality/scenario/
 * first_mes/mes_example alongside spec/data): in a real Janitor import test
 * on 2026-12-27, their presence made Janitor's importer swap fields — the
 * styled HTML description landed in the personality field and the plain
 * personality text became the bio. A probe card with only
 * spec/spec_version/data imported correctly.
 */
export function buildCardJson(fields: CardFields, description: string): CardJson {
  const data: CardJson["data"] = {
    name: fields.title.trim(),
    description,
    personality: fields.personality,
    scenario: fields.scenario,
    first_mes: fields.firstMessage,
    mes_example: fields.mesExample,
    creator_notes: fields.creatorNotes,
    system_prompt: fields.systemPrompt,
    post_history_instructions: fields.postHistoryInstructions,
    alternate_greetings: fields.alternateGreetings.filter((g) => g.trim()),
    tags: parseTags(fields.tags),
    creator: fields.creator.trim(),
    character_version: fields.characterVersion,
    extensions: fields.extensions,
  };
  return {
    spec: "chara_card_v2",
    spec_version: "2.0",
    data,
  };
}

/** Fields + description recovered from a parsed card object (V2 or V1). */
export function cardJsonToFields(parsed: unknown): {
  fields: CardFields;
  description: string;
} {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("That PNG's card data isn't a character card object.");
  }
  const root = parsed as Record<string, unknown>;
  const data =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : {};
  const pick = (key: string): unknown => data[key] ?? root[key];
  const description = typeof pick("description") === "string" ? (pick("description") as string) : "";
  const { previewHook } = splitDescription(description);
  const tagsRaw = pick("tags");
  const fields = sanitizeCard({
    title: pick("name"),
    previewHook,
    personality: pick("personality"),
    scenario: pick("scenario"),
    firstMessage: pick("first_mes"),
    alternateGreetings: pick("alternate_greetings"),
    tags: Array.isArray(tagsRaw)
      ? tagsRaw.filter((t): t is string => typeof t === "string").join(", ")
      : tagsRaw,
    creator: pick("creator"),
    creatorNotes: pick("creator_notes") ?? root.creatorcomment,
    mesExample: pick("mes_example"),
    systemPrompt: pick("system_prompt"),
    postHistoryInstructions: pick("post_history_instructions"),
    characterVersion: pick("character_version"),
    extensions: pick("extensions"),
  });
  return { fields, description };
}

// ---------- base64 (UTF-8 safe, chunked) ----------

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// ---------- PNG chunks ----------

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface PngChunk {
  type: string;
  /** Offset of the length field. */
  start: number;
  /** Offset just past the CRC. */
  end: number;
  data: Uint8Array;
  crcOk: boolean;
}

function readChunks(bytes: Uint8Array): PngChunk[] {
  if (
    bytes.length < 8 ||
    PNG_SIGNATURE.some((value, i) => bytes[i] !== value)
  ) {
    throw new Error("That file isn't a PNG image.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: PngChunk[] = [];
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) {
      throw new Error("That PNG is truncated or damaged.");
    }
    const storedCrc = view.getUint32(dataEnd);
    const computedCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    chunks.push({
      type,
      start: offset,
      end: dataEnd + 4,
      data: bytes.subarray(dataStart, dataEnd),
      crcOk: storedCrc === computedCrc,
    });
    offset = dataEnd + 4;
    if (type === "IEND") break;
  }
  if (!chunks.some((c) => c.type === "IHDR")) {
    throw new Error("That PNG is missing its image header.");
  }
  return chunks;
}

export function pngDimensions(bytes: Uint8Array): {
  width: number;
  height: number;
} | null {
  try {
    const ihdr = readChunks(bytes).find((c) => c.type === "IHDR");
    if (!ihdr || ihdr.data.length < 8) return null;
    const view = new DataView(
      ihdr.data.buffer,
      ihdr.data.byteOffset,
      ihdr.data.byteLength,
    );
    return { width: view.getUint32(0), height: view.getUint32(4) };
  } catch {
    return null;
  }
}

function textChunkKeyword(data: Uint8Array): string | null {
  const nul = data.indexOf(0);
  if (nul <= 0) return null;
  return new TextDecoder("latin1").decode(data.subarray(0, nul));
}

function isCardChunk(chunk: PngChunk): boolean {
  if (chunk.type !== "tEXt" && chunk.type !== "iTXt" && chunk.type !== "zTXt") {
    return false;
  }
  const keyword = textChunkKeyword(chunk.data);
  // "ccv3" is the Tavern V3 keyword; remove it too so a re-exported card
  // can't carry stale V3 data that some importers would prefer.
  return keyword === "chara" || keyword === "ccv3";
}

function makeTextChunk(keyword: string, text: string): Uint8Array {
  const keywordBytes = new TextEncoder().encode(keyword);
  const textBytes = new TextEncoder().encode(text);
  const data = new Uint8Array(keywordBytes.length + 1 + textBytes.length);
  data.set(keywordBytes, 0);
  data.set(textBytes, keywordBytes.length + 1);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode("tEXt"), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

/**
 * Embed a card object into PNG bytes as a "chara" tEXt chunk (base64 JSON),
 * replacing any card data already in the image. The picture itself is
 * copied through untouched.
 */
export function embedCardInPng(pngBytes: Uint8Array, card: CardJson): Uint8Array {
  const chunks = readChunks(pngBytes);
  const json = JSON.stringify(card);
  const base64 = bytesToBase64(new TextEncoder().encode(json));
  const charaChunk = makeTextChunk("chara", base64);

  const parts: Uint8Array[] = [pngBytes.subarray(0, 8)];
  let inserted = false;
  for (const chunk of chunks) {
    if (isCardChunk(chunk)) continue;
    if (chunk.type === "IEND" && !inserted) {
      parts.push(charaChunk);
      inserted = true;
    }
    parts.push(pngBytes.subarray(chunk.start, chunk.end));
  }
  if (!inserted) parts.push(charaChunk);

  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export interface ExtractedCard {
  parsed: unknown;
  keyword: string;
  crcOk: boolean;
  chunkCount: number;
}

/** Decode the embedded card from PNG bytes, or throw with a plain reason. */
export function extractCardFromPng(pngBytes: Uint8Array): ExtractedCard {
  const chunks = readChunks(pngBytes);
  const cardChunks = chunks.filter(isCardChunk);
  const chunk = cardChunks.find(
    (c) => textChunkKeyword(c.data) === "chara",
  ) ?? cardChunks[0];
  if (!chunk) {
    throw new Error(
      "No character-card data found in that PNG (no “chara” text chunk). It may be a plain image, or Janitor re-encoded it and dropped the card data.",
    );
  }
  if (chunk.type === "zTXt") {
    throw new Error(
      "That card's data is compressed (zTXt), which this editor can't read yet.",
    );
  }
  const keyword = textChunkKeyword(chunk.data) ?? "";
  let text: string;
  if (chunk.type === "iTXt") {
    // keyword \0 compressionFlag compressionMethod language \0 translated \0 text
    const rest = chunk.data.subarray(keyword.length + 1);
    if (rest[0] === 1) {
      throw new Error(
        "That card's data is compressed (iTXt), which this editor can't read yet.",
      );
    }
    let pos = 2;
    while (pos < rest.length && rest[pos] !== 0) pos++; // language tag
    pos++;
    while (pos < rest.length && rest[pos] !== 0) pos++; // translated keyword
    pos++;
    text = new TextDecoder().decode(rest.subarray(pos));
  } else {
    text = new TextDecoder("latin1").decode(
      chunk.data.subarray(keyword.length + 1),
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      new TextDecoder().decode(base64ToBytes(text.trim())),
    );
  } catch {
    try {
      // A few tools store raw JSON instead of base64.
      parsed = JSON.parse(text.trim());
    } catch {
      throw new Error("That PNG's card data couldn't be decoded as JSON.");
    }
  }
  return { parsed, keyword, crcOk: chunk.crcOk, chunkCount: cardChunks.length };
}

export interface VerificationCheck {
  label: string;
  ok: boolean;
}

export interface CardVerification {
  ok: boolean;
  checks: VerificationCheck[];
}

/**
 * Verify produced PNG bytes by decoding the embedded chunk back out and
 * comparing every field against what was meant to go in.
 */
export function verifyCardPng(
  pngBytes: Uint8Array,
  expected: CardJson,
): CardVerification {
  const checks: VerificationCheck[] = [];
  const check = (label: string, ok: boolean) => checks.push({ label, ok });
  let extracted: ExtractedCard;
  try {
    extracted = extractCardFromPng(pngBytes);
  } catch (e) {
    check(
      e instanceof Error ? e.message : "Card data could be read back",
      false,
    );
    return { ok: false, checks };
  }
  check("PNG carries exactly one card chunk", extracted.chunkCount === 1);
  check("Card chunk checksum (CRC) is valid", extracted.crcOk);
  const parsed = extracted.parsed as Partial<CardJson> | null;
  check(
    "Card data decodes as Tavern V2 JSON",
    !!parsed &&
      parsed.spec === "chara_card_v2" &&
      parsed.spec_version === "2.0" &&
      !!parsed.data,
  );
  const data = parsed?.data;
  const sameList = (a: unknown, b: string[]) =>
    Array.isArray(a) &&
    a.length === b.length &&
    a.every((value, i) => value === b[i]);
  check("Title matches", data?.name === expected.data.name);
  check(
    "Description matches the current styled export",
    data?.description === expected.data.description,
  );
  check("Personality matches", data?.personality === expected.data.personality);
  check("Scenario matches", data?.scenario === expected.data.scenario);
  check("First message matches", data?.first_mes === expected.data.first_mes);
  check(
    "Alternate greetings match",
    sameList(data?.alternate_greetings, expected.data.alternate_greetings),
  );
  check("Tags match", sameList(data?.tags, expected.data.tags));
  check(
    "Creator and creator notes match",
    data?.creator === expected.data.creator &&
      data?.creator_notes === expected.data.creator_notes,
  );
  // Janitor's importer swaps description/personality when top-level V1
  // mirror fields sit alongside spec/data (tested 2026-12-27), so a card
  // meant for Janitor must carry none of them.
  const v1MirrorFields = [
    "name",
    "description",
    "personality",
    "scenario",
    "first_mes",
    "mes_example",
  ];
  check(
    "No top-level V1 fields (pure Tavern V2, so Janitor won't swap fields)",
    !!parsed &&
      v1MirrorFields.every(
        (field) => !Object.prototype.hasOwnProperty.call(parsed, field),
      ),
  );
  return { ok: checks.every((c) => c.ok), checks };
}

// ---------- Janitor-disabled markup scan ----------

const DISABLED_TAGS = [
  "script", "style", "input", "button", "svg", "label", "video", "audio",
  "iframe", "form", "select", "textarea", "object", "embed", "link", "meta",
];

const DISABLED_CSS: { pattern: RegExp; label: string }[] = [
  { pattern: /(?:^|;)\s*position\s*:/i, label: "position" },
  { pattern: /(?:^|;)\s*z-index\s*:/i, label: "z-index" },
  { pattern: /(?:^|;)\s*(?:row-|column-)?gap\s*:/i, label: "gap" },
  { pattern: /url\s*\(/i, label: "url()" },
  { pattern: /var\s*\(\s*--/i, label: "CSS variables" },
  { pattern: /(?:^|;)\s*outline-offset\s*:/i, label: "outline-offset" },
  { pattern: /mask-composite/i, label: "mask-composite" },
  { pattern: /expression\s*\(/i, label: "expression()" },
  { pattern: /(?:^|;)\s*behavior\s*:/i, label: "behavior" },
];

/**
 * Scan exported description HTML for elements/properties Janitor disables.
 * CSS is checked inside style attributes only, so ordinary words in the
 * text (or in block data attributes) don't false-positive.
 */
export function disabledMarkupIn(html: string): string[] {
  const found: string[] = [];
  for (const tag of DISABLED_TAGS) {
    if (new RegExp(`<${tag}[\\s>]`, "i").test(html)) found.push(`<${tag}>`);
  }
  const styles = html.matchAll(/style="([^"]*)"/gi);
  for (const match of styles) {
    const style = match[1] ?? "";
    for (const { pattern, label } of DISABLED_CSS) {
      if (pattern.test(style) && !found.includes(label)) found.push(label);
    }
  }
  if (/@container|@property/i.test(html)) found.push("@container/@property");
  if (/@keyframes/i.test(html)) found.push("@keyframes");
  if (/::?(?:before|after|first-letter|first-line|marker|selection)\b/i.test(html))
    found.push("pseudo-element");
  if (/@import/i.test(html)) found.push("@import");
  return found;
}
