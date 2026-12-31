// Editor state, presets, and the Janitor-ready HTML generator.
// Everything exported is self-contained inline HTML/CSS: no <style>, no
// classes, no position/z-index, no blank lines in the compact output.

export interface Section {
  heading: string;
  body: string;
  /**
   * Per-section style overrides. A missing key inherits the global config
   * value; deleting the key resets that property back to inherit. Keys use
   * the same names as Config so an effective config is a plain merge.
   * `dropCap` here means "each" = on for this section, "none" = off.
   */
  style?: SectionStyle;
  /**
   * Parameterized blocks inserted into this section. Optional and additive:
   * designs saved before blocks existed have no `blocks` key and load and
   * render exactly as before.
   */
  blocks?: Block[];
}

export type SectionStyle = Partial<
  Pick<
    Config,
    | "headingFont" | "headingSize" | "headingWeight" | "headingItalic"
    | "headingTransform" | "headingSpacing" | "headingColor" | "headingAlign"
    | "headingLineHeight" | "headingMarginTop" | "headingMarginBottom"
    | "headingRule" | "ruleStyle" | "ruleWidth" | "ruleColor" | "ruleOpacity"
    | "ruleLength" | "ornament" | "ornamentColor" | "headingShadowBlur"
    | "headingShadowColor" | "headingShadowOpacity" | "headingEffect"
    | "headingEffectColor"
    | "bodyFont" | "bodySize" | "bodyWeight" | "bodyItalic" | "bodyTransform"
    | "lineHeight" | "bodyColor" | "bodyAlign" | "paraGap" | "firstLineIndent"
    | "bodyLetterSpacing"
    | "strongColor" | "strongWeight" | "strongItalic" | "emColor" | "emWeight"
    | "emItalic" | "linkColor" | "linkWeight" | "linkItalic" | "linkUnderline"
    | "firstParaLeadIn" | "blockquoteStyle" | "blockquoteColor"
    | "listStyle" | "listMarkerColor"
    | "dropCap" | "dropCapSize" | "dropCapColor" | "dropCapFont"
    | "dropCapWeight" | "dropCapItalic" | "dropCapGap" | "dropCapTop"
    | "dropCapLineHeight"
    | "sectionPanel" | "panelBgColor" | "panelBgOpacity" | "panelPadding"
    | "panelBorderWidth" | "panelBorderStyle" | "panelBorderColor"
    | "panelBorderOpacity" | "panelRadius" | "panelShape"
    | "panelTexture" | "panelPaperColor" | "panelRotation" | "panelCycleColors"
    | "panelTape" | "panelTapeColor" | "chipShape"
    | "closingAlign" | "closingItalic" | "closingCount"
  >
>;

export const SECTION_STYLE_KEYS = [
  "headingFont", "headingSize", "headingWeight", "headingItalic",
  "headingTransform", "headingSpacing", "headingColor", "headingAlign",
  "headingLineHeight", "headingMarginTop", "headingMarginBottom",
  "headingRule", "ruleStyle", "ruleWidth", "ruleColor", "ruleOpacity",
  "ruleLength", "ornament", "ornamentColor", "headingShadowBlur",
  "headingShadowColor", "headingShadowOpacity", "headingEffect",
  "headingEffectColor",
  "bodyFont", "bodySize", "bodyWeight", "bodyItalic", "bodyTransform",
  "lineHeight", "bodyColor", "bodyAlign", "paraGap", "firstLineIndent",
  "bodyLetterSpacing",
  "strongColor", "strongWeight", "strongItalic", "emColor", "emWeight",
  "emItalic", "linkColor", "linkWeight", "linkItalic", "linkUnderline",
  "firstParaLeadIn", "blockquoteStyle", "blockquoteColor",
  "listStyle", "listMarkerColor",
  "dropCap", "dropCapSize", "dropCapColor", "dropCapFont",
  "dropCapWeight", "dropCapItalic", "dropCapGap", "dropCapTop",
  "dropCapLineHeight",
  "sectionPanel", "panelBgColor", "panelBgOpacity", "panelPadding",
  "panelBorderWidth", "panelBorderStyle", "panelBorderColor",
  "panelBorderOpacity", "panelRadius", "panelShape",
  "panelTexture", "panelPaperColor", "panelRotation", "panelCycleColors",
  "panelTape", "panelTapeColor", "chipShape",
  "closingAlign", "closingItalic", "closingCount",
] as const satisfies readonly (keyof SectionStyle)[];

// ---------- blocks ----------
// Seven parameterized components that live inside a section and are edited
// through fields, never hand-edited HTML. Every block inherits the
// section's effective fonts and colors; a nullable override field means
// "inherit" until the user deliberately sets it. Rendering (below) emits
// Janitor-ready inline styles with literal values only: no CSS variables,
// no gap properties, and nothing from Janitor's disabled list (no
// inputs/buttons/svg/label/video/audio/script, no url(), no
// mask-composite, no nesting/@container/@property). Font stacks always
// end in a generic fallback via sanitizeFont.

export type BlockType =
  | "collapsible"
  | "chipRow"
  | "sectionHeader"
  | "divider"
  | "warning"
  | "callout"
  | "metaStrip"
  | "image"
  | "waxSeal";

export type BlockPlacement = "before" | "after";

interface BlockBase {
  id: string;
  placement: BlockPlacement;
}

export interface CollapsibleBlock extends BlockBase {
  type: "collapsible";
  label: string;
  sideLabel: string;
  body: string;
  variant: "plain" | "hazard" | "accent" | "redacted" | "ledger";
  /** Label alignment in the header row; the side label stays at the
   *  opposite edge (right for left/center, left for right). */
  labelAlign: "left" | "center" | "right";
  /** Body text alignment; "inherit" follows the section's body alignment. */
  textAlign: "inherit" | "left" | "center" | "right" | "justify";
  startOpen: boolean;
  /** Optional accordion group: opening one closes siblings (details name). */
  group: string;
  accentColor: string | null;
  labelColor: string | null;
  textColor: string | null;
  panelColor: string | null;
  textSize: number | null;
}

export interface ChipItem {
  id: string;
  text: string;
  variant: "plain" | "accent" | "filled";
}

export interface ChipRowBlock extends BlockBase {
  type: "chipRow";
  chips: ChipItem[];
  align: "left" | "center" | "right";
  shape: "inherit" | "square" | "rounded" | "pill" | "patch" | "neon";
  accentColor: string | null;
  textColor: string | null;
  textSize: number | null;
}

export interface SectionHeaderBlock extends BlockBase {
  type: "sectionHeader";
  eyebrow: string;
  title: string;
  sideLabel: string;
  mirror: boolean;
  rule: "gradient" | "solid" | "double" | "none";
  titleFont: string | null;
  titleSize: number | null;
  titleColor: string | null;
  accentColor: string | null;
}

export interface DividerBlock extends BlockBase {
  type: "divider";
  variant: "line" | "ornament" | "gradient" | "neon" | "double" | "hazard" | "iron";
  ornament: string;
  /** Percent of the section width. */
  width: number;
  thickness: number;
  color: string | null;
  spaceAbove: number;
  spaceBelow: number;
  ornamentSize: number;
}

export interface WarningTier {
  id: string;
  label: string;
  text: string;
  color: string;
}

export interface WarningBlock extends BlockBase {
  type: "warning";
  heading: string;
  body: string;
  tiers: WarningTier[];
  accentColor: string | null;
  icon: string;
  headingColor: string | null;
  textColor: string | null;
  panelColor: string | null;
  textSize: number | null;
}

export interface CalloutBlock extends BlockBase {
  type: "callout";
  kind: "margin" | "quote" | "ledger";
  speaker: string;
  date: string;
  body: string;
  accentColor: string | null;
  panelColor: string | null;
  textColor: string | null;
  textSize: number | null;
}

export interface MetaStripItem {
  id: string;
  label: string;
  value: string;
}

export interface MetaStripBlock extends BlockBase {
  type: "metaStrip";
  items: MetaStripItem[];
  align: "left" | "center" | "between";
  rule: "none" | "top" | "bottom" | "both";
  accentColor: string | null;
  textColor: string | null;
  textSize: number | null;
}

export interface ImageItem {
  id: string;
  url: string;
  alt: string;
}

export interface ImageBlock extends BlockBase {
  type: "image";
  images: ImageItem[];
  caption: string;
  layout: "banner" | "polaroid" | "portrait" | "strip" | "duo" | "triptych";
  /** Percent of the section width. */
  width: number;
  /** Rendered image height in px (banner/portrait/strip crop to it). */
  height: number;
  radius: number;
  borderWidth: number;
  borderColor: string | null;
  /** Polaroid tilt in degrees. */
  rotation: number;
  swipeHint: string;
  /** Static image treatment. A hover-to-color restore needs :hover,
   *  which inline styles cannot express, so filters are always-on. */
  filter: "none" | "muted" | "mono" | "sepia" | "contrast";
  /** Polaroid bottom mat ("chin") height in px; caption sits in it. */
  chin: number;
  /** Flip the polaroid tilt sign on every other polaroid in the bio. */
  alternateTilt: boolean;
  /** Translucent tape strip across the top edge. */
  tape: boolean;
  tapeColor: string | null;
  /** Polaroid mat treatment: classic | evidence | zine | seance. */
  polaroidVariant: "classic" | "evidence" | "zine" | "seance";
  captionColor: string | null;
  captionSize: number | null;
  /** Short pill above the image (ARCHIVE / EXHIBIT / WINTER); in flow,
   *  never absolutely positioned, so it stays Janitor-safe. */
  badge: string;
  /** Bottom-edge fade on portrait/polaroid (and banner-style layouts). */
  edgeFade: boolean;
}

export interface WaxSealBlock extends BlockBase {
  type: "waxSeal";
  /** Stamped letter or glyph, e.g. "V" or "❄". */
  glyph: string;
  /** Seal diameter in px. */
  size: number;
  position: "bottom-right" | "bottom-center" | "top-center";
  /** Wax color; null keeps the default crimson. */
  color: string | null;
  glyphColor: string | null;
  /**
   * Accessible label. Empty means the seal is decorative and hidden from
   * screen readers; set it when the seal carries meaning.
   */
  label: string;
}

export type Block =
  | CollapsibleBlock
  | ChipRowBlock
  | SectionHeaderBlock
  | DividerBlock
  | WarningBlock
  | CalloutBlock
  | MetaStripBlock
  | ImageBlock
  | WaxSealBlock;

export const BLOCK_LABELS: Record<BlockType, string> = {
  collapsible: "Collapsible",
  chipRow: "Chip row",
  sectionHeader: "Section header",
  divider: "Divider",
  warning: "Warning card",
  callout: "Callout / quote",
  metaStrip: "Metadata strip",
  image: "Image slot",
  waxSeal: "Wax seal",
};

export const DIVIDER_ORNAMENT_PRESETS = [
  "✦ · ✦",
  "❦ ❦ ❦",
  "— ◆ —",
  "· · ·",
  "✧ ✦ ✧",
  "❧ · ❧",
  "† † †",
  "☙ ❦ ☙",
];

export const WARNING_ICON_PRESETS = ["⚠", "✦", "◆", "†", "❦", "☙", "ℹ", ""];

export function newBlockId(prefix = "block"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** A fresh block of the given type, with visible placeholder content. */
export function createBlock(type: BlockType): Block {
  const id = newBlockId();
  switch (type) {
    case "collapsible":
      return {
        id, type, placement: "after",
        label: "More details", sideLabel: "OPEN",
        body: "Write the hidden text here. **Bold**, *italic*, and links work the same as section text.",
        variant: "plain", labelAlign: "left", textAlign: "inherit", startOpen: false, group: "",
        accentColor: null, labelColor: null, textColor: null,
        panelColor: null, textSize: null,
      };
    case "chipRow":
      return {
        id, type, placement: "after",
        chips: [
          { id: newBlockId("chip"), text: "Tag one", variant: "plain" },
          { id: newBlockId("chip"), text: "Tag two", variant: "accent" },
          { id: newBlockId("chip"), text: "Tag three", variant: "filled" },
        ],
        align: "left", shape: "inherit",
        accentColor: null, textColor: null, textSize: null,
      };
    case "sectionHeader":
      return {
        id, type, placement: "before",
        eyebrow: "Eyebrow", title: "Section title", sideLabel: "01",
        mirror: false, rule: "gradient",
        titleFont: null, titleSize: null, titleColor: null, accentColor: null,
      };
    case "divider":
      return {
        id, type, placement: "after",
        variant: "ornament", ornament: DIVIDER_ORNAMENT_PRESETS[0]!,
        width: 100, thickness: 1, color: null,
        spaceAbove: 18, spaceBelow: 18, ornamentSize: 15,
      };
    case "warning":
      return {
        id, type, placement: "after",
        heading: "Before you read",
        body: "Say what a reader should know first. Add tier rows below for graded notes.",
        tiers: [],
        accentColor: null, icon: "⚠",
        headingColor: null, textColor: null, panelColor: null, textSize: null,
      };
    case "callout":
      return {
        id, type, placement: "after",
        kind: "margin", speaker: "", date: "",
        body: "A margin note, pull-quote, or ledger entry. **Bold** and *italic* work here too.",
        accentColor: null, panelColor: null, textColor: null, textSize: null,
      };
    case "metaStrip":
      return {
        id, type, placement: "before",
        items: [
          { id: newBlockId("meta"), label: "Folio", value: "01" },
          { id: newBlockId("meta"), label: "Scene", value: "Arrival" },
          { id: newBlockId("meta"), label: "Date", value: "" },
        ],
        align: "between", rule: "both",
        accentColor: null, textColor: null, textSize: null,
      };
    case "image":
      return {
        id, type, placement: "after",
        images: [{ id: newBlockId("image"), url: "", alt: "" }],
        caption: "", layout: "banner",
        width: 100, height: 240, radius: 6, borderWidth: 0, borderColor: null,
        rotation: -2, swipeHint: "Swipe →", filter: "none", chin: 44,
        alternateTilt: false, tape: false, tapeColor: null, polaroidVariant: "classic",
        captionColor: null, captionSize: null,
        badge: "", edgeFade: false,
      };
    case "waxSeal":
      return {
        id, type, placement: "after",
        glyph: "V", size: 64, position: "bottom-right",
        color: null, glyphColor: null, label: "",
      };
  }
}

/** Deep copy of a block with fresh ids, so copies never share identity
 *  with the original (accordion state, warnings, and edits key off ids). */
export function cloneBlock(block: Block): Block {
  const clone = JSON.parse(JSON.stringify(block)) as Block;
  clone.id = newBlockId();
  if (clone.type === "chipRow") clone.chips.forEach((chip) => (chip.id = newBlockId("chip")));
  if (clone.type === "warning") clone.tiers.forEach((tier) => (tier.id = newBlockId("tier")));
  if (clone.type === "image") clone.images.forEach((image) => (image.id = newBlockId("image")));
  if (clone.type === "metaStrip") clone.items.forEach((item) => (item.id = newBlockId("meta")));
  return clone;
}

/** Deep copy of a whole section: heading, body, style overrides, and
 *  blocks (with fresh block ids). Used by Duplicate and by applying a
 *  saved section preset, so the copy can diverge from its source. */
export function cloneSection(section: Section): Section {
  const clone: Section = { heading: section.heading, body: section.body };
  if (section.style && Object.keys(section.style).length) {
    clone.style = { ...section.style };
  }
  if (section.blocks?.length) {
    clone.blocks = section.blocks.map(cloneBlock);
  }
  return clone;
}

/** How a saved section preset lands in a target section. */
export type SectionPresetMode = "style-blocks" | "style-only" | "full";

/**
 * Apply a section preset to a target section. "style-blocks" (the
 * default) replaces the target's style overrides and blocks but keeps
 * its heading and body, so a themed setup — say the banner section's
 * panel, header block, and divider — can dress other sections without
 * touching their words. "style-only" keeps the target's blocks too.
 * "full" replaces everything, heading and body included. The preset's
 * blocks are cloned with fresh ids either way.
 */
export function applySectionPreset(
  target: Section,
  preset: Section,
  mode: SectionPresetMode,
): Section {
  const styled = cloneSection(preset);
  if (mode === "full") return styled;
  const next: Section = { heading: target.heading, body: target.body };
  if (styled.style) next.style = styled.style;
  const blocks = mode === "style-blocks" ? styled.blocks : target.blocks;
  if (blocks?.length) next.blocks = blocks;
  return next;
}

/**
 * Blocks always sit in export order: every "before" block, then the
 * section body, then every "after" block. The editor list, the
 * preview, and every export (HTML, card PNG, plaintext) read that same
 * order, so what is numbered in Content is what loads into the bot.
 */
export function orderBlocks(blocks: Block[]): Block[] {
  return [
    ...blocks.filter((b) => b.placement === "before"),
    ...blocks.filter((b) => b.placement === "after"),
  ];
}

/**
 * Move one block one step in export order. Stepping across the body
 * flips its placement (an "after" block moving up past the body
 * becomes the last "before" block, and vice versa), so the numbered
 * list can be rearranged as one sequence. Returns null when the block
 * is already at the end it is moving toward.
 */
export function moveBlockOrder(
  blocks: Block[],
  index: number,
  direction: -1 | 1,
): Block[] | null {
  const ordered = orderBlocks(blocks);
  const block = ordered[index];
  if (!block) return null;
  const target = index + direction;
  if (target < 0 || target >= ordered.length) {
    // At the very top/bottom, one more step crosses the body itself —
    // unless the block is already on the far side of it.
    const crossesBody =
      (direction === -1 && block.placement === "after") ||
      (direction === 1 && block.placement === "before");
    if (!crossesBody) return null;
    const flipped: Block = {
      ...block,
      placement: block.placement === "after" ? "before" : "after",
    };
    return ordered.map((b, i) => (i === index ? flipped : b));
  }
  const neighbor = ordered[target]!;
  if (neighbor.placement !== block.placement) {
    // The neighbor is across the body: flip placement in place, which
    // lands the block on the other side of the body without jumping
    // past the neighbor.
    const flipped: Block = { ...block, placement: neighbor.placement };
    return ordered.map((b, i) => (i === index ? flipped : b));
  }
  const next = [...ordered];
  const [moved] = next.splice(index, 1);
  if (moved) next.splice(target, 0, moved);
  return next;
}

/**
 * Change one block's placement, landing it next to the body on its new
 * side (first "after" block, or last "before" block) so it stays as
 * close to its old spot as the body allows.
 */
export function setBlockPlacement(
  blocks: Block[],
  id: string,
  placement: BlockPlacement,
): Block[] {
  const ordered = orderBlocks(blocks);
  const block = ordered.find((b) => b.id === id);
  if (!block || block.placement === placement) return ordered;
  const rest = ordered.filter((b) => b.id !== id);
  const moved: Block = { ...block, placement };
  if (placement === "after") {
    const at = rest.findIndex((b) => b.placement === "after");
    rest.splice(at === -1 ? rest.length : at, 0, moved);
  } else {
    const lastBefore = rest.map((b) => b.placement).lastIndexOf("before");
    rest.splice(lastBefore + 1, 0, moved);
  }
  return rest;
}

// ---------- load-in order ----------
// The banner, title, subtitle, and footer are pieces in the same
// sequence as the sections, not fixed frame matter: each carries a
// slot ("after this many sections") plus a tie-break order for pieces
// sharing a slot. The Export order organizer edits these; the preview,
// Janitor HTML, card PNG, and plaintext all read the one sequence
// loadSequence builds, so what is numbered there is what loads.

export type MatterKind = "banner" | "title" | "subtitle" | "footer";

export const MATTER_KINDS: MatterKind[] = [
  "banner",
  "title",
  "subtitle",
  "footer",
];

export const MATTER_LABELS: Record<MatterKind, string> = {
  banner: "Banner image",
  title: "Title",
  subtitle: "Subtitle",
  footer: "Footer line",
};

const MATTER_SLOT_FIELDS = {
  banner: "bannerSlot",
  title: "titleSlot",
  subtitle: "subtitleSlot",
  footer: "footerSlot",
} as const;

/** Which frame pieces currently have content to load. */
export function matterPresent(config: Config): Record<MatterKind, boolean> {
  return {
    banner: config.bannerUrl.trim() !== "",
    title: config.titleText.trim() !== "",
    subtitle: config.subtitleText.trim() !== "",
    footer: config.footerText.trim() !== "",
  };
}

/** A piece's slot clamped to the section list it sits among. */
export function matterSlot(
  config: Config,
  kind: MatterKind,
  sectionCount: number,
): number {
  const raw = config[MATTER_SLOT_FIELDS[kind]];
  const n = Number.isFinite(raw) ? Math.round(raw) : kind === "footer" ? 999 : 0;
  return Math.max(0, Math.min(sectionCount, n));
}

/** Tie-break order for pieces sharing a slot, always a full permutation. */
export function matterOrderList(config: Config): MatterKind[] {
  const seen = new Set<MatterKind>();
  const order: MatterKind[] = [];
  for (const part of String(config.matterOrder ?? "").split(",")) {
    const kind = part.trim() as MatterKind;
    if (MATTER_KINDS.includes(kind) && !seen.has(kind)) {
      seen.add(kind);
      order.push(kind);
    }
  }
  for (const kind of MATTER_KINDS) {
    if (!seen.has(kind)) order.push(kind);
  }
  return order;
}

export type LoadItem =
  | { kind: "matter"; matter: MatterKind }
  | { kind: "section"; index: number };

/**
 * The exact sequence pieces load into the bot: present frame pieces
 * interleaved with sections by slot. With default slots this is the
 * classic banner → title → subtitle → sections → footer.
 */
export function loadSequence(config: Config, sectionCount: number): LoadItem[] {
  const present = matterPresent(config);
  const order = matterOrderList(config);
  const items: LoadItem[] = [];
  for (let slot = 0; slot <= sectionCount; slot++) {
    for (const kind of order) {
      if (present[kind] && matterSlot(config, kind, sectionCount) === slot) {
        items.push({ kind: "matter", matter: kind });
      }
    }
    if (slot < sectionCount) items.push({ kind: "section", index: slot });
  }
  return items;
}

export interface Config {
  // Layout
  fullWidth: boolean;
  maxWidth: number;
  paddingX: number;
  paddingY: number;
  sectionGap: number;
  outerMarginY: number;
  alignCenter: boolean;
  // Frame
  shape: string; // none | rounded | clipped | torn | arch | double
  borderWidth: number;
  borderStyle: string;
  borderColor: string;
  borderOpacity: number;
  radius: number;
  outlineWidth: number;
  outlineStyle: string;
  outlineColor: string;
  outlineOffset: number;
  shadowX: number;
  shadowY: number;
  shadowBlur: number;
  shadowColor: string;
  shadowOpacity: number;
  // Background
  bgType: string; // solid | linear | radial | layered
  bgColor1: string;
  bgColor2: string;
  bgColor3: string;
  bgAngle: number;
  bgOpacity: number;
  /** End fade: a color the background deepens into toward the bottom
   *  of the description (dark red by default), so the page can darken
   *  as it reaches the last sections. Strength 0 = off, and existing
   *  designs render exactly as before. Start is where down the page
   *  (percent of its height) the fade begins. The renderer uses a
   *  vivid version of the chosen hue (see endFadeColor), so a very
   *  dark pick still reads as its color instead of mud. */
  bgEndFadeColor: string;
  bgEndFadeStrength: number;
  bgEndFadeStart: number;
  /** Carry the fade through section panels, blocks, headings, rules,
   *  and dividers on the same ramp as the frame wash — panels cover
   *  most of the background, so without this the fade only shows in
   *  the gaps between them. */
  bgEndFadePanels: boolean;
  texture: string; // none | striations | mist | vignette | frost | grain | reeds | rings | grid | dots | diagonal | pinstripe | grille | hazard | sunburst | checker | bricks | scanlines | rain | blinds | snow | gingham | damask | cork | halftone | wood | waves | diamonds | stars | gears
  textureIntensity: number;
  textureColor: string;
  // Title block
  titleText: string;
  subtitleText: string;
  titleFont: string;
  titleSize: number;
  titleWeight: number;
  titleItalic: boolean;
  titleColor: string;
  titleAlign: string;
  titleSpacing: number;
  titleTransform: string;
  titleLineHeight: number;
  /** Static title treatment: none | engraved | neon | foil | chromatic. */
  titleEffect: string;
  titleEffectColor: string;
  subtitleFont: string;
  subtitleSize: number;
  subtitleWeight: number;
  subtitleColor: string;
  subtitleAlign: string;
  subtitleSpacing: number;
  subtitleTransform: string;
  subtitleLineHeight: number;
  subtitleItalic: boolean;
  // Headings
  headingFont: string;
  headingSize: number;
  headingWeight: number;
  headingItalic: boolean;
  headingTransform: string;
  headingSpacing: number;
  headingColor: string;
  headingAlign: string;
  headingLineHeight: number;
  headingMarginTop: number;
  headingMarginBottom: number;
  headingRule: string; // none | above | below | both | sides
  ruleStyle: string;
  ruleWidth: number;
  ruleColor: string;
  ruleOpacity: number;
  ruleLength: number;
  ornament: string;
  ornamentColor: string;
  headingShadowBlur: number;
  headingShadowColor: string;
  headingShadowOpacity: number;
  /** Static heading treatment: none | engraved | neon | foil | chromatic.
   *  Replaces the plain glow when set. */
  headingEffect: string;
  headingEffectColor: string;
  // Body
  bodyFont: string;
  bodySize: number;
  bodyWeight: number;
  bodyItalic: boolean;
  bodyTransform: string;
  lineHeight: number;
  bodyColor: string;
  bodyAlign: string;
  paraGap: number;
  firstLineIndent: number;
  bodyLetterSpacing: number;
  // Emphasis
  strongColor: string;
  strongWeight: number;
  strongItalic: boolean;
  emColor: string;
  emWeight: number;
  emItalic: boolean;
  linkColor: string;
  linkWeight: number;
  linkItalic: boolean;
  linkUnderline: boolean;
  /** Small-caps lead-in on each section's first paragraph. */
  firstParaLeadIn: boolean;
  /** Blockquote (> lines) treatment: bar | panel | ledger | plain. */
  blockquoteStyle: string;
  blockquoteColor: string;
  /** List marker style: disc | dash | diamond | number. */
  listStyle: string;
  listMarkerColor: string;
  dropCap: string; // none | first | each (per-section: each = on, none = off)
  dropCapSize: number;
  dropCapColor: string;
  dropCapFont: string;
  dropCapWeight: number;
  dropCapItalic: boolean;
  /** Space between the drop cap and the text beside it, px. Floored at 0
   *  when rendered so the cap never overlaps the following letters;
   *  negative values in older designs render as 0. */
  dropCapGap: number;
  /** Vertical offset of the drop cap, px. Negative raises it. */
  dropCapTop: number;
  dropCapLineHeight: number;
  // Section panels
  sectionPanel: boolean;
  panelBgColor: string;
  panelBgOpacity: number;
  panelPadding: number;
  panelBorderWidth: number;
  panelBorderStyle: string;
  panelBorderColor: string;
  panelBorderOpacity: number;
  panelRadius: number;
  panelShape: string; // rounded | clipped | torn | arch | double | none
  /** Panel surface: flat color, or a warm paper/parchment texture. */
  panelTexture: string; // none | dossier | paper | scrapbook | scanlines | glass | hard-shadow | pinstripe | rocker | double-frame | haunted | headstone | vignette | gilt-frame | stained-glass | ruled | recipe-card | grid | grille | hazard | neon | window | crt | ticket | marquee | frost | chalk | poster | noir | book-page | label | polaroid | evidence | zine | seance | brass-plate
  /** Base parchment tone the paper texture is derived from. */
  panelPaperColor: string;
  /** Slight panel tilt in degrees, -2..2. Letter-on-a-desk feel. */
  panelRotation: number;
  /** Cycle panel colors through accent1–4 by section (book-cover shelf). */
  panelCycleColors: boolean;
  /** Translucent tape strip across each panel's top edge. */
  panelTape: boolean;
  panelTapeColor: string;
  /** Default shape for chip rows set to inherit; presets use this for
   *  signature tag treatments (Dive Bar patches) without rewriting blocks. */
  chipShape: string; // square | rounded | pill | patch | neon
  /** Sign-off treatment for the section's final paragraph(s). */
  closingAlign: string; // none | right | center
  closingItalic: boolean;
  /** How many final paragraphs the closing treatment covers, 1..3. */
  closingCount: number;
  perSectionAccent: boolean;
  accent1: string;
  accent2: string;
  accent3: string;
  accent4: string;
  divider: string; // none | rule | ornament | fade | hazard | iron | taskbar | bulbs | scallop
  dividerColor: string;
  dividerWidth: number;
  dividerOpacity: number;
  dividerOrnamentSize: number;
  // Collapsible
  detailsMode: boolean;
  detailsOpen: boolean;
  summaryHint: string;
  // Banner image
  bannerUrl: string;
  bannerHeight: number;
  bannerOpacity: number;
  bannerRadius: number;
  bannerFade: boolean;
  /** whole | cover. "whole" (the default, and what designs saved
   *  before this existed get) caps the banner at bannerHeight but
   *  lets it shrink shorter in a narrow column, so the full image
   *  width always shows; "cover" always fills bannerHeight and
   *  crops the sides when the column is narrow. */
  bannerFit: string;
  /** left | center | right — where the banner sits in the column
   *  when it renders narrower than the column (in "whole" fit the
   *  max-height cap shrinks the banner's width to keep its aspect
   *  ratio, so a wide column leaves space beside it). Center is
   *  the default, including for designs saved before this existed. */
  bannerAlign: string;
  bannerPosition: string; // center | top | bottom (vertical crop focus)
  bannerFilter: string; // none | muted | mono | sepia | contrast
  captionText: string;
  captionFont: string;
  captionSize: number;
  captionWeight: number;
  captionColor: string;
  captionAlign: string;
  captionSpacing: number;
  captionTransform: string;
  captionLineHeight: number;
  captionItalic: boolean;
  // Footer
  footerText: string;
  footerFont: string;
  footerSize: number;
  footerWeight: number;
  footerColor: string;
  footerAlign: string;
  footerSpacing: number;
  footerTransform: string;
  footerLineHeight: number;
  footerItalic: boolean;
  /** Divider above the footer line: none | ornament | rule | fade.
   *  Reuses the between-sections divider's color, thickness, opacity,
   *  and ornament size. Only renders when a footer line is set. */
  footerDivider: string;
  /** Total space above the footer line, px. Designs saved before this
   *  existed seed it from sectionGap (the old hardcoded footer margin),
   *  so they render unchanged. With a footer divider, the divider sits
   *  centered inside this space. */
  footerMarginTop: number;
  // Load-in order (Export order organizer): where the banner, title,
  // subtitle, and footer sit among the sections. A slot is "after this
  // many sections" — 0 is the very top, and the footer's default 999
  // keeps it after the last section however many are added. Designs
  // saved before the organizer existed have no slots and render in
  // the classic banner → title → subtitle → sections → footer order.
  // `matterOrder` breaks ties between pieces sharing a slot.
  bannerSlot: number;
  titleSlot: number;
  subtitleSlot: number;
  footerSlot: number;
  matterOrder: string;
}

export interface FontOption {
  label: string;
  value: string;
  group: string;
}

/**
 * Font choices for every text element, grouped by how reliably they render
 * in a Janitor description:
 *
 * - "Janitor built-in": families JanitorAI itself loads, so they render for
 *   every reader with nothing to import. The editor loads these too (see
 *   index.html) so the preview matches. Noto Sans JP/KR/SC are the CJK
 *   fallbacks; they are not preloaded in the editor because their subset
 *   stylesheet is huge, so they preview through the device's own CJK face.
 * - Device fonts: common operating-system faces. They render when the
 *   reader's device has them and fall back gracefully otherwise.
 * - "Other web fonts": named faces Janitor does not load; they only render
 *   for readers whose device happens to have them, so the fallback in each
 *   stack does most of the work.
 *
 * Any other family name can still be typed in the custom-font box.
 * The first twelve entries keep their original order: defaults and presets
 * below reference them by index.
 */
export const FONTS: FontOption[] = [
  { label: "Georgia (serif)", value: "Georgia,'Times New Roman',serif", group: "Serif — device fonts" },
  { label: "Palatino (serif)", value: "'Palatino Linotype','Book Antiqua',Palatino,serif", group: "Serif — device fonts" },
  { label: "Garamond (serif)", value: "Garamond,'EB Garamond','Times New Roman',serif", group: "Serif — device fonts" },
  { label: "Times (serif)", value: "'Times New Roman',Times,serif", group: "Serif — device fonts" },
  { label: "Bookman (serif)", value: "'Bookman Old Style',Bookman,Georgia,serif", group: "Serif — device fonts" },
  { label: "Verdana (sans)", value: "Verdana,Geneva,sans-serif", group: "Sans — device fonts" },
  { label: "Trebuchet (sans)", value: "'Trebuchet MS',Verdana,sans-serif", group: "Sans — device fonts" },
  { label: "Arial / Helvetica (sans)", value: "Arial,Helvetica,sans-serif", group: "Sans — device fonts" },
  { label: "Tahoma (sans)", value: "Tahoma,Verdana,sans-serif", group: "Sans — device fonts" },
  { label: "Courier (mono)", value: "'Courier New',Courier,monospace", group: "Mono — device fonts" },
  { label: "System serif", value: "ui-serif,Georgia,serif", group: "System" },
  { label: "System sans", value: "system-ui,-apple-system,sans-serif", group: "System" },
  { label: "Berkshire Swash (script)", value: "'Berkshire Swash',cursive", group: "Janitor built-in" },
  { label: "Brush Script (script)", value: "'Brush Script MT','Segoe Script',cursive", group: "Script & display — device fonts" },
  { label: "Snell Roundhand (script)", value: "'Snell Roundhand','Apple Chancery',cursive", group: "Script & display — device fonts" },
  { label: "Lucida Handwriting (script)", value: "'Lucida Handwriting','Bradley Hand',cursive", group: "Script & display — device fonts" },
  { label: "Cinzel (display serif)", value: "Cinzel,Georgia,serif", group: "Other web fonts — may fall back" },
  { label: "Playfair Display (serif)", value: "'Playfair Display',Georgia,serif", group: "Other web fonts — may fall back" },
  { label: "Cormorant Garamond (serif)", value: "'Cormorant Garamond',Garamond,serif", group: "Other web fonts — may fall back" },
  { label: "IM Fell (antique serif)", value: "'IM Fell English',Georgia,serif", group: "Other web fonts — may fall back" },
  { label: "Unifraktur (blackletter)", value: "UnifrakturMaguntia,Georgia,serif", group: "Other web fonts — may fall back" },
  // Janitor built-ins (Berkshire Swash above is one too).
  { label: "Fraunces (editorial serif)", value: "Fraunces,Georgia,serif", group: "Janitor built-in" },
  { label: "Crimson Text (literary serif)", value: "'Crimson Text',Garamond,Georgia,serif", group: "Janitor built-in" },
  { label: "Inter (clean sans)", value: "Inter,system-ui,sans-serif", group: "Janitor built-in" },
  { label: "Poppins (geometric sans)", value: "Poppins,Verdana,sans-serif", group: "Janitor built-in" },
  { label: "Lexend (reading sans)", value: "Lexend,Verdana,sans-serif", group: "Janitor built-in" },
  { label: "Jura (futuristic sans)", value: "Jura,'Trebuchet MS',sans-serif", group: "Janitor built-in" },
  { label: "JetBrains Mono (mono)", value: "'JetBrains Mono','Courier New',monospace", group: "Janitor built-in" },
  { label: "Dancing Script (script)", value: "'Dancing Script',cursive", group: "Janitor built-in" },
  { label: "Rock Salt (handwritten)", value: "'Rock Salt',cursive", group: "Janitor built-in" },
  { label: "Monoton (neon display)", value: "Monoton,fantasy", group: "Janitor built-in" },
  { label: "VT323 (terminal)", value: "VT323,'Courier New',monospace", group: "Janitor built-in" },
  { label: "Press Start 2P (8-bit)", value: "'Press Start 2P',monospace", group: "Janitor built-in" },
  { label: "Noto Sans JP (Japanese)", value: "'Noto Sans JP',sans-serif", group: "Janitor built-in" },
  { label: "Noto Sans KR (Korean)", value: "'Noto Sans KR',sans-serif", group: "Janitor built-in" },
  { label: "Noto Sans SC (Chinese)", value: "'Noto Sans SC',sans-serif", group: "Janitor built-in" },
  // More device serifs.
  { label: "Baskerville (serif)", value: "Baskerville,'Baskerville Old Face','Hoefler Text',Garamond,serif", group: "Serif — device fonts" },
  { label: "Cambria (serif)", value: "Cambria,Georgia,serif", group: "Serif — device fonts" },
  { label: "Century Schoolbook (serif)", value: "'Century Schoolbook','Century Schoolbook L',Georgia,serif", group: "Serif — device fonts" },
  { label: "Constantia (serif)", value: "Constantia,Georgia,serif", group: "Serif — device fonts" },
  { label: "Didot / Bodoni (serif)", value: "Didot,'Bodoni MT','Playfair Display',serif", group: "Serif — device fonts" },
  { label: "Hoefler Text (serif)", value: "'Hoefler Text',Garamond,serif", group: "Serif — device fonts" },
  { label: "Iowan Old Style (serif)", value: "'Iowan Old Style',Palatino,serif", group: "Serif — device fonts" },
  { label: "Charter (serif)", value: "Charter,'Bitstream Charter',Georgia,serif", group: "Serif — device fonts" },
  // More device sans faces.
  { label: "Segoe UI (sans)", value: "'Segoe UI',system-ui,sans-serif", group: "Sans — device fonts" },
  { label: "Calibri (sans)", value: "Calibri,'Segoe UI',sans-serif", group: "Sans — device fonts" },
  { label: "Candara (sans)", value: "Candara,'Segoe UI',sans-serif", group: "Sans — device fonts" },
  { label: "Corbel (sans)", value: "Corbel,'Segoe UI',sans-serif", group: "Sans — device fonts" },
  { label: "Lucida Sans (sans)", value: "'Lucida Sans','Lucida Grande',Verdana,sans-serif", group: "Sans — device fonts" },
  { label: "Gill Sans (sans)", value: "'Gill Sans','Gill Sans MT',Calibri,sans-serif", group: "Sans — device fonts" },
  { label: "Futura (geometric sans)", value: "Futura,'Century Gothic','Trebuchet MS',sans-serif", group: "Sans — device fonts" },
  { label: "Avenir (sans)", value: "'Avenir Next',Avenir,'Segoe UI',sans-serif", group: "Sans — device fonts" },
  { label: "Optima (sans)", value: "Optima,'Segoe UI',sans-serif", group: "Sans — device fonts" },
  { label: "Franklin Gothic (sans)", value: "'Franklin Gothic Medium','Arial Narrow',Arial,sans-serif", group: "Sans — device fonts" },
  { label: "Helvetica Neue (sans)", value: "'Helvetica Neue',Helvetica,Arial,sans-serif", group: "Sans — device fonts" },
  // More device mono faces.
  { label: "Consolas (mono)", value: "Consolas,'Lucida Console',monospace", group: "Mono — device fonts" },
  { label: "Menlo / Monaco (mono)", value: "Menlo,Monaco,Consolas,monospace", group: "Mono — device fonts" },
  { label: "Andale Mono (mono)", value: "'Andale Mono',Consolas,monospace", group: "Mono — device fonts" },
  { label: "Lucida Console (mono)", value: "'Lucida Console',Monaco,monospace", group: "Mono — device fonts" },
  { label: "System mono", value: "ui-monospace,Menlo,Consolas,monospace", group: "System" },
  // More device script / display faces.
  { label: "Copperplate (display)", value: "Copperplate,'Copperplate Gothic Light',fantasy", group: "Script & display — device fonts" },
  { label: "Impact (display)", value: "Impact,'Arial Narrow Bold',sans-serif", group: "Script & display — device fonts" },
  { label: "Papyrus (display)", value: "Papyrus,fantasy", group: "Script & display — device fonts" },
  { label: "Comic Sans (casual)", value: "'Comic Sans MS','Comic Neue',cursive", group: "Script & display — device fonts" },
  { label: "Chalkboard (handwritten)", value: "'Chalkboard SE','Comic Sans MS',cursive", group: "Script & display — device fonts" },
  { label: "Marker Felt (handwritten)", value: "'Marker Felt','Comic Sans MS',cursive", group: "Script & display — device fonts" },
];

export const DEFAULT_CONFIG: Config = {
  fullWidth: false,
  maxWidth: 680,
  paddingX: 30,
  paddingY: 34,
  sectionGap: 30,
  outerMarginY: 12,
  alignCenter: true,
  shape: "torn",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "#5e8f7b",
  borderOpacity: 55,
  radius: 6,
  outlineWidth: 1,
  outlineStyle: "solid",
  outlineColor: "#c9a35c",
  outlineOffset: 6,
  shadowX: 0,
  shadowY: 18,
  shadowBlur: 42,
  shadowColor: "#000000",
  shadowOpacity: 55,
  bgType: "layered",
  bgColor1: "#101a15",
  bgColor2: "#1b2a20",
  bgColor3: "#0a0f0d",
  bgAngle: 165,
  bgOpacity: 100,
  bgEndFadeColor: "#5b0b14",
  bgEndFadeStrength: 0,
  bgEndFadeStart: 55,
  bgEndFadePanels: true,
  texture: "mist",
  textureIntensity: 45,
  textureColor: "#a8c8b4",
  titleText: "",
  subtitleText: "",
  titleFont: FONTS[0]!.value,
  titleSize: 30,
  titleWeight: 400,
  titleItalic: false,
  titleColor: "#e8e2cf",
  titleAlign: "center",
  titleSpacing: 2,
  titleTransform: "none",
  titleLineHeight: 1.25,
  titleEffect: "none",
  titleEffectColor: "#c9a35c",
  subtitleFont: FONTS[1]!.value,
  subtitleSize: 14,
  subtitleWeight: 400,
  subtitleColor: "#9db3a4",
  subtitleAlign: "center",
  subtitleSpacing: 0,
  subtitleTransform: "none",
  subtitleLineHeight: 1.75,
  subtitleItalic: true,
  headingFont: FONTS[0]!.value,
  headingSize: 21,
  headingWeight: 600,
  headingItalic: false,
  headingTransform: "none",
  headingSpacing: 1.5,
  headingColor: "#e8e2cf",
  headingAlign: "center",
  headingLineHeight: 1.3,
  headingMarginTop: 0,
  headingMarginBottom: 14,
  headingRule: "sides",
  ruleStyle: "solid",
  ruleWidth: 1,
  ruleColor: "#c9a35c",
  ruleOpacity: 60,
  ruleLength: 100,
  ornament: "❦",
  ornamentColor: "#c9a35c",
  headingShadowBlur: 12,
  headingShadowColor: "#9fd4b8",
  headingShadowOpacity: 35,
  headingEffect: "none",
  headingEffectColor: "#c9554a",
  bodyFont: FONTS[1]!.value,
  bodySize: 16,
  bodyWeight: 400,
  bodyItalic: false,
  bodyTransform: "none",
  lineHeight: 1.75,
  bodyColor: "#d8ded2",
  bodyAlign: "left",
  paraGap: 14,
  firstLineIndent: 0,
  bodyLetterSpacing: 0,
  strongColor: "#efe6c8",
  strongWeight: 700,
  strongItalic: false,
  emColor: "#b7d3c0",
  emWeight: 400,
  emItalic: true,
  linkColor: "#c9a35c",
  linkWeight: 400,
  linkItalic: false,
  linkUnderline: true,
  firstParaLeadIn: false,
  blockquoteStyle: "bar",
  blockquoteColor: "#c9a35c",
  listStyle: "disc",
  listMarkerColor: "#c9a35c",
  dropCap: "none",
  dropCapSize: 3.1,
  dropCapColor: "#c9a35c",
  dropCapFont: FONTS[0]!.value,
  dropCapWeight: 400,
  dropCapItalic: false,
  // Matches the old hardcoded 10px side / 4px top padding so existing
  // designs render the same until the spacing is deliberately changed.
  dropCapGap: 10,
  dropCapTop: 4,
  dropCapLineHeight: 0.82,
  sectionPanel: false,
  panelBgColor: "#ffffff",
  panelBgOpacity: 4,
  panelPadding: 20,
  panelBorderWidth: 1,
  panelBorderStyle: "solid",
  panelBorderColor: "#5e8f7b",
  panelBorderOpacity: 35,
  panelRadius: 8,
  panelShape: "rounded",
  panelTexture: "none",
  panelPaperColor: "#f1e0b8",
  panelRotation: 0,
  panelCycleColors: false,
  panelTape: false,
  panelTapeColor: "#d8b98a",
  chipShape: "pill",
  closingAlign: "none",
  closingItalic: true,
  closingCount: 1,
  perSectionAccent: false,
  accent1: "#c9a35c",
  accent2: "#7fb59a",
  accent3: "#a8b8d8",
  accent4: "#d8a8b8",
  divider: "ornament",
  dividerColor: "#5e8f7b",
  dividerWidth: 1,
  dividerOpacity: 100,
  dividerOrnamentSize: 15,
  detailsMode: false,
  detailsOpen: true,
  summaryHint: "",
  bannerUrl: "",
  bannerHeight: 220,
  bannerOpacity: 100,
  bannerRadius: 6,
  bannerFade: true,
  bannerFit: "whole",
  bannerAlign: "center",
  bannerPosition: "center",
  bannerFilter: "none",
  captionText: "",
  captionFont: FONTS[1]!.value,
  captionSize: 13,
  captionWeight: 400,
  captionColor: "#9db3a4",
  captionAlign: "center",
  captionSpacing: 0,
  captionTransform: "none",
  captionLineHeight: 1.75,
  captionItalic: true,
  footerText: "",
  footerFont: FONTS[1]!.value,
  footerSize: 13,
  footerWeight: 400,
  footerColor: "#8fa596",
  footerAlign: "center",
  footerSpacing: 0,
  footerTransform: "none",
  footerLineHeight: 1.75,
  footerItalic: true,
  footerDivider: "none",
  // Matches DEFAULT_CONFIG.sectionGap, the old footer top margin.
  footerMarginTop: 30,
  bannerSlot: 0,
  titleSlot: 0,
  subtitleSlot: 0,
  footerSlot: 999,
  matterOrder: "banner,title,subtitle,footer",
};

// Neutral sample text so the shared editor opens on placeholder content.
// Real work lives in each person's own saved designs, never in the code.
export const DEFAULT_SECTIONS: Section[] = [
  {
    heading: "First Section",
    body: `This is sample text so you can see how the styling treats a heading and a paragraph. Replace it with your own words in the Content tab, or paste a whole draft in through In / Out.

A blank line starts a new paragraph. **Bold** and *italic* markers are converted, and links can be written like [this](https://example.com).`,
  },
  {
    heading: "Second Section",
    body: `Add as many sections as the description needs, reorder them, and tune the frame, background, and type in the Style tab. The preview updates as you go.

When it looks right, copy the Janitor HTML from In / Out and paste it into the character description.`,
  },
];

// ---------- presets ----------
// A preset is a complete starting look, not a color swap: frame and
// background, section panel, title/subtitle/heading/body fonts and colors,
// emphasis and link colors, accent, ornament and divider style, corner
// radius, and border style all agree. Blocks inherit those same values
// (accent = rule color, block panel = panel tint over the background,
// block borders = panel border), so chip rows, warning cards, and
// collapsibles pick the look up without per-block overrides.
//
// Preset fonts are from the "Janitor built-in" group above — the
// families Janitor itself loads — paired display + readable body,
// always with generic fallbacks in the stack (Plain & Legible uses
// the system stack on purpose). Body, heading, accent-as-text, and
// emphasis colors are chosen for strong contrast on the panel they
// sit on; subtitle/caption/footer colors likewise on the frame.
// Applying a preset only replaces style values in the current working
// design: text content, section overrides, and saved designs are never
// touched, and the existing Undo restores the previous look.

/** Every style field of Config — everything except the user's own text
 *  and load-in order, which a look preset must never rearrange. */
export type PresetStyle = Omit<
  Config,
  | "titleText" | "subtitleText" | "bannerUrl" | "captionText" | "footerText" | "summaryHint"
  | "bannerSlot" | "titleSlot" | "subtitleSlot" | "footerSlot" | "matterOrder"
>;

/**
 * Preset categories, in picker order. One category per preset — the
 * picker also searches name + blurb and keeps favorites/recents, so a
 * preset that could sit in two places is still findable from either
 * direction. The editor-theme picker reuses these, since its themes
 * are derived from the same presets.
 */
export const PRESET_CATEGORIES = [
  "Dark & gothic",
  "Paper & documents",
  "Photos & scrapbook",
  "Bright & clean",
  "Color & neon",
  "Places, stages & screens",
] as const;

export type PresetCategory = (typeof PRESET_CATEGORIES)[number];

export interface Preset {
  name: string;
  category: PresetCategory;
  blurb: string;
  config: PresetStyle;
}

/** A Janitor built-in font stack, looked up by family name. */
function janitorFont(family: string): string {
  const found = FONTS.find(
    (f) => f.group === "Janitor built-in" && f.label.startsWith(family),
  );
  if (!found) throw new Error(`Not a Janitor built-in font: ${family}`);
  return found.value;
}

// The fields that carry a preset's identity. The compiler requires every
// preset to set each of these deliberately; shared structural values
// (padding, sizes, spacing) come from LOOK_BASE and can be overridden.
type PresetCore = Pick<
  PresetStyle,
  | "shape" | "borderStyle" | "borderColor" | "outlineColor" | "shadowColor"
  | "bgType" | "bgColor1" | "bgColor2" | "bgColor3" | "texture" | "textureColor"
  | "titleFont" | "titleColor" | "titleAlign"
  | "subtitleFont" | "subtitleColor" | "subtitleAlign"
  | "headingFont" | "headingColor" | "headingAlign" | "headingShadowColor"
  | "ruleColor" | "ornament" | "ornamentColor"
  | "bodyFont" | "bodyColor" | "strongColor" | "emColor" | "linkColor"
  | "dropCapFont" | "dropCapColor"
  | "panelBgColor" | "panelBorderStyle" | "panelBorderColor"
  | "accent1" | "accent2" | "accent3" | "accent4"
  | "divider" | "dividerColor" | "captionFont" | "captionColor"
  | "footerFont" | "footerColor"
>;

const LOOK_BASE: Omit<PresetStyle, keyof PresetCore> = {
  fullWidth: false,
  maxWidth: 680,
  paddingX: 28,
  paddingY: 34,
  sectionGap: 28,
  outerMarginY: 12,
  alignCenter: true,
  borderWidth: 1,
  borderOpacity: 70,
  radius: 8,
  outlineWidth: 1,
  outlineStyle: "solid",
  outlineOffset: 6,
  shadowX: 0,
  shadowY: 16,
  shadowBlur: 38,
  shadowOpacity: 45,
  bgAngle: 165,
  bgOpacity: 100,
  bgEndFadeColor: "#5b0b14",
  bgEndFadeStrength: 0,
  bgEndFadeStart: 55,
  bgEndFadePanels: true,
  textureIntensity: 35,
  titleSize: 36,
  titleWeight: 600,
  titleItalic: false,
  titleSpacing: 1,
  titleTransform: "none",
  titleLineHeight: 1.2,
  titleEffect: "none",
  titleEffectColor: "#c9a35c",
  subtitleSize: 14,
  subtitleWeight: 400,
  subtitleSpacing: 0.5,
  subtitleTransform: "none",
  subtitleLineHeight: 1.6,
  subtitleItalic: false,
  headingSize: 22,
  headingWeight: 600,
  headingItalic: false,
  headingTransform: "none",
  headingSpacing: 0.5,
  headingLineHeight: 1.3,
  headingMarginTop: 0,
  headingMarginBottom: 14,
  headingRule: "below",
  ruleStyle: "solid",
  ruleWidth: 2,
  ruleOpacity: 90,
  ruleLength: 100,
  headingShadowBlur: 0,
  headingShadowOpacity: 40,
  headingEffect: "none",
  headingEffectColor: "#c9554a",
  bodySize: 16.5,
  bodyWeight: 400,
  bodyItalic: false,
  bodyTransform: "none",
  lineHeight: 1.75,
  bodyAlign: "left",
  paraGap: 14,
  firstLineIndent: 0,
  bodyLetterSpacing: 0,
  strongWeight: 700,
  strongItalic: false,
  emWeight: 400,
  emItalic: true,
  linkWeight: 600,
  linkItalic: false,
  linkUnderline: true,
  firstParaLeadIn: false,
  blockquoteStyle: "bar",
  blockquoteColor: "#c9a35c",
  listStyle: "disc",
  listMarkerColor: "#c9a35c",
  dropCap: "none",
  dropCapSize: 3.2,
  dropCapWeight: 600,
  dropCapItalic: false,
  dropCapGap: 10,
  dropCapTop: 4,
  dropCapLineHeight: 0.85,
  sectionPanel: true,
  panelBgOpacity: 94,
  panelPadding: 22,
  panelBorderWidth: 1,
  panelBorderOpacity: 80,
  panelRadius: 8,
  panelShape: "rounded",
  panelTexture: "none",
  panelPaperColor: "#f1e0b8",
  panelRotation: 0,
  panelCycleColors: false,
  panelTape: false,
  panelTapeColor: "#d8b98a",
  chipShape: "pill",
  closingAlign: "none",
  closingItalic: true,
  closingCount: 1,
  perSectionAccent: false,
  dividerWidth: 1,
  dividerOpacity: 100,
  dividerOrnamentSize: 16,
  detailsMode: false,
  detailsOpen: true,
  bannerHeight: 220,
  bannerOpacity: 100,
  bannerRadius: 8,
  bannerFade: true,
  bannerFit: "whole",
  bannerAlign: "center",
  bannerPosition: "center",
  bannerFilter: "none",
  captionSize: 14,
  captionWeight: 400,
  captionAlign: "center",
  captionSpacing: 0,
  captionTransform: "none",
  captionLineHeight: 1.6,
  captionItalic: true,
  footerSize: 14,
  footerWeight: 400,
  footerAlign: "center",
  footerSpacing: 0.5,
  footerTransform: "none",
  footerLineHeight: 1.6,
  footerItalic: false,
  footerDivider: "none",
  // Matches LOOK_BASE.sectionGap, so presets keep the old footer spacing.
  footerMarginTop: 28,
};

function look(
  core: PresetCore & Partial<Omit<PresetStyle, keyof PresetCore>>,
): PresetStyle {
  return { ...LOOK_BASE, ...core };
}

// One list, each preset in one picker category (see
// PRESET_CATEGORIES). Every preset is composed
// around its signature moves — surface, texture, type, alignment,
// and color blocking — not only a palette. The eight original
// names (Aged Parchment … Swamp Winter) were recomposed in the
// 2026-12-27 overhaul so each one looks like what it claims;
// Retro Desktop joined then. The 2026-12-27 cross-purpose pass
// brought the profile editor's Library book, Vintermyr Winter,
// Pastel Scrapbook, Rocker, Haunted Victorian, Graveyard, and the
// four polaroid variants over as bio presets, adapted to inline
// styles (no hover, no animation); Rainy Noir was recomposed
// around venetian blinds and a streetlamp pool after its rain
// striping read as scratches. A blind screenshot-vs-name audit the
// same night (all 36, phone + desktop, shuffled and unlabeled)
// identified 33 exactly; Seance Polaroid read as a book page and
// Rocker/Haunted Circus swapped, so Seance gained moon ornaments,
// a starfield, and caption-scrawl headings, Rocker moved to
// halftone/denim/hazard/lightning, and Circus kept the ticket,
// sunburst, and marquee bulbs to itself. Recipe Box (2026-12-28,
// after that audit) adds a baking theme: gingham tablecloth frame,
// parchment recipe-card panels, handwritten headings. Applying a preset only replaces
// style values: text, section overrides, and saved designs are
// never touched, and Undo restores the previous look.
const ALL_PRESETS: Preset[] = [
  {
    name: "Dark Green Case File",
    category: "Paper & documents",
    blurb: "Cream dossier folders on deep green: tab, red margin rule, file lines, stamp ring, mono headings.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#d8cfae", outlineColor: "#d8cfae",
      shadowColor: "#000000", bgType: "linear", bgColor1: "#12241a", bgColor2: "#18301f", bgColor3: "#0c1a11",
      texture: "striations", textureColor: "#d8cfae", titleFont: janitorFont("Fraunces"), titleColor: "#f2ead6",
      titleAlign: "left", subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#e8c9b8",
      subtitleAlign: "left", headingFont: janitorFont("JetBrains Mono"), headingColor: "#1d3325",
      headingAlign: "left", headingShadowColor: "#1d3325", ruleColor: "#a62b1f", ornament: "",
      ornamentColor: "#a62b1f", bodyFont: janitorFont("Lexend"), bodyColor: "#26332a", strongColor: "#14241a",
      emColor: "#6b4a1f", linkColor: "#8c241a", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#a62b1f",
      panelBgColor: "#f2ead6", panelBorderStyle: "solid", panelBorderColor: "#b9a97e", accent1: "#a62b1f",
      accent2: "#2e5c40", accent3: "#7d5a10", accent4: "#33566e", divider: "rule", dividerColor: "#a62b1f",
      captionFont: janitorFont("Lexend"), captionColor: "#d9e2d4", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#d9e2d4", radius: 4, borderOpacity: 55, shadowOpacity: 50, bgAngle: 175, textureIntensity: 14,
      maxWidth: 660, paddingX: 24, paddingY: 30, sectionGap: 22, titleSize: 34, titleWeight: 600, subtitleSize: 13,
      subtitleSpacing: 2, subtitleTransform: "uppercase", headingSize: 18, headingWeight: 700,
      headingTransform: "uppercase", headingSpacing: 1.5, headingMarginBottom: 14, ruleWidth: 2, bodySize: 16.5,
      lineHeight: 1.7, panelBgOpacity: 97, panelPadding: 22, panelBorderOpacity: 90, panelRadius: 3,
      panelTexture: "dossier", chipShape: "square", dividerWidth: 2, dividerOpacity: 90, footerSize: 13,
      footerSpacing: 1.5, footerTransform: "uppercase",
    }),
  },
  {
    name: "Deep Purple & Teal",
    category: "Color & neon",
    blurb: "Open poster layout, no panels: huge geometric title, a different accent heading per section, teal tick rules.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#2f7f7a", outlineColor: "#2f7f7a",
      shadowColor: "#000000", bgType: "layered", bgColor1: "#1d1233", bgColor2: "#2e1c52", bgColor3: "#120a22",
      texture: "mist", textureColor: "#35c4b5", titleFont: janitorFont("Poppins"), titleColor: "#ffffff",
      titleAlign: "left", subtitleFont: janitorFont("Inter"), subtitleColor: "#8fe8da", subtitleAlign: "left",
      headingFont: janitorFont("Poppins"), headingColor: "#35c4b5", headingAlign: "left",
      headingShadowColor: "#35c4b5", ruleColor: "#35c4b5", ornament: "", ornamentColor: "#35c4b5",
      bodyFont: janitorFont("Inter"), bodyColor: "#e6def7", strongColor: "#ffffff", emColor: "#7fe3d4",
      linkColor: "#7fe3d4", dropCapFont: janitorFont("Poppins"), dropCapColor: "#35c4b5", panelBgColor: "#2a1b47",
      panelBorderStyle: "solid", panelBorderColor: "#2f7f7a", accent1: "#35c4b5", accent2: "#c4aef5",
      accent3: "#f0a6c8", accent4: "#e8c877", divider: "fade", dividerColor: "#35c4b5",
      captionFont: janitorFont("Inter"), captionColor: "#cdbcf2", footerFont: janitorFont("Inter"),
      footerColor: "#cdbcf2", radius: 14, borderOpacity: 65, shadowOpacity: 55, textureIntensity: 42, maxWidth: 720,
      paddingX: 36, paddingY: 42, sectionGap: 34, titleSize: 44, titleWeight: 700, titleSpacing: 0,
      titleLineHeight: 1.12, subtitleSize: 13.5, subtitleWeight: 600, subtitleSpacing: 2.5,
      subtitleTransform: "uppercase", headingSize: 26, headingWeight: 700, headingSpacing: 0,
      headingMarginBottom: 16, ruleWidth: 4, ruleLength: 16, bodySize: 17, lineHeight: 1.75, sectionPanel: false,
      perSectionAccent: true, chipShape: "pill", dividerWidth: 2, footerSpacing: 1,
    }),
  },
  {
    name: "Plum Neon Glow",
    category: "Color & neon",
    blurb: "Neon tube panels and sign-letter headings glowing pink over plum, star field behind, neon chips.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#ff4fc3", outlineColor: "#b04a8a",
      shadowColor: "#ff4fc3", bgType: "layered", bgColor1: "#1c0a1e", bgColor2: "#2c1030", bgColor3: "#100514",
      texture: "stars", textureColor: "#ffd7f2", titleFont: janitorFont("Monoton"), titleColor: "#ffe3f6",
      titleAlign: "center", subtitleFont: janitorFont("Jura"), subtitleColor: "#f3c6e8", subtitleAlign: "center",
      headingFont: janitorFont("Monoton"), headingColor: "#ffd7f2", headingAlign: "center",
      headingShadowColor: "#ff4fc3", ruleColor: "#ff7ad9", ornament: "\u2727", ornamentColor: "#ff7ad9",
      bodyFont: janitorFont("Lexend"), bodyColor: "#f6e3f1", strongColor: "#ffffff", emColor: "#ffb3e2",
      linkColor: "#8ef2ff", dropCapFont: janitorFont("Monoton"), dropCapColor: "#ff7ad9", panelBgColor: "#240a2a",
      panelBorderStyle: "solid", panelBorderColor: "#ff4fc3", accent1: "#ff7ad9", accent2: "#6fe8ff",
      accent3: "#c49aff", accent4: "#ffb38a", divider: "bulbs", dividerColor: "#ff4fc3",
      captionFont: janitorFont("Lexend"), captionColor: "#f3c6e8", footerFont: janitorFont("Jura"),
      footerColor: "#f3c6e8", radius: 18, borderWidth: 2, borderOpacity: 80, shadowOpacity: 30, shadowBlur: 40,
      shadowY: 8, textureIntensity: 55, paddingX: 26, sectionGap: 30, titleSize: 32, titleWeight: 400,
      titleSpacing: 1, titleEffect: "neon", titleEffectColor: "#ff2fb3", subtitleSize: 14, subtitleWeight: 600,
      subtitleSpacing: 3, subtitleTransform: "uppercase", headingSize: 21, headingWeight: 400, headingSpacing: 1,
      headingRule: "sides", headingMarginBottom: 16, headingEffect: "neon", headingEffectColor: "#ff2fb3",
      ruleWidth: 1, bodySize: 16.5, panelBgOpacity: 94, panelPadding: 24, panelBorderWidth: 1,
      panelBorderOpacity: 95, panelRadius: 16, panelTexture: "neon", chipShape: "neon", footerSpacing: 2,
      footerTransform: "uppercase", footerSize: 13.5,
    }),
  },
  {
    name: "Municipal Slate & Orange",
    category: "Color & neon",
    blurb: "Chalkboard slate panels with dashed chalk edges, stencil-caps headings, orange paint-line rules.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#8fa0ad", outlineColor: "#8fa0ad",
      shadowColor: "#000000", bgType: "linear", bgColor1: "#232a31", bgColor2: "#2a333c", bgColor3: "#1a2026",
      texture: "grid", textureColor: "#8fa0ad", titleFont: janitorFont("Jura"), titleColor: "#ffffff",
      titleAlign: "left", subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#ffb26b",
      subtitleAlign: "left", headingFont: janitorFont("Jura"), headingColor: "#f4f6f7", headingAlign: "left",
      headingShadowColor: "#f4f6f7", ruleColor: "#ffa04f", ornament: "", ornamentColor: "#ffa04f",
      bodyFont: janitorFont("Inter"), bodyColor: "#e8edf0", strongColor: "#ffffff", emColor: "#ffc38a",
      linkColor: "#ffb26b", dropCapFont: janitorFont("Jura"), dropCapColor: "#ffa04f", panelBgColor: "#2e383f",
      panelBorderStyle: "solid", panelBorderColor: "#ffa04f", accent1: "#ffa04f", accent2: "#8fc7e8",
      accent3: "#9adbb5", accent4: "#f2d06b", divider: "rule", dividerColor: "#ffa04f",
      captionFont: janitorFont("Inter"), captionColor: "#c3ced6", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#c3ced6", radius: 2, borderWidth: 2, borderOpacity: 70, shadowOpacity: 40, shadowBlur: 24,
      shadowY: 10, bgAngle: 180, textureIntensity: 30, paddingX: 24, sectionGap: 22, titleSize: 32, titleWeight: 700,
      titleSpacing: 2, titleTransform: "uppercase", subtitleSize: 13.5, subtitleSpacing: 2,
      subtitleTransform: "uppercase", headingSize: 20, headingWeight: 700, headingTransform: "uppercase",
      headingSpacing: 2, headingMarginBottom: 14, ruleWidth: 3, bodySize: 16.5, panelBgOpacity: 100,
      panelPadding: 22, panelBorderWidth: 2, panelBorderOpacity: 90, panelRadius: 2, panelTexture: "chalk",
      chipShape: "square", dividerWidth: 3, dividerOpacity: 90, footerSize: 13.5, footerSpacing: 1.5,
      footerTransform: "uppercase",
    }),
  },
  {
    name: "Indigo & Gold Poster",
    category: "Color & neon",
    blurb: "Sunburst rays behind foil poster type, centered everything, gold-ringed poster panels.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#c9a35c", outlineColor: "#8a6f35", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#171a3d", bgColor2: "#262a66", bgColor3: "#0f1129", texture: "sunburst",
      textureColor: "#dcb877", titleFont: janitorFont("Fraunces"), titleColor: "#f7ecc4", titleAlign: "center",
      subtitleFont: janitorFont("Poppins"), subtitleColor: "#d8d2f2", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#f3e5bb", headingAlign: "center",
      headingShadowColor: "#dcb877", ruleColor: "#dcb877", ornament: "\u2726", ornamentColor: "#dcb877",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#ece7d8", strongColor: "#fff6d8", emColor: "#e8cf8f",
      linkColor: "#e8cf8f", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#dcb877", panelBgColor: "#1e2050",
      panelBorderStyle: "solid", panelBorderColor: "#c9a35c", accent1: "#dcb877", accent2: "#f0a58a",
      accent3: "#8fd8cf", accent4: "#c0b2f2", divider: "ornament", dividerColor: "#dcb877",
      captionFont: janitorFont("Crimson Text"), captionColor: "#d8d2f2", footerFont: janitorFont("Poppins"),
      footerColor: "#d8d2f2", radius: 6, borderOpacity: 85, outlineWidth: 1, outlineOffset: 7, shadowOpacity: 55,
      textureIntensity: 48, maxWidth: 620, paddingX: 30, paddingY: 42, sectionGap: 30, titleSize: 36,
      titleWeight: 700, titleSpacing: 2, titleTransform: "uppercase", titleEffect: "foil",
      titleEffectColor: "#dcb877", subtitleSize: 13.5, subtitleWeight: 600, subtitleSpacing: 3.5,
      subtitleTransform: "uppercase", headingSize: 23, headingWeight: 700, headingTransform: "uppercase",
      headingSpacing: 2, headingRule: "sides", headingMarginBottom: 16, ruleWidth: 1, bodySize: 17.5,
      lineHeight: 1.7, bodyAlign: "center", dropCap: "first", panelBgOpacity: 95, panelPadding: 26,
      panelBorderOpacity: 80, panelRadius: 6, panelTexture: "poster", chipShape: "pill", dividerOrnamentSize: 16,
      footerSize: 13.5, footerSpacing: 2.5, footerTransform: "uppercase",
    }),
  },
  {
    name: "Cream Paper Letter",
    category: "Paper & documents",
    blurb: "Taped scrapbook sheets on a cream desk, script headings, indented justified letter text.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#b49b6a", outlineColor: "#b49b6a",
      shadowColor: "#8a6a3a", bgType: "linear", bgColor1: "#f6f0df", bgColor2: "#f1e7cf", bgColor3: "#e9dcbc",
      texture: "grain", textureColor: "#b49b6a", titleFont: janitorFont("Dancing Script"), titleColor: "#5a3d1e",
      titleAlign: "left", subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#6b5636", subtitleAlign: "left",
      headingFont: janitorFont("Dancing Script"), headingColor: "#5a3d1e", headingAlign: "left",
      headingShadowColor: "#5a3d1e", ruleColor: "#9c3d2e", ornament: "\u2766", ornamentColor: "#9c3d2e",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#3a3126", strongColor: "#2a1f12", emColor: "#7a4a26",
      linkColor: "#8a4b1f", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#9c3d2e", panelBgColor: "#fdf8ec",
      panelBorderStyle: "solid", panelBorderColor: "#d8c49a", accent1: "#9c3d2e", accent2: "#5f6b2f",
      accent3: "#7a4460", accent4: "#44586e", divider: "ornament", dividerColor: "#9c3d2e",
      captionFont: janitorFont("Crimson Text"), captionColor: "#6b5636", footerFont: janitorFont("Crimson Text"),
      footerColor: "#6b5636", radius: 3, borderOpacity: 80, shadowOpacity: 35, bgAngle: 180, textureIntensity: 30,
      maxWidth: 640, paddingX: 26, sectionGap: 30, titleSize: 40, titleWeight: 600, subtitleSize: 15.5,
      subtitleItalic: true, headingSize: 29, headingWeight: 600, headingMarginBottom: 10, ruleStyle: "double",
      ruleWidth: 3, ruleLength: 34, bodySize: 17.5, lineHeight: 1.8, bodyAlign: "justify", paraGap: 10,
      firstLineIndent: 1.2, dropCap: "first", panelBgOpacity: 96, panelPadding: 26, panelBorderOpacity: 90,
      panelRadius: 3, panelTexture: "scrapbook", panelTape: true, panelRotation: -0.6, chipShape: "pill",
      dividerOrnamentSize: 16, footerSize: 14.5, footerItalic: true,
    }),
  },
  {
    name: "Soft Rose Romance",
    category: "Bright & clean",
    blurb: "Blush arch, swash headings, scalloped divider, drop cap \u2014 soft, not faint.",
    config: look({
      shape: "arch", borderStyle: "solid", borderColor: "#d88aa4", outlineColor: "#d88aa4", shadowColor: "#b06a84",
      bgType: "linear", bgColor1: "#f9e8ea", bgColor2: "#f6dde1", bgColor3: "#f0ccd3", texture: "mist",
      textureColor: "#ffffff", titleFont: janitorFont("Berkshire Swash"), titleColor: "#7a2f4a",
      titleAlign: "center", subtitleFont: janitorFont("Dancing Script"), subtitleColor: "#8a4662",
      subtitleAlign: "center", headingFont: janitorFont("Berkshire Swash"), headingColor: "#7a2f4a",
      headingAlign: "center", headingShadowColor: "#d88aa4", ruleColor: "#b03a5e", ornament: "\u2766",
      ornamentColor: "#b03a5e", bodyFont: janitorFont("Crimson Text"), bodyColor: "#4f3540", strongColor: "#5e1f38",
      emColor: "#9c4a68", linkColor: "#9c2f52", dropCapFont: janitorFont("Berkshire Swash"), dropCapColor: "#b03a5e",
      panelBgColor: "#fff7f8", panelBorderStyle: "solid", panelBorderColor: "#e3b3c2", accent1: "#b03a5e",
      accent2: "#8a5a8e", accent3: "#5f7350", accent4: "#4f6a8a", divider: "scallop", dividerColor: "#d88aa4",
      captionFont: janitorFont("Crimson Text"), captionColor: "#7a4a5c", footerFont: janitorFont("Crimson Text"),
      footerColor: "#7a4a5c", radius: 12, borderOpacity: 75, shadowOpacity: 35, bgAngle: 180, textureIntensity: 55,
      paddingY: 40, sectionGap: 28, titleSize: 38, titleWeight: 400, subtitleSize: 20, subtitleWeight: 600,
      headingSize: 25, headingWeight: 400, headingRule: "sides", headingMarginBottom: 16, ruleWidth: 1,
      bodySize: 17.5, lineHeight: 1.8, dropCap: "first", panelBgOpacity: 95, panelPadding: 26,
      panelBorderOpacity: 90, panelRadius: 18, chipShape: "pill", footerSize: 14.5, footerItalic: true,
    }),
  },
  {
    name: "Gothic Bone & Gold",
    category: "Dark & gothic",
    blurb: "Steampunk brass: riveted plate panels, gear-train frame, gear ornaments, bone text, drop caps in every section.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#b08d4f", outlineColor: "#7a5c2e", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#171008", bgColor2: "#2a1c0c", bgColor3: "#0d0805", texture: "gears",
      textureColor: "#c9a35c", titleFont: janitorFont("Fraunces"), titleColor: "#f2e8d2", titleAlign: "center",
      subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#d8bd8a", subtitleAlign: "center",
      headingFont: janitorFont("Jura"), headingColor: "#f0dfba", headingAlign: "center",
      headingShadowColor: "#c9a35c", ruleColor: "#b08d4f", ornament: "\u2699\ufe0e", ornamentColor: "#c9a35c",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#e8dcc2", strongColor: "#fff8e6", emColor: "#d3b57e",
      linkColor: "#e8c37a", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#c9a35c", panelBgColor: "#241a10",
      panelBorderStyle: "solid", panelBorderColor: "#b08d4f", accent1: "#c9a35c", accent2: "#c97b4a",
      accent3: "#7fa08a", accent4: "#d8c9a3", divider: "ornament", dividerColor: "#c9a35c",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#d8bd8a", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#d8bd8a", radius: 3, borderWidth: 2, borderOpacity: 90, outlineWidth: 2, outlineOffset: 7,
      shadowOpacity: 65, textureIntensity: 62, paddingY: 40, sectionGap: 30, titleSize: 34, titleWeight: 700,
      titleSpacing: 2.5, titleTransform: "uppercase", titleEffect: "engraved", subtitleSize: 13.5,
      subtitleSpacing: 2, subtitleTransform: "uppercase", headingSize: 21, headingWeight: 700,
      headingTransform: "uppercase", headingSpacing: 3, headingRule: "sides", headingMarginBottom: 16,
      headingShadowBlur: 8, headingShadowOpacity: 28, ruleWidth: 2, bodySize: 17.5, lineHeight: 1.8,
      dropCap: "each", dropCapSize: 3.4, panelBgOpacity: 97, panelPadding: 28, panelBorderWidth: 2,
      panelBorderOpacity: 92, panelRadius: 5, panelTexture: "brass-plate", chipShape: "square",
      dividerOrnamentSize: 20, footerSize: 12.5, footerSpacing: 2, footerTransform: "uppercase",
    }),
  },
  {
    name: "Clean Minimal Light",
    category: "Bright & clean",
    blurb: "White panels with a hard offset shadow, plain Inter, one blue accent. Nothing between reader and words.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#d4d8dc", outlineColor: "#d4d8dc",
      shadowColor: "#3d4754", bgType: "solid", bgColor1: "#f7f7f5", bgColor2: "#f7f7f5", bgColor3: "#f7f7f5",
      texture: "none", textureColor: "#d4d8dc", titleFont: janitorFont("Inter"), titleColor: "#1c1e21",
      titleAlign: "left", subtitleFont: janitorFont("Inter"), subtitleColor: "#4c5560", subtitleAlign: "left",
      headingFont: janitorFont("Inter"), headingColor: "#1c1e21", headingAlign: "left",
      headingShadowColor: "#1c1e21", ruleColor: "#1f5fa8", ornament: "", ornamentColor: "#1f5fa8",
      bodyFont: janitorFont("Inter"), bodyColor: "#2b2f36", strongColor: "#111418", emColor: "#3d4754",
      linkColor: "#1f5fa8", dropCapFont: janitorFont("Inter"), dropCapColor: "#1f5fa8", panelBgColor: "#ffffff",
      panelBorderStyle: "solid", panelBorderColor: "#c9ced4", accent1: "#1f5fa8", accent2: "#0f766e",
      accent3: "#6d28a8", accent4: "#a84a08", divider: "rule", dividerColor: "#9aa4ae",
      captionFont: janitorFont("Inter"), captionColor: "#4c5560", footerFont: janitorFont("Inter"),
      footerColor: "#4c5560", radius: 10, borderOpacity: 100, shadowOpacity: 18, shadowBlur: 24, shadowY: 8,
      textureIntensity: 0, maxWidth: 720, paddingX: 34, paddingY: 38, sectionGap: 28, titleSize: 36,
      titleWeight: 700, titleSpacing: -0.5, subtitleSize: 15, headingSize: 22, headingWeight: 700,
      headingSpacing: -0.3, headingMarginBottom: 14, ruleWidth: 3, ruleLength: 12, bodySize: 16.5, lineHeight: 1.75,
      panelBgOpacity: 100, panelPadding: 24, panelBorderOpacity: 100, panelRadius: 10, panelTexture: "hard-shadow",
      chipShape: "pill", dividerWidth: 1,
    }),
  },
  {
    name: "Dark Terminal Mono",
    category: "Places, stages & screens",
    blurb: "CRT screen panels with scanlines and phosphor glow, VT323 sign type, mono body, square chips.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#2e5c34", outlineColor: "#2e5c34",
      shadowColor: "#57d977", bgType: "solid", bgColor1: "#0a0f0a", bgColor2: "#0d140d", bgColor3: "#070a07",
      texture: "scanlines", textureColor: "#57d977", titleFont: janitorFont("VT323"), titleColor: "#d8ffde",
      titleAlign: "left", subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#9fd8ab",
      subtitleAlign: "left", headingFont: janitorFont("VT323"), headingColor: "#b6f2c0", headingAlign: "left",
      headingShadowColor: "#57d977", ruleColor: "#57d977", ornament: "\u25c6", ornamentColor: "#57d977",
      bodyFont: janitorFont("JetBrains Mono"), bodyColor: "#dcefe0", strongColor: "#ffffff", emColor: "#8fe3a8",
      linkColor: "#7fe0ff", dropCapFont: janitorFont("VT323"), dropCapColor: "#57d977", panelBgColor: "#0e1a0e",
      panelBorderStyle: "solid", panelBorderColor: "#57d977", accent1: "#57d977", accent2: "#f2c66d",
      accent3: "#7fe0ff", accent4: "#f0a6d8", divider: "rule", dividerColor: "#57d977",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#9fd8ab", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#9fd8ab", radius: 4, borderOpacity: 90, shadowOpacity: 16, shadowBlur: 34, shadowY: 8,
      textureIntensity: 70, paddingX: 24, sectionGap: 26, titleSize: 42, titleWeight: 400, titleSpacing: 1,
      titleTransform: "uppercase", titleEffect: "neon", titleEffectColor: "#2fae4e", subtitleSize: 13,
      subtitleSpacing: 2, subtitleTransform: "uppercase", headingSize: 27, headingWeight: 400,
      headingTransform: "uppercase", headingSpacing: 1.5, headingMarginBottom: 14, headingShadowBlur: 10,
      headingShadowOpacity: 45, ruleStyle: "dashed", ruleWidth: 2, bodySize: 15.5, lineHeight: 1.7,
      panelBgOpacity: 97, panelPadding: 22, panelBorderOpacity: 85, panelRadius: 4, panelTexture: "crt",
      chipShape: "square", dividerWidth: 1, dividerOpacity: 70, footerSize: 13, footerSpacing: 1.5,
      footerTransform: "uppercase",
    }),
  },
  {
    name: "Dive Bar Jukebox",
    category: "Places, stages & screens",
    blurb: "Brick wall behind neon-sign type, denim-stitched panels, marquee bulbs between sections, patch tags.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#8c2f2f", outlineColor: "#8c2f2f",
      shadowColor: "#000000", bgType: "linear", bgColor1: "#1a1214", bgColor2: "#24171b", bgColor3: "#120c0e",
      texture: "bricks", textureColor: "#a85a4a", titleFont: janitorFont("Monoton"), titleColor: "#ffe3b3",
      titleAlign: "center", subtitleFont: janitorFont("Jura"), subtitleColor: "#e8cdb0", subtitleAlign: "center",
      headingFont: janitorFont("Monoton"), headingColor: "#ffd9a0", headingAlign: "left",
      headingShadowColor: "#e0443a", ruleColor: "#8c2f2f", ornament: "\u2726", ornamentColor: "#e0a458",
      bodyFont: janitorFont("Lexend"), bodyColor: "#ece0d2", strongColor: "#ffd9a0", emColor: "#e8b4a0",
      linkColor: "#f0b46a", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#e0a458", panelBgColor: "#21181c",
      panelBorderStyle: "solid", panelBorderColor: "#a03a34", accent1: "#e0a458", accent2: "#e07856",
      accent3: "#d8b98a", accent4: "#c9554a", divider: "bulbs", dividerColor: "#e0a458",
      captionFont: janitorFont("Lexend"), captionColor: "#dcc4ac", footerFont: janitorFont("Jura"),
      footerColor: "#dcc4ac", radius: 10, borderOpacity: 85, shadowOpacity: 60, bgAngle: 180, textureIntensity: 42,
      paddingX: 26, sectionGap: 28, titleSize: 34, titleWeight: 400, titleSpacing: 1, titleEffect: "neon",
      titleEffectColor: "#e0443a", subtitleSize: 13.5, subtitleSpacing: 3, subtitleTransform: "uppercase",
      headingSize: 21, headingWeight: 400, headingSpacing: 1.5, headingEffect: "neon", headingEffectColor: "#c93a32",
      ruleStyle: "double", ruleWidth: 3, bodySize: 16.5, lineHeight: 1.7, panelBgOpacity: 96, panelPadding: 22,
      panelBorderOpacity: 90, panelRadius: 6, panelTexture: "rocker", chipShape: "patch", footerSpacing: 2,
      footerTransform: "uppercase", bannerFilter: "muted",
    }),
  },
  {
    name: "Apothecary Shelf",
    category: "Places, stages & screens",
    blurb: "Gilt-framed book panels cycling leather colors on a shelf, foil headings, drop caps.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#b08d4f", outlineColor: "#8a6a34", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#1c1710", bgColor2: "#2a2013", bgColor3: "#120e08", texture: "vignette",
      textureColor: "#000000", titleFont: janitorFont("Fraunces"), titleColor: "#ecd9ac", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#d8c49a", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#ecd9ac", headingAlign: "center",
      headingShadowColor: "#b08d4f", ruleColor: "#b08d4f", ornament: "\u2766", ornamentColor: "#c9a35c",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#e9dfc9", strongColor: "#f7ecd2", emColor: "#d8c49a",
      linkColor: "#e0bc76", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#c9a35c", panelBgColor: "#33241a",
      panelBorderStyle: "solid", panelBorderColor: "#c9a35c", accent1: "#4a2c20", accent2: "#2e4034",
      accent3: "#2c3448", accent4: "#472634", divider: "ornament", dividerColor: "#b08d4f",
      captionFont: janitorFont("Crimson Text"), captionColor: "#d8c49a", footerFont: janitorFont("Crimson Text"),
      footerColor: "#d8c49a", radius: 6, borderOpacity: 80, outlineWidth: 1, outlineOffset: 6, shadowOpacity: 55,
      bgAngle: 170, textureIntensity: 65, maxWidth: 640, sectionGap: 18, titleSize: 34, titleWeight: 600,
      titleSpacing: 1.5, titleTransform: "uppercase", titleEffect: "foil", titleEffectColor: "#c9a35c",
      subtitleSize: 15, subtitleItalic: true, headingSize: 20, headingWeight: 600, headingTransform: "uppercase",
      headingSpacing: 2, headingRule: "sides", headingEffect: "foil", headingEffectColor: "#c9a35c", ruleWidth: 1,
      bodySize: 17, lineHeight: 1.75, dropCap: "each", panelBgOpacity: 96, panelPadding: 24, panelBorderOpacity: 85,
      panelRadius: 4, panelTexture: "gilt-frame", panelCycleColors: true, chipShape: "pill", footerItalic: true,
      bannerFilter: "sepia",
    }),
  },
  {
    name: "Found Footage",
    category: "Places, stages & screens",
    blurb: "Camcorder CRT panels, split-shadow headings, hazard dividers, sharp corners. No blinking REC \u2014 inline can't animate.",
    config: look({
      shape: "none", borderStyle: "solid", borderColor: "#5a6e5e", outlineColor: "#5a6e5e", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#0e120e", bgColor2: "#141a14", bgColor3: "#090c09", texture: "scanlines",
      textureColor: "#9fc4a8", titleFont: janitorFont("VT323"), titleColor: "#d9ecd9", titleAlign: "left",
      subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#b9d4ba", subtitleAlign: "left",
      headingFont: janitorFont("JetBrains Mono"), headingColor: "#cfe6cf", headingAlign: "left",
      headingShadowColor: "#9fc4a8", ruleColor: "#7d9a80", ornament: "", ornamentColor: "#b03a32",
      bodyFont: janitorFont("JetBrains Mono"), bodyColor: "#d3e2d3", strongColor: "#f0f7ee", emColor: "#a8c8ae",
      linkColor: "#e0a458", dropCapFont: janitorFont("VT323"), dropCapColor: "#b03a32", panelBgColor: "#131913",
      panelBorderStyle: "solid", panelBorderColor: "#5a6e5e", accent1: "#b03a32", accent2: "#9fc4a8",
      accent3: "#e0a458", accent4: "#8fb8c8", divider: "hazard", dividerColor: "#c9a35c",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#b9d4ba", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#b9d4ba", radius: 0, borderOpacity: 70, shadowOpacity: 65, bgAngle: 180, textureIntensity: 80,
      paddingX: 24, sectionGap: 26, titleSize: 42, titleWeight: 400, titleSpacing: 2, titleTransform: "uppercase",
      titleEffect: "chromatic", titleEffectColor: "#b03a32", subtitleSize: 13, subtitleSpacing: 2.5,
      subtitleTransform: "uppercase", headingSize: 17, headingWeight: 700, headingTransform: "uppercase",
      headingSpacing: 2, headingEffect: "chromatic", headingEffectColor: "#a8322c", ruleWidth: 1, bodySize: 15.5,
      lineHeight: 1.7, panelBgOpacity: 97, panelPadding: 20, panelBorderOpacity: 85, panelRadius: 0,
      panelShape: "none", panelTexture: "crt", chipShape: "square", dividerWidth: 2, footerSize: 13,
      footerSpacing: 2, footerTransform: "uppercase", bannerFilter: "mono",
    }),
  },
  {
    name: "Rainy Noir",
    category: "Dark & gothic",
    blurb: "Venetian-blind shadows over asphalt slate, one amber streetlamp pool per panel, italic serif headings in lamplight. No rain stripes, no tilt.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#8fa0b3", outlineColor: "#8fa0b3",
      shadowColor: "#000000", bgType: "linear", bgColor1: "#181d24", bgColor2: "#232c38", bgColor3: "#10141a",
      texture: "blinds", textureColor: "#06090d", titleFont: janitorFont("Fraunces"), titleColor: "#f0d9ae",
      titleAlign: "left", subtitleFont: janitorFont("Inter"), subtitleColor: "#aeb9c6", subtitleAlign: "left",
      headingFont: janitorFont("Fraunces"), headingColor: "#f0d9ae", headingAlign: "left",
      headingShadowColor: "#f0b35c", ruleColor: "#f0b35c", ornament: "\u2014", ornamentColor: "#f0b35c",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#e2e6ea", strongColor: "#ffffff", emColor: "#c4d0dc",
      linkColor: "#f0b35c", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#f0b35c", panelBgColor: "#232b36",
      panelBorderStyle: "solid", panelBorderColor: "#f0b35c", accent1: "#f0b35c", accent2: "#8fa0b3",
      accent3: "#aeb9c6", accent4: "#c98a7a", divider: "fade", dividerColor: "#f0b35c",
      captionFont: janitorFont("Inter"), captionColor: "#aeb9c6", footerFont: janitorFont("Inter"),
      footerColor: "#aeb9c6", radius: 6, borderOpacity: 55, shadowOpacity: 62, bgAngle: 175, textureIntensity: 80,
      paddingX: 26, sectionGap: 28, titleSize: 38, titleWeight: 600, titleItalic: true, titleSpacing: 0.5,
      titleEffect: "neon", titleEffectColor: "#b97a1e", subtitleSize: 13, subtitleSpacing: 2.5,
      subtitleTransform: "uppercase", headingSize: 22, headingWeight: 600, headingItalic: true,
      headingSpacing: 0.5, headingMarginBottom: 12, ruleWidth: 2, ruleLength: 22, bodySize: 17.5,
      lineHeight: 1.78, dropCap: "first", panelBgOpacity: 97, panelPadding: 24, panelBorderWidth: 1,
      panelBorderOpacity: 45, panelRadius: 6, panelTexture: "noir", chipShape: "square", dividerWidth: 2,
      footerSpacing: 2, footerTransform: "uppercase", bannerFilter: "mono",
    }),
  },
  {
    name: "Haunted Circus",
    category: "Places, stages & screens",
    blurb: "Cream ticket-stub panels with perforated edges on a sunburst tent wall, star ornaments, swash headings, marquee bulbs.",
    config: look({
      shape: "clipped", borderStyle: "solid", borderColor: "#a03a34", outlineColor: "#a03a34",
      shadowColor: "#000000", bgType: "linear", bgColor1: "#221016", bgColor2: "#30161e", bgColor3: "#160a0e",
      texture: "sunburst", textureColor: "#d96a5a", titleFont: janitorFont("Berkshire Swash"), titleColor: "#f2d9a8",
      titleAlign: "center", subtitleFont: janitorFont("Jura"), subtitleColor: "#e8cdb0", subtitleAlign: "center",
      headingFont: janitorFont("Berkshire Swash"), headingColor: "#8c2f2f", headingAlign: "left",
      headingShadowColor: "#a03a34", ruleColor: "#a03a34", ornament: "★", ornamentColor: "#a03a34",
      bodyFont: janitorFont("Lexend"), bodyColor: "#3a2420", strongColor: "#5e1f1a", emColor: "#7a3a30",
      linkColor: "#8c2f2f", dropCapFont: janitorFont("Berkshire Swash"), dropCapColor: "#a03a34",
      panelBgColor: "#f0dfbc", panelBorderStyle: "solid", panelBorderColor: "#a03a34", accent1: "#a03a34",
      accent2: "#8a6a1f", accent3: "#2e5c4a", accent4: "#44586e", divider: "bulbs", dividerColor: "#e0a458",
      captionFont: janitorFont("Lexend"), captionColor: "#e0cbb2", footerFont: janitorFont("Jura"),
      footerColor: "#e0cbb2", radius: 10, borderOpacity: 85, shadowOpacity: 60, bgAngle: 180, textureIntensity: 55,
      paddingX: 26, sectionGap: 28, titleSize: 38, titleWeight: 400, titleSpacing: 0.5, titleEffect: "foil",
      titleEffectColor: "#c9a35c", subtitleSize: 13.5, subtitleSpacing: 3, subtitleTransform: "uppercase",
      headingSize: 25, headingWeight: 400, headingItalic: true, headingSpacing: 0.5, headingMarginBottom: 12,
      ruleStyle: "dashed", ruleWidth: 2, bodySize: 16.5, lineHeight: 1.72, panelBgOpacity: 98, panelPadding: 22,
      panelBorderWidth: 2, panelBorderOpacity: 90, panelRadius: 4, panelTexture: "ticket", chipShape: "pill",
      footerSpacing: 2.5, footerTransform: "uppercase", bannerFilter: "sepia",
    }),
  },
  {
    name: "Greenhouse Glass",
    category: "Places, stages & screens",
    blurb: "Arched glass panels with a diagonal shine over deep green, window-pane mullions behind.",
    config: look({
      shape: "arch", borderStyle: "solid", borderColor: "#7fae8c", outlineColor: "#7fae8c", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#12211a", bgColor2: "#1d3325", bgColor3: "#0b1711", texture: "grille",
      textureColor: "#a8d8bc", titleFont: janitorFont("Fraunces"), titleColor: "#e6f2e2", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#c4dcc6", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#e2f0dc", headingAlign: "center",
      headingShadowColor: "#7fae8c", ruleColor: "#7fae8c", ornament: "\u2766", ornamentColor: "#a8d8bc",
      bodyFont: janitorFont("Lexend"), bodyColor: "#e2eee0", strongColor: "#f4faf0", emColor: "#bcd8bc",
      linkColor: "#e0c98f", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#a8d8bc", panelBgColor: "#9fc4a8",
      panelBorderStyle: "solid", panelBorderColor: "#a8d8bc", accent1: "#e0c98f", accent2: "#a8d8bc",
      accent3: "#e8b8c8", accent4: "#bcd6e8", divider: "ornament", dividerColor: "#7fae8c",
      captionFont: janitorFont("Crimson Text"), captionColor: "#c4dcc6", footerFont: janitorFont("Crimson Text"),
      footerColor: "#c4dcc6", radius: 10, borderOpacity: 75, shadowOpacity: 55, bgAngle: 170, textureIntensity: 60,
      paddingY: 42, sectionGap: 28, titleSize: 34, titleWeight: 600, titleSpacing: 1.5, titleTransform: "uppercase",
      subtitleSize: 15, subtitleItalic: true, headingSize: 21, headingWeight: 600, headingTransform: "uppercase",
      headingSpacing: 2, headingRule: "sides", ruleWidth: 1, bodySize: 16.5, lineHeight: 1.75, dropCap: "first",
      panelBgOpacity: 34, panelPadding: 26, panelBorderOpacity: 80, panelRadius: 8, panelShape: "arch",
      panelTexture: "glass", chipShape: "pill", footerItalic: true, bannerFilter: "muted",
    }),
  },
  {
    name: "Ashen Cathedral",
    category: "Dark & gothic",
    blurb: "Stained-glass strip with lead lines over ash-grey arch panels, engraved headings, iron dividers.",
    config: look({
      shape: "arch", borderStyle: "solid", borderColor: "#8a9296", outlineColor: "#8a9296", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#1a1c1e", bgColor2: "#232628", bgColor3: "#121416", texture: "grille",
      textureColor: "#9aa5a3", titleFont: janitorFont("Fraunces"), titleColor: "#e4e8e6", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#c2cbc6", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#dde4e0", headingAlign: "center",
      headingShadowColor: "#9aa5a3", ruleColor: "#7d8a86", ornament: "\u2020", ornamentColor: "#b8c4be",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#dde2dc", strongColor: "#f4f7f4", emColor: "#bcc8c0",
      linkColor: "#d8b98a", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#b8c4be", panelBgColor: "#26292b",
      panelBorderStyle: "solid", panelBorderColor: "#7d8a86", accent1: "#9c4258", accent2: "#42708c",
      accent3: "#b08a3e", accent4: "#5e7a56", divider: "iron", dividerColor: "#565e5a",
      captionFont: janitorFont("Crimson Text"), captionColor: "#c2cbc6", footerFont: janitorFont("Crimson Text"),
      footerColor: "#c2cbc6", radius: 8, borderOpacity: 75, shadowOpacity: 62, bgAngle: 180, textureIntensity: 50,
      paddingY: 42, sectionGap: 28, titleSize: 34, titleWeight: 700, titleSpacing: 2.5, titleTransform: "uppercase",
      titleEffect: "engraved", titleEffectColor: "#9aa5a3", subtitleSize: 15, subtitleItalic: true, headingSize: 21,
      headingWeight: 700, headingTransform: "uppercase", headingSpacing: 2.5, headingRule: "sides",
      headingEffect: "engraved", headingEffectColor: "#9aa5a3", ruleWidth: 1, bodySize: 17, lineHeight: 1.78,
      dropCap: "each", panelBgOpacity: 97, panelPadding: 24, panelBorderOpacity: 85, panelRadius: 6,
      panelShape: "arch", panelTexture: "stained-glass", chipShape: "pill", dividerWidth: 2, footerItalic: true,
      bannerFilter: "muted",
    }),
  },
  {
    name: "Retro Desktop",
    category: "Places, stages & screens",
    blurb: "Teal desktop, grey window panels with navy title bars and buttons, pixel headings, taskbar dividers.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#c3c7cb", outlineColor: "#c3c7cb",
      shadowColor: "#000000", bgType: "solid", bgColor1: "#0f6e6a", bgColor2: "#0f6e6a", bgColor3: "#0a5551",
      texture: "dots", textureColor: "#ffffff", titleFont: janitorFont("Press Start 2P"), titleColor: "#ffffff",
      titleAlign: "left", subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#e6fffa",
      subtitleAlign: "left", headingFont: janitorFont("Press Start 2P"), headingColor: "#1a2a6e",
      headingAlign: "left", headingShadowColor: "#1a2a6e", ruleColor: "#1a2a6e", ornament: "",
      ornamentColor: "#1a2a6e", bodyFont: janitorFont("Inter"), bodyColor: "#1c1c1c", strongColor: "#000000",
      emColor: "#333a4a", linkColor: "#1a2a8c", dropCapFont: janitorFont("Press Start 2P"), dropCapColor: "#1a2a6e",
      panelBgColor: "#c3c7cb", panelBorderStyle: "solid", panelBorderColor: "#1a2a6e", accent1: "#1f7a4d",
      accent2: "#1a2a6e", accent3: "#8c2f2f", accent4: "#7a5a10", divider: "taskbar", dividerColor: "#c3c7cb",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#e6fffa", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#e6fffa", radius: 2, borderWidth: 2, borderOpacity: 90, shadowOpacity: 45, shadowBlur: 26,
      shadowY: 10, textureIntensity: 22, paddingX: 24, paddingY: 30, sectionGap: 24, titleSize: 21, titleWeight: 400,
      titleSpacing: 0, titleLineHeight: 1.5, titleEffect: "pixel", titleEffectColor: "#083f3c", subtitleSize: 13,
      subtitleSpacing: 1.5, subtitleTransform: "uppercase", headingSize: 14, headingWeight: 400, headingSpacing: 0,
      headingRule: "none", headingMarginBottom: 14, headingLineHeight: 1.6, ruleWidth: 2, bodySize: 15.5,
      lineHeight: 1.65, panelBgOpacity: 100, panelPadding: 20, panelBorderWidth: 1, panelBorderOpacity: 100,
      panelRadius: 2, panelShape: "none", panelTexture: "window", chipShape: "square", footerSize: 13,
      footerSpacing: 1.5, footerTransform: "uppercase",
    }),
  },
  {
    name: "Aged Parchment",
    category: "Paper & documents",
    blurb: "Actual parchment: torn warm sheets with ink-brown text on a dark desk, drop caps, double frame.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#c9a35c", outlineColor: "#8a6a2f", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#2a2118", bgColor2: "#3a2d1e", bgColor3: "#1c150e", texture: "grain",
      textureColor: "#d8c49a", titleFont: janitorFont("Fraunces"), titleColor: "#efe0bc", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#d8c49a", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#4a3319", headingAlign: "left",
      headingShadowColor: "#4a3319", ruleColor: "#8a5a2a", ornament: "\u2767", ornamentColor: "#8a5a2a",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#3a2a18", strongColor: "#241708", emColor: "#6b4a26",
      linkColor: "#7a3d1f", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#8c3d26", panelBgColor: "#e6cf9e",
      panelBorderStyle: "solid", panelBorderColor: "#b49b6a", accent1: "#8c3d26", accent2: "#5f6b2f",
      accent3: "#44586e", accent4: "#7a4460", divider: "ornament", dividerColor: "#c9a35c",
      captionFont: janitorFont("Crimson Text"), captionColor: "#d8c49a", footerFont: janitorFont("Crimson Text"),
      footerColor: "#d8c49a", radius: 4, borderOpacity: 80, outlineWidth: 1, outlineOffset: 6, shadowOpacity: 55,
      textureIntensity: 45, maxWidth: 640, sectionGap: 26, titleSize: 34, titleWeight: 600, titleSpacing: 1,
      subtitleSize: 15, subtitleItalic: true, headingSize: 22, headingWeight: 700, headingSpacing: 0.5,
      headingMarginBottom: 12, ruleStyle: "double", ruleWidth: 3, ruleLength: 40, bodySize: 17.5, lineHeight: 1.8,
      bodyAlign: "justify", firstLineIndent: 1, dropCap: "each", panelBgOpacity: 100, panelPadding: 26,
      panelBorderOpacity: 80, panelRadius: 3, panelShape: "torn", panelTexture: "paper", panelPaperColor: "#e6cf9e",
      chipShape: "pill", dividerOrnamentSize: 16, footerItalic: true,
    }),
  },
  {
    name: "Black Lake",
    category: "Dark & gothic",
    blurb: "Moonlit radial over wave rows, clipped glass panels, frost-star ornaments, pale headings.",
    config: look({
      shape: "clipped", borderStyle: "solid", borderColor: "#7fa8c9", outlineColor: "#7fa8c9",
      shadowColor: "#000000", bgType: "radial", bgColor1: "#16222e", bgColor2: "#2a4258", bgColor3: "#05080b",
      texture: "waves", textureColor: "#bcd6e8", titleFont: janitorFont("Fraunces"), titleColor: "#e3edf5",
      titleAlign: "center", subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#bcd6e8",
      subtitleAlign: "center", headingFont: janitorFont("Fraunces"), headingColor: "#e3edf5", headingAlign: "center",
      headingShadowColor: "#bcd6e8", ruleColor: "#7fa8c9", ornament: "☾", ornamentColor: "#bcd6e8",
      bodyFont: janitorFont("Lexend"), bodyColor: "#d6e2ec", strongColor: "#ffffff", emColor: "#a9c8de",
      linkColor: "#bcd6e8", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#7fa8c9", panelBgColor: "#7fa8c9",
      panelBorderStyle: "solid", panelBorderColor: "#bcd6e8", accent1: "#bcd6e8", accent2: "#8fd8cf",
      accent3: "#e8c877", accent4: "#f0a6c8", divider: "fade", dividerColor: "#7fa8c9",
      captionFont: janitorFont("Crimson Text"), captionColor: "#bcd6e8", footerFont: janitorFont("Crimson Text"),
      footerColor: "#bcd6e8", radius: 10, borderOpacity: 70, shadowOpacity: 60, textureIntensity: 24, paddingY: 40,
      sectionGap: 28, titleSize: 36, titleWeight: 600, titleSpacing: 1.5, subtitleSize: 15, subtitleItalic: true,
      headingSize: 21, headingWeight: 600, headingSpacing: 1.5, headingRule: "sides", headingShadowBlur: 12,
      headingShadowOpacity: 40, ruleWidth: 1, bodySize: 16.5, lineHeight: 1.78, panelBgOpacity: 36, panelPadding: 24,
      panelBorderOpacity: 70, panelRadius: 4, panelShape: "clipped", panelTexture: "glass", chipShape: "pill",
      dividerWidth: 2, footerItalic: true,
    }),
  },
  {
    name: "Frosted Ledger",
    category: "Paper & documents",
    blurb: "Ruled ledger pages with a red margin line under frost corners, mono headings, ink text.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#5a6d5f", outlineColor: "#5a6d5f",
      shadowColor: "#43584b", bgType: "linear", bgColor1: "#e9e7da", bgColor2: "#d8dcc9", bgColor3: "#c9cfba",
      texture: "frost", textureColor: "#ffffff", titleFont: janitorFont("JetBrains Mono"), titleColor: "#26332a",
      titleAlign: "left", subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#3f5246",
      subtitleAlign: "left", headingFont: janitorFont("JetBrains Mono"), headingColor: "#26332a",
      headingAlign: "left", headingShadowColor: "#26332a", ruleColor: "#43584b", ornament: "",
      ornamentColor: "#43584b", bodyFont: janitorFont("Crimson Text"), bodyColor: "#2c3a30", strongColor: "#16211b",
      emColor: "#43584b", linkColor: "#6b4a1f", dropCapFont: janitorFont("JetBrains Mono"), dropCapColor: "#43584b",
      panelBgColor: "#f4f2e6", panelBorderStyle: "solid", panelBorderColor: "#8a9a8c", accent1: "#28513b",
      accent2: "#315c46", accent3: "#35506e", accent4: "#6e3d52", divider: "rule", dividerColor: "#43584b",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#3f5246", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#405347", radius: 4, borderOpacity: 70, shadowOpacity: 30, bgAngle: 180, textureIntensity: 70,
      maxWidth: 660, paddingX: 26, sectionGap: 24, titleSize: 28, titleWeight: 700, titleSpacing: 0.5,
      titleTransform: "uppercase", subtitleSize: 13, subtitleSpacing: 1.5, subtitleTransform: "uppercase",
      headingSize: 17, headingWeight: 700, headingTransform: "uppercase", headingSpacing: 2.5,
      headingMarginBottom: 14, ruleWidth: 2, bodySize: 17, lineHeight: 1.75, panelBgOpacity: 98, panelPadding: 22,
      panelBorderOpacity: 85, panelRadius: 3, panelTexture: "ruled", chipShape: "square", dividerWidth: 1,
      footerSize: 13, footerSpacing: 1.5, footerTransform: "uppercase",
    }),
  },
  {
    name: "Gustavian Manor",
    category: "Bright & clean",
    blurb: "Pale grey-blue manor walls, diamond lattice, white double-framed panels, centered serif.",
    config: look({
      shape: "arch", borderStyle: "solid", borderColor: "#8fa0ad", outlineColor: "#8fa0ad", shadowColor: "#5c6e7a",
      bgType: "linear", bgColor1: "#e3e9ee", bgColor2: "#d3dde5", bgColor3: "#bfcdd8", texture: "diamonds",
      textureColor: "#7d929e", titleFont: janitorFont("Fraunces"), titleColor: "#2e3d4d", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#43536a", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#2e3d4d", headingAlign: "center",
      headingShadowColor: "#8fa0ad", ruleColor: "#8a6f35", ornament: "\u00b7", ornamentColor: "#8a6f35",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#33424f", strongColor: "#1c2833", emColor: "#54687c",
      linkColor: "#6b4a1f", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#8a6f35", panelBgColor: "#f6f8fa",
      panelBorderStyle: "solid", panelBorderColor: "#8fa0ad", accent1: "#8a6f35", accent2: "#4a6e5c",
      accent3: "#35506e", accent4: "#7a4460", divider: "ornament", dividerColor: "#8a6f35",
      captionFont: janitorFont("Crimson Text"), captionColor: "#43536a", footerFont: janitorFont("Crimson Text"),
      footerColor: "#43536a", radius: 10, borderOpacity: 80, shadowOpacity: 30, bgAngle: 180, textureIntensity: 45,
      paddingY: 44, sectionGap: 28, titleSize: 34, titleWeight: 600, titleSpacing: 1.5, subtitleSize: 15,
      subtitleItalic: true, headingSize: 21, headingWeight: 600, headingSpacing: 1.5, headingRule: "sides",
      ruleWidth: 1, bodySize: 17.5, lineHeight: 1.8, bodyAlign: "center", dropCap: "first", panelBgOpacity: 96,
      panelPadding: 26, panelBorderOpacity: 85, panelRadius: 6, panelTexture: "double-frame", chipShape: "pill",
      footerItalic: true,
    }),
  },
  {
    name: "Reed & Rot",
    category: "Dark & gothic",
    blurb: "Vertical reed stalks with nodes, torn moss panels, a different accent heading per section. Sections stay open.",
    config: look({
      shape: "torn", borderStyle: "solid", borderColor: "#7a9a5c", outlineColor: "#7a9a5c", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#141c10", bgColor2: "#26331a", bgColor3: "#0b0f08", texture: "reeds",
      textureColor: "#9ab87a", titleFont: janitorFont("Fraunces"), titleColor: "#e6eccf", titleAlign: "left",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#c4d4a4", subtitleAlign: "left",
      headingFont: janitorFont("Fraunces"), headingColor: "#e8c877", headingAlign: "left",
      headingShadowColor: "#b9cc96", ruleColor: "#7a9a5c", ornament: "\u2766", ornamentColor: "#9ab87a",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#dde6c8", strongColor: "#f2f5dd", emColor: "#b9cc96",
      linkColor: "#e8c877", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#9ab87a", panelBgColor: "#2a3a20",
      panelBorderStyle: "solid", panelBorderColor: "#7a9a5c", accent1: "#e8c877", accent2: "#b9dd96",
      accent3: "#8fd8cf", accent4: "#f0b8c8", divider: "ornament", dividerColor: "#9ab87a",
      captionFont: janitorFont("Crimson Text"), captionColor: "#c4d4a4", footerFont: janitorFont("Crimson Text"),
      footerColor: "#c4d4a4", radius: 6, borderOpacity: 75, shadowOpacity: 60, textureIntensity: 75, paddingX: 28,
      sectionGap: 26, titleSize: 36, titleWeight: 600, titleSpacing: 0.5, subtitleSize: 15, subtitleItalic: true,
      headingSize: 22, headingWeight: 600, headingSpacing: 0.5, headingMarginBottom: 12, headingShadowBlur: 8,
      headingShadowOpacity: 35, ruleWidth: 2, ruleLength: 30, bodySize: 17, lineHeight: 1.78, panelBgOpacity: 94,
      panelPadding: 24, panelBorderOpacity: 80, panelRadius: 4, panelShape: "torn", panelTexture: "vignette",
      perSectionAccent: true,
      chipShape: "pill", footerItalic: true,
    }),
  },
  {
    name: "Plain & Legible",
    category: "Bright & clean",
    blurb: "No frame, no texture, no panels \u2014 system type, generous spacing, maximum readability.",
    config: look({
      shape: "none", borderStyle: "solid", borderColor: "#444444", outlineColor: "#444444", shadowColor: "#000000",
      bgType: "solid", bgColor1: "#16181d", bgColor2: "#16181d", bgColor3: "#16181d", texture: "none",
      textureColor: "#444444", titleFont: "system-ui,-apple-system,sans-serif", titleColor: "#f0f0f0",
      titleAlign: "left", subtitleFont: "system-ui,-apple-system,sans-serif", subtitleColor: "#b8bcc2",
      subtitleAlign: "left", headingFont: "system-ui,-apple-system,sans-serif", headingColor: "#f0f0f0",
      headingAlign: "left", headingShadowColor: "#f0f0f0", ruleColor: "#666666", ornament: "",
      ornamentColor: "#666666", bodyFont: "system-ui,-apple-system,sans-serif", bodyColor: "#d9d9d9",
      strongColor: "#ffffff", emColor: "#cccccc", linkColor: "#9fc4e8",
      dropCapFont: "system-ui,-apple-system,sans-serif", dropCapColor: "#f0f0f0", panelBgColor: "#1e2126",
      panelBorderStyle: "solid", panelBorderColor: "#444444", accent1: "#9fc4e8", accent2: "#9adbb5",
      accent3: "#e8c877", accent4: "#f0a6c8", divider: "rule", dividerColor: "#444444",
      captionFont: "system-ui,-apple-system,sans-serif", captionColor: "#b8bcc2",
      footerFont: "system-ui,-apple-system,sans-serif", footerColor: "#b8bcc2", radius: 0, borderWidth: 0,
      shadowBlur: 0, shadowOpacity: 0, shadowY: 0, textureIntensity: 0, maxWidth: 700, paddingX: 28, paddingY: 32,
      sectionGap: 36, titleSize: 32, titleWeight: 700, titleSpacing: -0.3, subtitleSize: 15, headingSize: 21,
      headingWeight: 700, headingMarginBottom: 12, ruleWidth: 1, bodySize: 16.5, lineHeight: 1.85,
      sectionPanel: false, chipShape: "pill", dividerWidth: 1, footerSize: 14,
    }),
  },
  {
    name: "Blood & Bone",
    category: "Dark & gothic",
    blurb: "Bone-cream clipped panels with blood-red headings on near-black red, daggers, drop caps.",
    config: look({
      shape: "clipped", borderStyle: "solid", borderColor: "#a33b32", outlineColor: "#a33b32",
      shadowColor: "#000000", bgType: "layered", bgColor1: "#1c0f10", bgColor2: "#2c1517", bgColor3: "#100708",
      texture: "vignette", textureColor: "#000000", titleFont: janitorFont("Fraunces"), titleColor: "#f0e4d8",
      titleAlign: "center", subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#d8a49a",
      subtitleAlign: "center", headingFont: janitorFont("Fraunces"), headingColor: "#8c241c", headingAlign: "left",
      headingShadowColor: "#c9554a", ruleColor: "#a33b32", ornament: "\u2020", ornamentColor: "#a33b32",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#3a2222", strongColor: "#5e1410", emColor: "#7a3a30",
      linkColor: "#8c241c", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#a33b32", panelBgColor: "#ece0cc",
      panelBorderStyle: "solid", panelBorderColor: "#a33b32", accent1: "#a33b32", accent2: "#5f6b2f",
      accent3: "#44586e", accent4: "#7a4460", divider: "ornament", dividerColor: "#c9554a",
      captionFont: janitorFont("Crimson Text"), captionColor: "#d8a49a", footerFont: janitorFont("Crimson Text"),
      footerColor: "#d8a49a", radius: 10, borderOpacity: 75, shadowOpacity: 65, textureIntensity: 70, paddingY: 40,
      sectionGap: 28, titleSize: 36, titleWeight: 700, titleSpacing: 2, titleTransform: "uppercase",
      subtitleSize: 15, subtitleItalic: true, subtitleSpacing: 1, headingSize: 21, headingWeight: 700,
      headingTransform: "uppercase", headingSpacing: 2, headingMarginBottom: 12, ruleWidth: 2, ruleLength: 36,
      bodySize: 17.5, lineHeight: 1.78, dropCap: "each", panelBgOpacity: 98, panelPadding: 26, panelBorderWidth: 2,
      panelBorderOpacity: 90, panelRadius: 4, panelShape: "clipped", chipShape: "pill", dividerOrnamentSize: 16,
      footerItalic: true,
    }),
  },
  {
    name: "Swamp Winter",
    category: "Dark & gothic",
    blurb: "Frost creeping over black-green torn edges, frosted panels, snow-star ornaments, brass rules.",
    config: look({
      shape: "torn", borderStyle: "solid", borderColor: "#5e8f7b", outlineColor: "#c9a35c", shadowColor: "#000000",
      bgType: "layered", bgColor1: "#101a15", bgColor2: "#1e3328", bgColor3: "#0a0f0d", texture: "frost",
      textureColor: "#d8ece2", titleFont: janitorFont("Fraunces"), titleColor: "#e8e2cf", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#b7d3c0", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#e8e2cf", headingAlign: "center",
      headingShadowColor: "#9fd4b8", ruleColor: "#c9a35c", ornament: "\u2744", ornamentColor: "#bcd6e8",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#dde6da", strongColor: "#ffffff", emColor: "#b7d3c0",
      linkColor: "#dcb877", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#c9a35c", panelBgColor: "#1a2b21",
      panelBorderStyle: "solid", panelBorderColor: "#7fae8c", accent1: "#dcb877", accent2: "#a8d8bc",
      accent3: "#bcd6e8", accent4: "#e8b8c8", divider: "ornament", dividerColor: "#7fae8c",
      captionFont: janitorFont("Crimson Text"), captionColor: "#b7d3c0", footerFont: janitorFont("Crimson Text"),
      footerColor: "#b7d3c0", radius: 6, borderOpacity: 70, shadowOpacity: 60, textureIntensity: 48, paddingY: 40,
      sectionGap: 28, titleSize: 36, titleWeight: 600, titleSpacing: 1.5, subtitleSize: 15, subtitleItalic: true,
      headingSize: 21, headingWeight: 600, headingSpacing: 1.5, headingRule: "sides", headingShadowBlur: 10,
      headingShadowOpacity: 35, ruleWidth: 1, bodySize: 17, lineHeight: 1.8, dropCap: "first", panelBgOpacity: 92,
      panelPadding: 24, panelBorderOpacity: 75, panelRadius: 6, panelTexture: "frost", chipShape: "pill",
      dividerOrnamentSize: 15, footerItalic: true,
    }),
  },
  {
    name: "Library Book",
    category: "Paper & documents",
    blurb: "Crossed over from the profile editor: oxblood leather and gilt on dark wood shelves, cream book-page panels with spine shadow and page edges, catalog-label chips.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#c59b27", outlineColor: "#7a2021", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#2a1a12", bgColor2: "#3a2417", bgColor3: "#1a100a", texture: "wood",
      textureColor: "#000000", titleFont: janitorFont("Fraunces"), titleColor: "#f4ecd8", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#d9b45c", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#5e1a1e", headingAlign: "center",
      headingShadowColor: "#c59b27", ruleColor: "#c59b27", ornament: "❦", ornamentColor: "#7a2021",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#2c221e", strongColor: "#3d1013", emColor: "#6b4a1f",
      linkColor: "#7a2021", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#7a2021", panelBgColor: "#f4ecd8",
      panelBorderStyle: "solid", panelBorderColor: "#c59b27", accent1: "#7a2021", accent2: "#244736",
      accent3: "#8a6428", accent4: "#2c3448", divider: "ornament", dividerColor: "#c59b27",
      captionFont: janitorFont("Crimson Text"), captionColor: "#e8dcc4", footerFont: janitorFont("Crimson Text"),
      footerColor: "#e8dcc4", radius: 4, borderOpacity: 85, outlineWidth: 1, outlineOffset: 6, shadowOpacity: 60,
      bgAngle: 180, textureIntensity: 55, maxWidth: 640, sectionGap: 24, titleSize: 34, titleWeight: 700,
      titleSpacing: 2, titleTransform: "uppercase", titleEffect: "foil", titleEffectColor: "#c59b27",
      subtitleSize: 15, subtitleItalic: true, headingSize: 21, headingWeight: 700, headingTransform: "uppercase",
      headingSpacing: 2, headingRule: "sides", ruleWidth: 1, bodySize: 17.5, lineHeight: 1.8, bodyAlign: "justify",
      firstLineIndent: 1, dropCap: "each", panelBgOpacity: 100, panelPadding: 26, panelBorderOpacity: 90,
      panelRadius: 3, panelTexture: "book-page", chipShape: "square", footerItalic: true, bannerFilter: "sepia",
    }),
  },
  {
    name: "Vintermyr Winter",
    category: "Dark & gothic",
    blurb: "Crossed over from the profile editor: falling snow over slate, frost-capped glass panels, ice-blue glow, parchment label pages. The household awaits.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#9fc6e8", outlineColor: "#9fc6e8", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#0d1622", bgColor2: "#162636", bgColor3: "#081019", texture: "snow",
      textureColor: "#d7e9f7", titleFont: janitorFont("Fraunces"), titleColor: "#eef5fb", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#9db4c8", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#274b66", headingAlign: "center",
      headingShadowColor: "#9fc6e8", ruleColor: "#7d99b5", ornament: "❄", ornamentColor: "#5f84a8",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#26303a", strongColor: "#16222e", emColor: "#3d5a74",
      linkColor: "#274b66", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#274b66", panelBgColor: "#ece1c9",
      panelBorderStyle: "solid", panelBorderColor: "#7d99b5", accent1: "#274b66", accent2: "#7d1a2a",
      accent3: "#5f84a8", accent4: "#4a5a50", divider: "ornament", dividerColor: "#9fc6e8",
      captionFont: janitorFont("Crimson Text"), captionColor: "#c3d5e6", footerFont: janitorFont("Crimson Text"),
      footerColor: "#c3d5e6", radius: 12, borderOpacity: 70, shadowOpacity: 60, bgAngle: 180, textureIntensity: 70,
      maxWidth: 640, paddingY: 40, sectionGap: 26, titleSize: 34, titleWeight: 600, titleSpacing: 2.5,
      titleTransform: "uppercase", titleEffect: "neon", titleEffectColor: "#5f84a8", subtitleSize: 15,
      subtitleItalic: true, subtitleSpacing: 1, headingSize: 20, headingWeight: 700, headingTransform: "uppercase",
      headingSpacing: 2.5, headingRule: "sides", ruleWidth: 1, bodySize: 17.5, lineHeight: 1.8, dropCap: "each",
      panelBgOpacity: 98, panelPadding: 26, panelBorderOpacity: 90, panelRadius: 6, panelTexture: "label",
      chipShape: "pill", dividerOrnamentSize: 15, footerItalic: true, bannerFilter: "muted",
    }),
  },
  {
    name: "Pastel Scrapbook",
    category: "Photos & scrapbook",
    blurb: "Crossed over from the profile editor: pink gingham, cream scrapbook sheets with washi tape and stitched frames, script headings, a slight tilt.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#e8a7bf", outlineColor: "#e8a7bf", shadowColor: "#b03060",
      bgType: "linear", bgColor1: "#f9e9f0", bgColor2: "#f4dbe7", bgColor3: "#eecfde", texture: "gingham",
      textureColor: "#e56b9f", titleFont: janitorFont("Dancing Script"), titleColor: "#b03060", titleAlign: "center",
      subtitleFont: janitorFont("Lexend"), subtitleColor: "#7a4a66", subtitleAlign: "center",
      headingFont: janitorFont("Dancing Script"), headingColor: "#b03060", headingAlign: "left",
      headingShadowColor: "#e8a7bf", ruleColor: "#e56b9f", ornament: "✦", ornamentColor: "#e56b9f",
      bodyFont: janitorFont("Lexend"), bodyColor: "#4a2440", strongColor: "#7a1a44", emColor: "#9c4a72",
      linkColor: "#b03060", dropCapFont: janitorFont("Dancing Script"), dropCapColor: "#e56b9f",
      panelBgColor: "#fbf6ea", panelBorderStyle: "solid", panelBorderColor: "#e8a7bf", accent1: "#e56b9f",
      accent2: "#7fc8bc", accent3: "#f2c66d", accent4: "#b8a2e8", divider: "scallop", dividerColor: "#e8a7bf",
      captionFont: janitorFont("Lexend"), captionColor: "#7a4a66", footerFont: janitorFont("Lexend"),
      footerColor: "#7a4a66", radius: 16, borderOpacity: 80, shadowOpacity: 30, bgAngle: 180, textureIntensity: 60,
      maxWidth: 640, sectionGap: 28, titleSize: 42, titleWeight: 700, subtitleSize: 14, subtitleSpacing: 1.5,
      headingSize: 30, headingWeight: 700, headingMarginBottom: 10, ruleStyle: "dashed", ruleWidth: 2,
      ruleLength: 40, bodySize: 16.5, lineHeight: 1.72, panelBgOpacity: 98, panelPadding: 24,
      panelBorderWidth: 2, panelBorderOpacity: 90, panelRadius: 14, panelTexture: "scrapbook", panelTape: true,
      panelTapeColor: "#f2a7c3", panelRotation: -0.5, chipShape: "pill", footerSize: 14,
    }),
  },
  {
    name: "Rocker",
    category: "Places, stages & screens",
    blurb: "Crossed over from the profile editor: halftone gig-poster wall in red and black, denim-stitched panels, neon headings, lightning ornaments, hazard-stripe dividers, patch chips.",
    config: look({
      shape: "clipped", borderStyle: "solid", borderColor: "#c1272d", outlineColor: "#c1272d", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#141010", bgColor2: "#1e1214", bgColor3: "#0a0707", texture: "halftone",
      textureColor: "#c1272d", titleFont: janitorFont("Fraunces"), titleColor: "#ffdf91", titleAlign: "center",
      subtitleFont: janitorFont("Jura"), subtitleColor: "#e05252", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#ffdf91", headingAlign: "left",
      headingShadowColor: "#c1272d", ruleColor: "#c1272d", ornament: "↯", ornamentColor: "#ffdf91",
      bodyFont: janitorFont("Lexend"), bodyColor: "#e6dfd5", strongColor: "#ffdf91", emColor: "#e8b4a0",
      linkColor: "#ffdf91", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#e05252", panelBgColor: "#171212",
      panelBorderStyle: "solid", panelBorderColor: "#c1272d", accent1: "#e05252", accent2: "#ffdf91",
      accent3: "#d8b98a", accent4: "#8c2323", divider: "hazard", dividerColor: "#c1272d",
      captionFont: janitorFont("Lexend"), captionColor: "#c4b8a8", footerFont: janitorFont("Jura"),
      footerColor: "#c4b8a8", radius: 4, borderWidth: 2, borderOpacity: 90, shadowOpacity: 62, bgAngle: 180,
      textureIntensity: 42, paddingX: 26, sectionGap: 26, titleSize: 38, titleWeight: 700, titleSpacing: 2,
      titleTransform: "uppercase", titleEffect: "neon", titleEffectColor: "#c1272d", subtitleSize: 13.5,
      subtitleSpacing: 3, subtitleTransform: "uppercase", headingSize: 22, headingWeight: 700,
      headingTransform: "uppercase", headingSpacing: 1.5, headingEffect: "neon", headingEffectColor: "#8c1a1a",
      ruleWidth: 3, bodySize: 16.5, lineHeight: 1.7, panelBgOpacity: 97, panelPadding: 22, panelBorderWidth: 2,
      panelBorderOpacity: 95, panelRadius: 3, panelShape: "clipped", panelTexture: "rocker", panelRotation: -0.5, chipShape: "patch",
      footerSpacing: 2, footerTransform: "uppercase", bannerFilter: "contrast",
    }),
  },
  {
    name: "Haunted Victorian",
    category: "Dark & gothic",
    blurb: "Crossed over from the profile editor: damask wallpaper, brass double frames, blood-red italic headings by candlelight, arched portrait panels.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#a8845a", outlineColor: "#7a6347", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#1c1218", bgColor2: "#281a22", bgColor3: "#110a0f", texture: "damask",
      textureColor: "#7a6347", titleFont: janitorFont("Fraunces"), titleColor: "#d96a6a", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#cbb894", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#e07a7a", headingAlign: "center",
      headingShadowColor: "#6e1423", ruleColor: "#7a6347", ornament: "❦", ornamentColor: "#b08d57",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#e8dcc8", strongColor: "#f7ecd2", emColor: "#d8b8a0",
      linkColor: "#d96a6a", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#c94f4f", panelBgColor: "#261a21",
      panelBorderStyle: "solid", panelBorderColor: "#a8845a", accent1: "#c94f4f", accent2: "#b08d57",
      accent3: "#8a9a7a", accent4: "#a89ac0", divider: "ornament", dividerColor: "#7a6347",
      captionFont: janitorFont("Crimson Text"), captionColor: "#cbb894", footerFont: janitorFont("Crimson Text"),
      footerColor: "#cbb894", radius: 6, borderWidth: 2, borderOpacity: 85, outlineWidth: 1, outlineOffset: 6,
      shadowOpacity: 65, bgAngle: 180, textureIntensity: 55, paddingY: 42, sectionGap: 28, titleSize: 36,
      titleWeight: 700, titleItalic: true, titleSpacing: 1, titleEffect: "neon", titleEffectColor: "#6e1423",
      subtitleSize: 15.5, subtitleItalic: true, headingSize: 22, headingWeight: 700, headingItalic: true,
      headingSpacing: 1, headingRule: "sides", headingMarginBottom: 16, ruleWidth: 1, bodySize: 17.5,
      lineHeight: 1.8, dropCap: "each", panelBgOpacity: 97, panelPadding: 26, panelBorderWidth: 2,
      panelBorderOpacity: 90, panelRadius: 6, panelShape: "arch", panelTexture: "haunted", chipShape: "pill",
      footerItalic: true, bannerFilter: "sepia",
    }),
  },
  {
    name: "Graveyard",
    category: "Dark & gothic",
    blurb: "Crossed over from the profile editor: moonlit fog, headstone panels with deep arches and mossy plinths, engraved epitaph headings.",
    config: look({
      shape: "arch", borderStyle: "solid", borderColor: "#b7c8bc", outlineColor: "#3d4a42", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#12181a", bgColor2: "#1c2620", bgColor3: "#0b1011", texture: "mist",
      textureColor: "#aebba9", titleFont: janitorFont("Fraunces"), titleColor: "#eef3ea", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#aebba9", subtitleAlign: "center",
      headingFont: janitorFont("Fraunces"), headingColor: "#eef3ea", headingAlign: "center",
      headingShadowColor: "#9fb4a8", ruleColor: "#4a5a50", ornament: "†", ornamentColor: "#9fb4a8",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#e2eadc", strongColor: "#ffffff", emColor: "#b8c8b2",
      linkColor: "#a8c8a0", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#9fb4a8", panelBgColor: "#28322f",
      panelBorderStyle: "solid", panelBorderColor: "#b7c8bc", accent1: "#a8c8a0", accent2: "#9fb4a8",
      accent3: "#c9b48a", accent4: "#b8aed6", divider: "iron", dividerColor: "#4a5a50",
      captionFont: janitorFont("Crimson Text"), captionColor: "#aebba9", footerFont: janitorFont("Crimson Text"),
      footerColor: "#aebba9", radius: 10, borderOpacity: 65, shadowOpacity: 62, bgAngle: 180, textureIntensity: 55,
      paddingY: 44, sectionGap: 30, titleSize: 34, titleWeight: 700, titleSpacing: 3, titleTransform: "uppercase",
      titleEffect: "engraved", titleEffectColor: "#9fb4a8", subtitleSize: 15, subtitleItalic: true,
      headingSize: 20, headingWeight: 700, headingTransform: "uppercase", headingSpacing: 2.5,
      headingRule: "sides", headingEffect: "engraved", headingEffectColor: "#9fb4a8", ruleWidth: 1,
      bodySize: 17, lineHeight: 1.78, panelBgOpacity: 97, panelPadding: 26, panelBorderWidth: 2,
      panelBorderOpacity: 80, panelRadius: 10, panelTexture: "headstone", chipShape: "pill", dividerWidth: 2,
      footerItalic: true, bannerFilter: "mono",
    }),
  },
  {
    name: "Polaroid Album",
    category: "Photos & scrapbook",
    blurb: "Crossed over from the profile editor: corkboard behind cream instant-photo panels with thick chins, washi tape, a slight tilt, handwritten headings.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#c9b48a", outlineColor: "#c9b48a", shadowColor: "#8a6a3a",
      bgType: "linear", bgColor1: "#e8d9bc", bgColor2: "#dcc49c", bgColor3: "#c9ab7c", texture: "cork",
      textureColor: "#a98a56", titleFont: janitorFont("Dancing Script"), titleColor: "#b03060", titleAlign: "center",
      subtitleFont: janitorFont("Lexend"), subtitleColor: "#6b4259", subtitleAlign: "center",
      headingFont: janitorFont("Dancing Script"), headingColor: "#2c2623", headingAlign: "left",
      headingShadowColor: "#c9b48a", ruleColor: "#e8a7bf", ornament: "✦", ornamentColor: "#b03060",
      bodyFont: janitorFont("Lexend"), bodyColor: "#2c2623", strongColor: "#161210", emColor: "#6b4259",
      linkColor: "#b03060", dropCapFont: janitorFont("Dancing Script"), dropCapColor: "#b03060",
      panelBgColor: "#f7f3ea", panelBorderStyle: "solid", panelBorderColor: "#c9b48a", accent1: "#b03060",
      accent2: "#5f7350", accent3: "#44586e", accent4: "#8a6428", divider: "ornament", dividerColor: "#a98a56",
      captionFont: janitorFont("Lexend"), captionColor: "#6b4259", footerFont: janitorFont("Lexend"),
      footerColor: "#6b4259", radius: 8, borderOpacity: 80, shadowOpacity: 35, bgAngle: 180, textureIntensity: 65,
      maxWidth: 640, sectionGap: 30, titleSize: 42, titleWeight: 700, subtitleSize: 14, subtitleSpacing: 1.5,
      headingSize: 30, headingWeight: 700, headingMarginBottom: 10, ruleStyle: "dashed", ruleWidth: 2,
      ruleLength: 36, bodySize: 16.5, lineHeight: 1.72, panelBgOpacity: 100, panelPadding: 24,
      panelBorderOpacity: 90, panelRadius: 4, panelTexture: "polaroid", panelTape: true,
      panelTapeColor: "#e8a7bf", panelRotation: -0.6, chipShape: "square", footerSize: 14, bannerFilter: "sepia",
    }),
  },
  {
    name: "Evidence Polaroid",
    category: "Photos & scrapbook",
    blurb: "Crossed over from the profile editor: aged instant photos pinned with red pushpins on dark cork, typewriter headings, manila ink.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#6b5636", outlineColor: "#6b5636", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#1a140e", bgColor2: "#261c12", bgColor3: "#100c08", texture: "cork",
      textureColor: "#8a6d42", titleFont: janitorFont("JetBrains Mono"), titleColor: "#f0e4c8", titleAlign: "left",
      subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#e05252", subtitleAlign: "left",
      headingFont: janitorFont("JetBrains Mono"), headingColor: "#33291c", headingAlign: "left",
      headingShadowColor: "#8c2323", ruleColor: "#8c2323", ornament: "", ornamentColor: "#8c2323",
      bodyFont: janitorFont("JetBrains Mono"), bodyColor: "#33291c", strongColor: "#1c150c", emColor: "#6e5636",
      linkColor: "#8c2323", dropCapFont: janitorFont("JetBrains Mono"), dropCapColor: "#8c2323",
      panelBgColor: "#e6d7b4", panelBorderStyle: "solid", panelBorderColor: "#8a6d42", accent1: "#8c2323",
      accent2: "#5e4a2a", accent3: "#44586e", accent4: "#5f6b2f", divider: "rule", dividerColor: "#8c2323",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#c4b294", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#c4b294", radius: 4, borderOpacity: 70, shadowOpacity: 65, bgAngle: 180, textureIntensity: 70,
      maxWidth: 640, sectionGap: 30, titleSize: 30, titleWeight: 700, titleSpacing: 1.5,
      titleTransform: "uppercase", titleEffect: "engraved", titleEffectColor: "#8a6d42", subtitleSize: 13,
      subtitleSpacing: 2.5, subtitleTransform: "uppercase", headingSize: 17, headingWeight: 700,
      headingTransform: "uppercase", headingSpacing: 2, headingMarginBottom: 14, ruleWidth: 2, bodySize: 15.5,
      lineHeight: 1.7, panelBgOpacity: 100, panelPadding: 24, panelBorderOpacity: 90, panelRadius: 3,
      panelTexture: "evidence", panelRotation: 0.5, chipShape: "square", dividerWidth: 2, footerSize: 13,
      footerSpacing: 2, footerTransform: "uppercase", bannerFilter: "sepia",
    }),
  },
  {
    name: "Zine Polaroid",
    category: "Photos & scrapbook",
    blurb: "Crossed over from the profile editor: halftone-dot black page, matte black instant-photo panels under silver duct tape, marker-scrawl headings.",
    config: look({
      shape: "none", borderStyle: "solid", borderColor: "#f2ede6", outlineColor: "#f2ede6", shadowColor: "#000000",
      bgType: "solid", bgColor1: "#101010", bgColor2: "#1a1a1a", bgColor3: "#070707", texture: "halftone",
      textureColor: "#4a464c", titleFont: janitorFont("Rock Salt"), titleColor: "#ffffff", titleAlign: "left",
      subtitleFont: janitorFont("JetBrains Mono"), subtitleColor: "#c0c0c8", subtitleAlign: "left",
      headingFont: janitorFont("Rock Salt"), headingColor: "#f2ede6", headingAlign: "left",
      headingShadowColor: "#c0c0c8", ruleColor: "#f2ede6", ornament: "", ornamentColor: "#ffdf91",
      bodyFont: janitorFont("JetBrains Mono"), bodyColor: "#f2ede6", strongColor: "#ffffff", emColor: "#c9c2b8",
      linkColor: "#ffdf91", dropCapFont: janitorFont("Rock Salt"), dropCapColor: "#ffdf91", panelBgColor: "#161416",
      panelBorderStyle: "solid", panelBorderColor: "#f2ede6", accent1: "#ffdf91", accent2: "#e05252",
      accent3: "#c0c0c8", accent4: "#8fd8cf", divider: "rule", dividerColor: "#f2ede6",
      captionFont: janitorFont("JetBrains Mono"), captionColor: "#c9c2b8", footerFont: janitorFont("JetBrains Mono"),
      footerColor: "#c9c2b8", radius: 0, borderWidth: 2, borderOpacity: 90, shadowOpacity: 70, textureIntensity: 80,
      maxWidth: 640, sectionGap: 30, titleSize: 30, titleWeight: 400, titleLineHeight: 1.5, subtitleSize: 13,
      subtitleSpacing: 2, subtitleTransform: "uppercase", headingSize: 19, headingWeight: 400,
      headingLineHeight: 1.6, headingMarginBottom: 14, ruleWidth: 2, ruleLength: 30, bodySize: 15.5,
      lineHeight: 1.7, panelBgOpacity: 100, panelPadding: 24, panelBorderWidth: 2, panelBorderOpacity: 100,
      panelRadius: 0, panelShape: "none", panelTexture: "zine", panelRotation: -0.4, chipShape: "square",
      dividerWidth: 2, footerSize: 13, footerSpacing: 2, footerTransform: "uppercase", bannerFilter: "contrast",
    }),
  },
  {
    name: "Seance Polaroid",
    category: "Photos & scrapbook",
    blurb: "Crossed over from the profile editor: moon ornaments over a starfield, tilted pale spirit-photo panels with fogged mats and curled corners, caption-scrawl headings.",
    config: look({
      shape: "double", borderStyle: "solid", borderColor: "#8b98a5", outlineColor: "#2c3644", shadowColor: "#000000",
      bgType: "linear", bgColor1: "#10141c", bgColor2: "#18202c", bgColor3: "#090c12", texture: "stars",
      textureColor: "#cfe0d4", titleFont: janitorFont("Fraunces"), titleColor: "#eef3ea", titleAlign: "center",
      subtitleFont: janitorFont("Crimson Text"), subtitleColor: "#a8b8c4", subtitleAlign: "center",
      headingFont: janitorFont("Dancing Script"), headingColor: "#2a3430", headingAlign: "left",
      headingShadowColor: "#8b98a5", ruleColor: "#8b98a5", ornament: "☾", ornamentColor: "#33566e",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#26303a", strongColor: "#10161f", emColor: "#46566a",
      linkColor: "#33566e", dropCapFont: janitorFont("Fraunces"), dropCapColor: "#5e1a1e", panelBgColor: "#d9dde2",
      panelBorderStyle: "solid", panelBorderColor: "#8b98a5", accent1: "#33566e", accent2: "#5e1a1e",
      accent3: "#55645a", accent4: "#8a6428", divider: "ornament", dividerColor: "#a8b8c4",
      captionFont: janitorFont("Crimson Text"), captionColor: "#a8b8c4", footerFont: janitorFont("Crimson Text"),
      footerColor: "#a8b8c4", radius: 8, borderOpacity: 75, outlineWidth: 1, outlineOffset: 6, shadowOpacity: 65,
      bgAngle: 180, textureIntensity: 60, maxWidth: 640, paddingY: 42, sectionGap: 30, titleSize: 36,
      titleWeight: 700, titleItalic: true, titleSpacing: 1, titleEffect: "neon",
      titleEffectColor: "#7fae8c", subtitleSize: 15, subtitleItalic: true, headingSize: 28, headingWeight: 600,
      headingSpacing: 0.5, headingRule: "below", ruleStyle: "dashed", ruleWidth: 1, ruleLength: 42, bodySize: 17,
      lineHeight: 1.78, dropCap: "first", panelBgOpacity: 100, panelPadding: 24, panelBorderOpacity: 90,
      panelRadius: 3, panelTexture: "seance", panelRotation: -0.7, chipShape: "square",
      dividerOrnamentSize: 19, footerItalic: true,
      bannerFilter: "mono",
    }),
  },
  {
    name: "Recipe Box",
    category: "Paper & documents",
    blurb: "Baking day: cinnamon gingham tablecloth, parchment recipe cards with gingham trim, red margin rules, binder holes and a faint stain ring, handwritten headings, scalloped pie-crust dividers.",
    config: look({
      shape: "rounded", borderStyle: "solid", borderColor: "#b07a45", outlineColor: "#b07a45",
      shadowColor: "#7a4a22", bgType: "linear", bgColor1: "#f8eed8", bgColor2: "#f3e3c2", bgColor3: "#ecd9b4",
      texture: "gingham", textureColor: "#b5542f", titleFont: janitorFont("Dancing Script"), titleColor: "#5a3317",
      titleAlign: "center", subtitleFont: janitorFont("Lexend"), subtitleColor: "#8a4a24", subtitleAlign: "center",
      headingFont: janitorFont("Dancing Script"), headingColor: "#6b3a1a", headingAlign: "left",
      headingShadowColor: "#d8b98a", ruleColor: "#b5542f", ornament: "✿", ornamentColor: "#b5542f",
      bodyFont: janitorFont("Crimson Text"), bodyColor: "#43301f", strongColor: "#4a2408", emColor: "#8a4b1f",
      linkColor: "#9c3d1e", dropCapFont: janitorFont("Dancing Script"), dropCapColor: "#b5542f",
      panelBgColor: "#fbf3df", panelBorderStyle: "solid", panelBorderColor: "#c9a06a", accent1: "#b5542f",
      accent2: "#6b6b2f", accent3: "#9c2f3a", accent4: "#c98a2d", divider: "scallop", dividerColor: "#b5542f",
      captionFont: janitorFont("Crimson Text"), captionColor: "#6e4525", footerFont: janitorFont("Dancing Script"),
      footerColor: "#6e4525", radius: 10, borderWidth: 2, borderOpacity: 80, shadowOpacity: 32, shadowY: 14,
      shadowBlur: 30, bgAngle: 180, textureIntensity: 62, maxWidth: 640, paddingX: 26, paddingY: 36,
      sectionGap: 28, titleSize: 44, titleWeight: 700, titleLineHeight: 1.15, subtitleSize: 13,
      subtitleWeight: 600, subtitleSpacing: 2.5, subtitleTransform: "uppercase", headingSize: 27,
      headingWeight: 700, headingMarginBottom: 12, ruleStyle: "dashed", ruleWidth: 2, ruleLength: 42,
      bodySize: 17.5, lineHeight: 1.72, dropCap: "first", panelBgOpacity: 100, panelPadding: 24,
      panelBorderOpacity: 90, panelRadius: 6, panelTexture: "recipe-card", panelRotation: -0.4,
      chipShape: "rounded", footerSize: 17, bannerFilter: "sepia",
    }),
  },
];

/** Every preset, alphabetical by name; the picker groups/filters. */
export const PRESETS: Preset[] = [...ALL_PRESETS].sort(
  (a, b) => a.name.localeCompare(b.name),
);

// ---------- helpers ----------

export function hexToRgba(hex: string, opacityPct: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#000000";
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const a = Math.max(0, Math.min(100, opacityPct)) / 100;
  if (a >= 1) return hex;
  return `rgba(${r},${g},${b},${round(a, 3)})`;
}

function round(n: number, places = 2): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Long words and URLs must break instead of overflowing the frame on a
 * phone. `overflow-wrap:break-word` survives in live Janitor character
 * descriptions (see DATA-PLAN.md) and is not on Janitor's disabled list.
 * Flex/inline-block text also needs min-width:0 / max-width:100% below,
 * because break-word alone does not shrink an item's min-content size.
 */
const TEXT_WRAP = "overflow-wrap:break-word;";

// Markdown-lite: ***bold italic***, **bold**, *italic*,
// [label](https://…), line breaks.
function inlineHtml(text: string, c: Config): string {
  const strong = (inner: string) =>
    `<strong style="color:${c.strongColor};font-weight:${c.strongWeight};font-style:${c.strongItalic ? "italic" : "normal"};${TEXT_WRAP}">${inner}</strong>`;
  const em = (inner: string) =>
    `<em style="color:${c.emColor};font-weight:${c.emWeight};font-style:${c.emItalic ? "italic" : "normal"};${TEXT_WRAP}">${inner}</em>`;
  // Emphasis only; link labels run through this before the link itself
  // is parked in a placeholder (below).
  const emphasis = (s: string) =>
    s
      .replace(/\*\*\*([^*]+)\*\*\*/g, (_m, inner: string) => strong(em(inner)))
      .replace(/\*\*([^*]+)\*\*/g, (_m, inner: string) => strong(inner))
      .replace(/\*([^*]+)\*/g, (_m, inner: string) => em(inner));
  // Links are swapped for placeholders before emphasis runs on the
  // surrounding text, so a `*` inside an href can never pair with a
  // marker outside it and mangle the URL. NUL bytes are stripped from
  // the input first so user text can't forge a placeholder.
  const links: string[] = [];
  let out = escapeHtml(text.replace(/\u0000/g, ""));
  out = out.replace(
    /\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
    (_m, label: string, url: string) => {
      // The text was HTML-escaped above, so a quote in the URL is
      // already &quot; — but the href is an attribute context, so
      // percent-encode anything that could break out of it (quotes,
      // angle brackets, backtick) rather than relying on that. This
      // text can arrive via imported bundles/cards/saved designs and
      // is rendered in the preview, so it must never inject markup.
      const safeUrl = url
        .replace(/&quot;/g, "%22")
        .replace(/&lt;/g, "%3C")
        .replace(/&gt;/g, "%3E")
        .replace(/["'`<>]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
      links.push(
        `<a href="${safeUrl}" style="color:${c.linkColor};font-weight:${c.linkWeight};font-style:${c.linkItalic ? "italic" : "normal"};text-decoration:${c.linkUnderline ? "underline" : "none"};${TEXT_WRAP}">${emphasis(label)}</a>`,
      );
      return `\u0000${links.length - 1}\u0000`;
    },
  );
  out = emphasis(out);
  out = out.replace(
    /\u0000(\d+)\u0000/g,
    (_m, n: string) => links[Number(n)] ?? "",
  );
  return out.replace(/\n/g, "<br>");
}

/**
 * Deckled paper edge: a gentle irregular inset (well under half a percent
 * on every side, drifting slowly rather than zigzagging) so the edge
 * reads as torn paper without the old sawtooth absurdity. Renderers pair
 * it with a minimum padding so the clip never eats into text.
 */
const TORN_CLIP =
  "polygon(0.35% 0.45%,6% 0.22%,13% 0.38%,21% 0.18%,29% 0.34%,38% 0.2%,47% 0.36%,56% 0.18%,65% 0.32%,74% 0.2%,83% 0.36%,91% 0.22%,97% 0.4%,99.65% 0.7%,99.78% 8%,99.6% 17%,99.82% 27%,99.62% 37%,99.8% 47%,99.6% 57%,99.82% 67%,99.62% 77%,99.8% 87%,99.66% 95%,97% 99.62%,89% 99.78%,80% 99.6%,71% 99.8%,62% 99.62%,53% 99.8%,44% 99.6%,35% 99.8%,26% 99.62%,17% 99.8%,9% 99.64%,3% 99.8%,0.35% 99.3%,0.2% 91%,0.4% 81%,0.18% 71%,0.38% 61%,0.2% 51%,0.4% 41%,0.18% 31%,0.38% 21%,0.2% 11%)";

function clippedClip(cut: number): string {
  return `polygon(${cut}px 0,calc(100% - ${cut}px) 0,100% ${cut}px,100% calc(100% - ${cut}px),calc(100% - ${cut}px) 100%,${cut}px 100%,0 calc(100% - ${cut}px),0 ${cut}px)`;
}

function textureLayer(c: Config): string {
  const a = c.textureIntensity;
  if (c.texture === "none" || a <= 0) return "";
  const col = (pct: number) => hexToRgba(c.textureColor, (a * pct) / 100);
  switch (c.texture) {
    case "striations":
      return `repeating-linear-gradient(0deg,${col(14)} 0,${col(14)} 1px,transparent 1px,transparent 5px)`;
    case "reeds":
      return `repeating-linear-gradient(90deg,${col(30)} 0,${col(30)} 3px,transparent 3px,transparent 24px),repeating-linear-gradient(90deg,transparent 0,transparent 10px,${col(18)} 10px,${col(18)} 12px,transparent 12px,transparent 41px),repeating-linear-gradient(0deg,transparent 0,transparent 118px,${col(20)} 118px,${col(20)} 121px,transparent 121px,transparent 240px)`;
    case "mist":
      return `radial-gradient(ellipse 95% 40% at 15% 4%,${col(52)},transparent 70%),radial-gradient(ellipse 85% 36% at 86% 90%,${col(44)},transparent 70%),radial-gradient(ellipse 70% 26% at 50% 46%,${col(26)},transparent 72%),linear-gradient(180deg,transparent 62%,${col(30)} 100%)`;
    case "vignette":
      return `radial-gradient(ellipse 105% 90% at 50% 42%,transparent 48%,${col(92)} 100%)`;
    case "frost":
      return `radial-gradient(circle at 4% 2%,${col(72)},transparent 38%),radial-gradient(circle at 98% 4%,${col(60)},transparent 34%),radial-gradient(circle at 96% 98%,${col(66)},transparent 38%),radial-gradient(circle at 2% 96%,${col(54)},transparent 34%),linear-gradient(180deg,${col(34)},transparent 16%,transparent 86%,${col(30)})`;
    case "grain":
      return `repeating-linear-gradient(45deg,${col(10)} 0,${col(10)} 1px,transparent 1px,transparent 4px),repeating-linear-gradient(-45deg,${col(8)} 0,${col(8)} 1px,transparent 1px,transparent 5px)`;
    case "grid":
      return `linear-gradient(${col(22)} 1px,transparent 1px) 0 0/26px 26px,linear-gradient(90deg,${col(22)} 1px,transparent 1px) 0 0/26px 26px`;
    case "dots":
      return `radial-gradient(circle,${col(38)} 1.4px,transparent 1.6px) 0 0/11px 11px`;
    case "diagonal":
      return `repeating-linear-gradient(-45deg,${col(16)} 0,${col(16)} 2px,transparent 2px,transparent 8px)`;
    case "rings":
      return `repeating-radial-gradient(circle at 50% -6%,transparent 0,transparent 44px,${col(30)} 45px,${col(30)} 47px,transparent 48px)`;
    case "pinstripe":
      return `repeating-linear-gradient(90deg,${col(26)} 0,${col(26)} 1px,transparent 1px,transparent 9px)`;
    case "grille":
      // Window panes, not graph paper: wide bays, chunky mullions.
      return `repeating-linear-gradient(90deg,${col(58)} 0,${col(58)} 6px,transparent 6px,transparent 84px),repeating-linear-gradient(0deg,${col(46)} 0,${col(46)} 5px,transparent 5px,transparent 112px)`;
    case "hazard":
      return `repeating-linear-gradient(-45deg,${col(24)} 0,${col(24)} 12px,transparent 12px,transparent 24px)`;
    case "sunburst":
      return `repeating-conic-gradient(from -90deg at 50% -12%,${col(34)} 0deg,${col(34)} 5deg,transparent 5deg,transparent 11deg)`;
    case "checker":
      return `repeating-conic-gradient(${col(42)} 0% 25%,transparent 0% 50%) 0 0/38px 38px`;
    case "bricks":
      return `linear-gradient(${col(40)} 2px,transparent 2px) 0 0/64px 30px,linear-gradient(90deg,${col(40)} 2px,transparent 2px) 0 0/64px 30px,linear-gradient(90deg,${col(40)} 2px,transparent 2px) 32px 15px/64px 30px`;
    case "scanlines":
      return `repeating-linear-gradient(0deg,rgba(0,0,0,0.34) 0,rgba(0,0,0,0.34) 1px,transparent 1px,transparent 4px),repeating-linear-gradient(90deg,${col(10)} 0,${col(10)} 1px,transparent 1px,transparent 3px)`;
    case "rain":
      // Fine, sparse, near-vertical: weather in the background, not
      // scratches across the frame. Two faint layers at different
      // pitches so no single stripe rhythm stands out.
      return `repeating-linear-gradient(99deg,transparent 0,transparent 46px,${col(16)} 46px,${col(16)} 47px,transparent 47px,transparent 97px),repeating-linear-gradient(99deg,transparent 0,transparent 71px,${col(10)} 71px,${col(10)} 72px,transparent 72px,transparent 149px)`;
    case "blinds":
      // Venetian-blind shadow: broad soft horizontal bands, darker at
      // each slat's lower edge, like streetlight through office blinds.
      return `repeating-linear-gradient(180deg,transparent 0,transparent 34px,${col(20)} 46px,${col(34)} 54px,transparent 58px)`;
    case "snow":
      return `radial-gradient(circle,${col(80)} 1.8px,transparent 2.4px) 0 0/86px 86px,radial-gradient(circle,${col(55)} 1.2px,transparent 1.8px) 43px 31px/64px 64px,radial-gradient(circle,${col(38)} 2.6px,transparent 3.4px) 19px 57px/132px 132px`;
    case "gingham":
      return `repeating-linear-gradient(90deg,${col(26)} 0,${col(26)} 22px,transparent 22px,transparent 44px),repeating-linear-gradient(0deg,${col(26)} 0,${col(26)} 22px,transparent 22px,transparent 44px)`;
    case "damask":
      return `repeating-linear-gradient(45deg,${col(20)} 0,${col(20)} 1px,transparent 1px,transparent 34px),repeating-linear-gradient(-45deg,${col(20)} 0,${col(20)} 1px,transparent 1px,transparent 34px),radial-gradient(circle,${col(30)} 2px,transparent 2.8px) 17px 17px/34px 34px`;
    case "cork":
      return `radial-gradient(circle,${col(34)} 1.6px,transparent 2.2px) 0 0/17px 17px,radial-gradient(circle,${col(24)} 2.4px,transparent 3.2px) 8px 11px/29px 29px,radial-gradient(circle,${col(18)} 1.1px,transparent 1.6px) 4px 6px/11px 11px`;
    case "halftone":
      return `radial-gradient(circle,${col(52)} 1.7px,transparent 2.1px) 0 0/9px 9px`;
    case "wood":
      return `repeating-linear-gradient(0deg,transparent 0,transparent 46px,${col(30)} 46px,${col(30)} 48px,transparent 48px,transparent 96px),repeating-linear-gradient(0deg,${col(10)} 0,${col(10)} 1px,transparent 1px,transparent 7px)`;
    case "waves":
      // Wide, shallow swells — at the old 44px pitch these read as
      // fish scales rather than water.
      return `radial-gradient(circle at 50% 0,transparent 66%,${col(22)} 68%,${col(22)} 74%,transparent 76%) 0 0/88px 34px,radial-gradient(circle at 50% 0,transparent 66%,${col(13)} 68%,${col(13)} 74%,transparent 76%) 44px 17px/88px 34px`;
    case "diamonds":
      return `repeating-linear-gradient(45deg,${col(26)} 0,${col(26)} 1px,transparent 1px,transparent 30px),repeating-linear-gradient(-45deg,${col(26)} 0,${col(26)} 1px,transparent 1px,transparent 30px)`;
    case "gears":
      // Steampunk gear train: two meshing sizes. Each gear is a ring
      // (radial) over conic spokes, so the spokes read as teeth where
      // they cross the ring; a hub dot finishes it. Tiled offsets put
      // the small gear in the big one's gaps.
      return `radial-gradient(circle,${col(70)} 5px,transparent 6px) 0 0/168px 168px,radial-gradient(circle,transparent 52px,${col(58)} 53px,${col(58)} 66px,transparent 67px) 0 0/168px 168px,repeating-conic-gradient(from 0deg at 50% 50%,${col(24)} 0deg,${col(24)} 9deg,transparent 9deg,transparent 30deg) 0 0/168px 168px,radial-gradient(circle,${col(60)} 4px,transparent 5px) 84px 84px/168px 168px,radial-gradient(circle,transparent 30px,${col(38)} 31px,${col(38)} 40px,transparent 41px) 84px 84px/168px 168px,repeating-conic-gradient(from 15deg at 50% 50%,${col(20)} 0deg,${col(20)} 11deg,transparent 11deg,transparent 36deg) 84px 84px/168px 168px`;
    case "stars":
      return `radial-gradient(circle,${col(85)} 1.6px,transparent 2.2px) 0 0/74px 74px,radial-gradient(circle,${col(55)} 1.1px,transparent 1.7px) 37px 29px/58px 58px,radial-gradient(circle,${col(40)} 2.4px,transparent 3.2px) 18px 52px/118px 118px`;
    default:
      return "";
  }
}

function backgroundValue(c: Config): string {
  const b1 = hexToRgba(c.bgColor1, c.bgOpacity);
  const b2 = hexToRgba(c.bgColor2, c.bgOpacity);
  const b3 = hexToRgba(c.bgColor3, c.bgOpacity);
  let base: string;
  switch (c.bgType) {
    case "solid":
      base = b1;
      break;
    case "radial":
      base = `radial-gradient(ellipse 120% 90% at 50% 0%,${b2},${b1} 55%,${b3} 100%)`;
      break;
    case "layered":
      base = `radial-gradient(ellipse 90% 55% at 50% -10%,${b2},transparent 70%),linear-gradient(${c.bgAngle}deg,${b1},${b3} 88%)`;
      break;
    default:
      base = `linear-gradient(${c.bgAngle}deg,${b1},${b2} 58%,${b3})`;
  }
  // End fade: one vertical wash over the whole background — base
  // gradient and texture alike. The wash used to sit under the
  // texture so frost/mist would read on top of the darkening, but a
  // pale texture (white frost at up to ~0.6 alpha in the corners)
  // painted over the fade lightened it back out: at 100% strength
  // the end of a frosted blue bio came out pale pink/mauve instead
  // of dark red, and no strength could fix it, because the white
  // layer was always last. Above the texture, the fade darkens the
  // background itself; the texture still shows wherever the fade
  // is weak and gives way as the fade deepens, which is what
  // "darker toward the end" means. Strength 0 emits no layer at
  // all, so designs without a fade export byte-identically to
  // before. The wash is only the frame's share of the fade —
  // panels, blocks, headings, rules, and dividers follow the same
  // ramp when the carry-through is on (see the end-fade section
  // below); with it off, intended surfaces like blue collapsibles
  // stay exactly as set while the background deepens around them.
  const fade = endFadeGradient(c);
  const tex = textureLayer(c);
  return [fade, tex, base].filter(Boolean).join(",");
}

// ---------- end fade ----------
// One ramp drives every surface the fade touches: the frame wash
// (backgroundValue), each section panel's background gradient, the
// blocks inside a section, headings, rules, ornaments, accents, and
// the dividers between sections. The first version ramped the frame
// by page height but tinted panels flat, by section count, toward a
// near-black red — so the gaps between panels went plum while the
// panels themselves stepped through flat muddy taupe and the
// headings stayed their original color. Inconsistent, and not
// obvious. Now every surface samples the same eased ramp at its
// estimated position down the page, panels carry the ramp as a
// gradient across their own height so adjacent panels meet without
// a step, and the fade color is used at a vivid saturation so the
// hue reads as itself at every depth.

/** Panels take this share of the frame wash's alpha: enough to read
 *  clearly as the fade color, soft enough that panel text keeps its
 *  contrast (a light parchment panel at full frame alpha would go
 *  near-black under dark text). */
const END_FADE_PANEL_FACTOR = 0.62;

function parseHexColor(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * The fade color as rendered: the chosen hue at a saturation and
 * lightness where it actually reads as that hue. A near-black pick
 * like #30060a mixed into a light panel only greys it; lifted to
 * the same hue at 20% lightness (#5b0b14) it tints the panel red.
 * Picks that are already vivid pass through unchanged, so the
 * color in the picker is the color on the page for any saturated
 * choice — only very dark, pale, or grey picks are lifted.
 */
export function endFadeColor(c: Config): string {
  const rgb = parseHexColor(c.bgEndFadeColor);
  if (!rgb) return c.bgEndFadeColor;
  const [r, g, b] = rgb.map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  if (saturation >= 0.45 && lightness >= 0.16 && lightness <= 0.42) {
    return c.bgEndFadeColor;
  }
  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }
  if (hue < 0) hue += 360;
  // A near-grey pick stays grey — only its lightness is lifted
  // into the range where the wash reads. Any real hue is boosted
  // to full saturation so the tint reads as that color.
  const s = saturation < 0.08 ? saturation : Math.max(saturation, 0.62);
  const l = Math.max(0.2, Math.min(0.34, lightness));
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - chroma / 2;
  const sector = Math.floor(hue / 60) % 6;
  const channels: [number, number, number][] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ];
  const [cr, cg, cb] = channels[sector]!;
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(cr)}${toHex(cg)}${toHex(cb)}`;
}

function endFadeStrength01(c: Config): number {
  return Math.max(0, Math.min(100, c.bgEndFadeStrength)) / 100;
}

function endFadeStart01(c: Config): number {
  return Math.max(0, Math.min(95, c.bgEndFadeStart)) / 100;
}

/**
 * Frame-wash alpha at a fraction of the page height, 0..1. The ramp
 * eases out (fast at first, settling into full strength) so the
 * last sections sit in the deep end of the fade instead of only
 * the final edge reaching it — with a straight ramp the Content
 * Warnings heading, a screen above the bottom, was barely tinted.
 */
export function endFadeAlphaAt(c: Config, pageFraction: number): number {
  const strength = endFadeStrength01(c);
  if (strength <= 0) return 0;
  const start = endFadeStart01(c);
  const t = Math.max(0, Math.min(1, (pageFraction - start) / (1 - start)));
  return strength * (1 - Math.pow(1 - t, 1.5));
}

/** Panel/block tint amount at a page fraction (0 when the panel
 *  carry-through is off or the fade is). */
function endFadePanelAlphaAt(c: Config, pageFraction: number): number {
  return c.bgEndFadePanels
    ? endFadeAlphaAt(c, pageFraction) * END_FADE_PANEL_FACTOR
    : 0;
}

/** The frame wash as a multi-stop gradient sampling the eased ramp,
 *  so the gaps between panels deepen at the same rate the panels
 *  themselves do. Empty when the fade is off. */
function endFadeGradient(c: Config): string {
  if (endFadeStrength01(c) <= 0) return "";
  const start = endFadeStart01(c);
  const color = endFadeColor(c);
  const stops = [0, 0.35, 0.7, 1].map((t) => {
    const pos = start + t * (1 - start);
    const alpha = endFadeAlphaAt(c, pos);
    return `${hexToRgba(color, alpha * 100)} ${round(pos * 100, 1)}%`;
  });
  return `linear-gradient(180deg,${stops.join(",")})`;
}

export interface EndFadePosition {
  /** Estimated top and bottom of the section as fractions of the
   *  whole description height. */
  top: number;
  bottom: number;
}

function estimateTextHeight(
  text: string,
  c: Config,
  widthPx: number,
  size: number = c.bodySize,
): number {
  if (!text.trim()) return 0;
  const charsPerLine = Math.max(20, widthPx / (size * 0.5));
  const paragraphs = text.split(/\n\s*\n/);
  let lines = 0;
  for (const para of paragraphs) {
    const explicit = para.split("\n");
    for (const line of explicit) {
      lines += Math.max(1, Math.ceil(line.length / charsPerLine));
    }
  }
  return lines * size * c.lineHeight + Math.max(0, paragraphs.length - 1) * c.paraGap;
}

function estimateBlockHeight(block: Block, c: Config, widthPx: number): number {
  switch (block.type) {
    case "collapsible":
      return (
        62 +
        (block.startOpen
          ? estimateTextHeight(block.body, c, widthPx - 32, block.textSize ?? c.bodySize) + 28
          : 0)
      );
    case "warning":
      return (
        76 +
        estimateTextHeight(block.body, c, widthPx - 36, block.textSize ?? c.bodySize) +
        block.tiers.length * 36
      );
    case "callout":
      return 48 + estimateTextHeight(block.body, c, widthPx - 32, block.textSize ?? c.bodySize);
    case "chipRow":
      return Math.ceil(Math.max(1, block.chips.length) / 3) * 40 + 16;
    case "metaStrip":
      return Math.ceil(Math.max(1, block.items.length) / 3) * 34 + 28;
    case "sectionHeader":
      return 72;
    case "divider":
      return block.spaceAbove + block.spaceBelow + 18;
    case "image": {
      const factor =
        block.layout === "duo" || block.layout === "triptych"
          ? 0.85
          : block.layout === "strip"
            ? 0.75
            : 1;
      return block.height * factor + (block.caption.trim() ? 34 : 0) + 32;
    }
    case "waxSeal":
      return block.size + 32;
  }
}

function estimateSectionHeight(c: Config, section: Section): number {
  const ec: Config = { ...c, ...(section.style ?? {}) };
  const frameWidth = (ec.fullWidth ? 720 : ec.maxWidth) - 2 * ec.paddingX;
  const innerWidth = Math.max(
    160,
    frameWidth - (ec.sectionPanel ? 2 * ec.panelPadding : 0),
  );
  let height = ec.sectionPanel ? 2 * ec.panelPadding : 0;
  if (section.heading.trim()) {
    height +=
      ec.headingSize * ec.headingLineHeight +
      ec.headingMarginTop +
      ec.headingMarginBottom +
      12;
  }
  height += estimateTextHeight(section.body, ec, innerWidth);
  for (const block of section.blocks ?? []) {
    height += estimateBlockHeight(block, ec, innerWidth);
  }
  return Math.max(40, height);
}

/**
 * Where each section sits down the page, as fractions of the total
 * height, estimated from content length. The frame wash ramps by
 * real page height; sampling the same ramp at these estimated
 * positions keeps panels, blocks, and gaps in step even when
 * sections are wildly unequal heights (the old index-based ramp
 * tinted a short last section and a long one identically, and
 * disagreed with the wash wherever heights varied). Banner, title,
 * subtitle, and footer weights follow the load sequence, so moved
 * frame pieces still land roughly where they render.
 */
export function endFadePositions(
  c: Config,
  sections: Section[],
): EndFadePosition[] {
  const matterHeight: Record<MatterKind, number> = {
    banner: c.bannerUrl.trim()
      ? c.bannerHeight + (c.captionText.trim() ? 52 : 22)
      : 0,
    title: c.titleText.trim()
      ? c.titleSize * c.titleLineHeight + (c.subtitleText.trim() ? 6 : 22)
      : 0,
    subtitle: c.subtitleText.trim()
      ? c.subtitleSize * c.subtitleLineHeight + 24
      : 0,
    footer: c.footerText.trim()
      ? c.footerMarginTop + c.footerSize * c.footerLineHeight
      : 0,
  };
  const sequence = loadSequence(c, sections.length);
  const weights = sequence.map((item) =>
    item.kind === "section"
      ? estimateSectionHeight(c, sections[item.index]!)
      : matterHeight[item.matter],
  );
  const gapWeight = c.divider === "none" ? c.sectionGap : c.sectionGap * 2 + 16;
  let total = 2 * c.paddingY;
  sequence.forEach((item, i) => {
    const prev = sequence[i - 1];
    if (prev?.kind === "section" && item.kind === "section") total += gapWeight;
    total += weights[i]!;
  });
  const positions: EndFadePosition[] = sections.map(() => ({ top: 0, bottom: 1 }));
  let cursor = c.paddingY;
  sequence.forEach((item, i) => {
    const prev = sequence[i - 1];
    if (prev?.kind === "section" && item.kind === "section") cursor += gapWeight;
    const height = weights[i]!;
    if (item.kind === "section") {
      positions[item.index] = {
        top: total > 0 ? cursor / total : 0,
        bottom: total > 0 ? (cursor + height) / total : 1,
      };
    }
    cursor += height;
  });
  return positions;
}

/**
 * A section's effective config with its surfaces tinted toward the
 * fade color by `amount` (the panel alpha at the position this
 * config represents). Panel and paper colors and the cycling
 * accents take the full amount; headings, rules, ornaments, and
 * text accents take a share of it, guarded so tinting never makes
 * text harder to read against the tinted surface than it was
 * untinted. Explicit per-section color overrides are left alone —
 * a color set for one section was chosen for that section.
 * Returns the config untouched when the fade or the panel
 * carry-through is off.
 */
function endFadeTintConfig(
  ec: Config,
  amount: number,
  overrides: SectionStyle = {},
): Config {
  if (!ec.bgEndFadePanels || amount <= 0) return ec;
  const fade = endFadeColor(ec);
  const tint = (hex: string, share = 1) => mixHex(hex, fade, amount * share);
  // The surface text sits on, for the contrast guard: the tinted
  // panel when there is one, else the frame color under the wash.
  const surface = ec.sectionPanel
    ? tint(ec.panelTexture === "paper" ? ec.panelPaperColor : ec.panelBgColor)
    : mixHex(ec.bgColor1, fade, Math.min(1, amount / END_FADE_PANEL_FACTOR));
  const untintedSurface = ec.sectionPanel
    ? ec.panelTexture === "paper"
      ? ec.panelPaperColor
      : ec.panelBgColor
    : ec.bgColor1;
  // Decorative colors (rules, ornaments, dividers) may tint
  // further than text: their floor is the large-text ratio, so
  // they join the fade instead of staying their top-of-page hue.
  const guarded = (hex: string, share: number, floor = 4.65): string => {
    let candidate = tint(hex, share);
    const before = contrastRatio(hex, surface);
    const after = contrastRatio(candidate, surface);
    if (before !== null && after !== null && after < before) {
      candidate = hex;
    }
    // The tinted surface is darker (or redder) than the one the
    // color was chosen against, so even an untinted accent can
    // lose contrast down the page. Deepen or lighten the tinted
    // color until it reads as well as it did before the fade —
    // the fade should never create a readability warning the
    // design did not already have.
    // A small margin over the threshold: the surface here is an
    // approximation of the rendered panel (opacity, texture
    // gradients), and landing exactly on 4.5 measures under it.
    const target = Math.min(
      floor,
      (contrastRatio(hex, untintedSurface) ?? floor) + 0.15,
    );
    if ((contrastRatio(candidate, surface) ?? 0) >= target) return candidate;
    const toward =
      (contrastRatio("#ffffff", surface) ?? 0) >=
      (contrastRatio("#000000", surface) ?? 0)
        ? "#ffffff"
        : "#000000";
    for (let step = 1; step <= 7; step++) {
      const adjusted = mixHex(candidate, toward, step / 10);
      if ((contrastRatio(adjusted, surface) ?? 0) >= target) return adjusted;
    }
    return mixHex(candidate, toward, 0.7);
  };
  const keep = <K extends keyof SectionStyle>(key: K, value: Config[K]): Config[K] =>
    overrides[key] !== undefined ? ec[key] : value;
  return {
    ...ec,
    panelBgColor: tint(ec.panelBgColor),
    panelPaperColor: tint(ec.panelPaperColor),
    panelBorderColor: keep("panelBorderColor", tint(ec.panelBorderColor, 0.9)),
    panelTapeColor: keep("panelTapeColor", tint(ec.panelTapeColor, 0.7)),
    accent1: tint(ec.accent1),
    accent2: tint(ec.accent2),
    accent3: tint(ec.accent3),
    accent4: tint(ec.accent4),
    headingColor: keep("headingColor", guarded(ec.headingColor, 0.85)),
    headingShadowColor: keep("headingShadowColor", tint(ec.headingShadowColor, 0.7)),
    ruleColor: keep("ruleColor", guarded(ec.ruleColor, 0.85, 3.15)),
    ornamentColor: keep("ornamentColor", guarded(ec.ornamentColor, 0.85, 3.15)),
    dividerColor: guarded(ec.dividerColor, 0.85, 3.15),
    strongColor: keep("strongColor", guarded(ec.strongColor, 0.5)),
    emColor: keep("emColor", guarded(ec.emColor, 0.5)),
    linkColor: keep("linkColor", guarded(ec.linkColor, 0.5)),
    blockquoteColor: keep("blockquoteColor", guarded(ec.blockquoteColor, 0.6)),
    listMarkerColor: keep("listMarkerColor", guarded(ec.listMarkerColor, 0.6)),
    dropCapColor: keep("dropCapColor", guarded(ec.dropCapColor, 0.6)),
  };
}

/**
 * The gradient layer that carries a section panel from its top
 * tint to its bottom tint, laid over the panel surface. The
 * surface itself is built from a config tinted at the section's
 * top, so this layer only adds the difference between top and
 * bottom — the panel's total tint at any height matches the ramp,
 * and the bottom of one panel meets the top of the next with no
 * step. Empty when there is nothing to add.
 */
function endFadePanelOverlay(
  c: Config,
  position: EndFadePosition,
): string {
  const top = endFadePanelAlphaAt(c, position.top);
  const bottom = endFadePanelAlphaAt(c, position.bottom);
  if (bottom <= 0.001) return "";
  const fade = endFadeColor(c);
  // Alpha that, over a surface already tinted `top`, lands at
  // `bottom`: bottom = top + (1 - top) * overlay.
  const overlayBottom =
    top >= 1 ? 0 : Math.max(0, (bottom - top) / (1 - top));
  if (overlayBottom <= 0.001) return "";
  return `linear-gradient(180deg,${hexToRgba(fade, 0)},${hexToRgba(fade, overlayBottom * 100)})`;
}

function ruleHtml(c: Config, accent: string | null, margin: string): string {
  const color = hexToRgba(accent ?? c.ruleColor, c.ruleOpacity);
  const width = c.headingRule === "sides" ? "100%" : `${c.ruleLength}%`;
  // The margin shorthand carries the auto side margins that center the
  // rule; emitting margin-left/right longhands before it only duplicated
  // the property, since the shorthand overrode them.
  return `<div style="width:${width};margin:${margin};border-top:${c.ruleWidth}px ${c.ruleStyle} ${color};height:0;line-height:0;font-size:0;">&nbsp;</div>`;
}

/**
 * Static text treatments, all inline-expressible. Foil clips a gradient
 * to the glyphs and keeps the plain color declared first as the fallback
 * for anything that drops background-clip. Chromatic is the still version
 * of a split-shadow hover effect — the hover itself cannot be expressed
 * inline, so nothing here moves.
 */
function textEffectCss(effect: string, effectColor: string): string {
  switch (effect) {
    case "engraved":
      return "text-shadow:0 -1px 1px rgba(0,0,0,0.85),0 1px 0 rgba(255,255,255,0.16);";
    case "neon":
      // White-hot core, saturated tube, wide halo — a sign, not a blur.
      return (
        `text-shadow:0 0 2px rgba(255,255,255,0.9),0 0 6px ${effectColor},` +
        `0 0 14px ${effectColor},0 0 28px ${hexToRgba(effectColor, 75)},` +
        `0 0 48px ${hexToRgba(effectColor, 45)};`
      );
    case "pixel":
      return `text-shadow:2px 2px 0 ${effectColor},4px 4px 0 rgba(0,0,0,0.38);`;
    case "sticker":
      return (
        `text-shadow:2px 0 ${effectColor},-2px 0 ${effectColor},` +
        `0 2px ${effectColor},0 -2px ${effectColor},` +
        `2px 2px ${effectColor},-2px -2px ${effectColor},` +
        `2px -2px ${effectColor},-2px 2px ${effectColor},` +
        `4px 5px 0 rgba(0,0,0,0.35);`
      );
    case "chromatic":
      return `text-shadow:2px 0 ${effectColor},-2px 0 ${mixHex(effectColor, "#2e7f9e", 0.72)};`;
    case "embossed":
      // Raised lettering: light rim above, soft shadow below. Reads on
      // dark ink; the effect color tints the rim.
      return (
        `text-shadow:0 -1px 0 ${hexToRgba(effectColor, 85)},` +
        `0 1px 1px rgba(0,0,0,0.55),0 2px 3px rgba(0,0,0,0.35);`
      );
    case "underline-fade":
      // Gradient bottom rule painted behind the text's lower edge —
      // background, not border, so it fades out at both ends.
      return (
        `background-image:linear-gradient(90deg,transparent,${effectColor} 18%,` +
        `${effectColor} 82%,transparent);background-repeat:no-repeat;` +
        `background-position:0 100%;background-size:100% 3px;padding-bottom:5px;`
      );
    case "double-shadow":
      return (
        `text-shadow:2px 2px 0 ${hexToRgba(effectColor, 80)},` +
        `4px 4px 0 rgba(0,0,0,0.32);`
      );
    case "foil": {
      const light = mixHex(effectColor, "#ffffff", 0.55);
      const dark = mixHex(effectColor, "#000000", 0.42);
      return (
        `background-image:linear-gradient(180deg,${light} 0%,${effectColor} 52%,${dark} 100%);` +
        "-webkit-background-clip:text;background-clip:text;" +
        "-webkit-text-fill-color:transparent;"
      );
    }
    default:
      return "";
  }
}

function headingHtml(
  c: Config,
  text: string,
  accent: string | null,
  overrides: SectionStyle = {},
): string {
  // The cycling per-section accent tints heading/rule/ornament, but an
  // explicit per-section color override always wins over the accent.
  const headingAccent = overrides.headingColor !== undefined ? null : accent;
  const ruleAccent = overrides.ruleColor !== undefined ? null : accent;
  const ornamentAccent = overrides.ornamentColor !== undefined ? null : accent;
  const color = headingAccent ?? c.headingColor;
  const shadow =
    c.headingEffect !== "none"
      ? textEffectCss(c.headingEffect, c.headingEffectColor)
      : c.headingShadowBlur > 0
        ? `text-shadow:0 0 ${c.headingShadowBlur}px ${hexToRgba(c.headingShadowColor, c.headingShadowOpacity)};`
        : "";
  const orn = c.ornament.trim()
    ? `<span style="color:${ornamentAccent ?? c.ornamentColor};">${escapeHtml(c.ornament.trim())}</span>&nbsp;&nbsp;`
    : "";
  const ornAfter = c.ornament.trim()
    ? `&nbsp;&nbsp;<span style="color:${ornamentAccent ?? c.ornamentColor};">${escapeHtml(c.ornament.trim())}</span>`
    : "";
  const inner = `${orn}${escapeHtml(text)}${ornAfter}`;
  const sides = c.headingRule === "sides";
  // With side rules the flex wrapper carries the heading margins, so the
  // heading itself gets margin:0 — as its only margin declaration, not a
  // second one appended after the usual heading margins.
  const style =
    `font-family:${c.headingFont};font-size:${c.headingSize}px;font-weight:${c.headingWeight};` +
    `font-style:${c.headingItalic ? "italic" : "normal"};text-transform:${c.headingTransform};` +
    `letter-spacing:${c.headingSpacing}px;color:${color};text-align:${c.headingAlign};` +
    `line-height:${c.headingLineHeight};${TEXT_WRAP}` +
    `margin:${sides ? "0" : `${c.headingMarginTop}px 0 ${c.headingMarginBottom}px 0`};${shadow}`;
  if (sides) {
    // Margins, not flex gap: Janitor disables gap properties. The heading
    // wraps (min-width:0 lets the flex item shrink below its longest
    // word) instead of clipping against the frame edge on phones; the
    // side rules give up their width first.
    const lineStyle =
      `flex:1;min-width:0;border-top:${c.ruleWidth}px ${c.ruleStyle} ` +
      `${hexToRgba(ruleAccent ?? c.ruleColor, c.ruleOpacity)};height:0;line-height:0;font-size:0;`;
    const lineLeft = `<div style="${lineStyle}margin-right:16px;">&nbsp;</div>`;
    const lineRight = `<div style="${lineStyle}margin-left:16px;">&nbsp;</div>`;
    return `<div style="display:flex;align-items:center;margin:${c.headingMarginTop}px 0 ${c.headingMarginBottom}px 0;">${lineLeft}<div style="${style}min-width:0;">${inner}</div>${lineRight}</div>`;
  }
  const above = c.headingRule === "above" || c.headingRule === "both"
    ? ruleHtml(c, ruleAccent, `0 auto 12px auto`)
    : "";
  const below = c.headingRule === "below" || c.headingRule === "both"
    ? ruleHtml(c, ruleAccent, `-6px auto ${c.headingMarginBottom}px auto`)
    : "";
  return `${above}<div style="${style}">${inner}</div>${below}`;
}

function paragraphsHtml(
  c: Config,
  body: string,
  dropCapHere: boolean,
  applyClosing = false,
): string {
  const paras = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const paraStyle = (i: number, closing: boolean, indent: number) =>
    `margin:0 0 ${i === paras.length - 1 ? 0 : c.paraGap}px 0;` +
    `text-indent:${closing ? 0 : indent}em;` +
    (closing
      ? `text-align:${c.closingAlign};font-style:${c.closingItalic ? "italic" : "normal"};`
      : "") +
    TEXT_WRAP;

  // Blockquote: consecutive lines starting with "> ".
  const quoteHtml = (lines: string[], i: number): string => {
    const inner = lines
      .map((line) => inlineHtml(line.replace(/^>\s?/, ""), c))
      .join("<br>");
    const accent = c.blockquoteColor;
    const base =
      `margin:0 0 ${i === paras.length - 1 ? 0 : c.paraGap}px 0;${TEXT_WRAP}`;
    if (c.blockquoteStyle === "panel") {
      return (
        `<blockquote style="${base}padding:12px 16px;box-sizing:border-box;` +
        `background:${hexToRgba(accent, 14)};border:1px solid ${hexToRgba(accent, 45)};` +
        `border-left:4px solid ${accent};border-radius:${c.panelRadius}px;` +
        `font-style:italic;">${inner}</blockquote>`
      );
    }
    if (c.blockquoteStyle === "ledger") {
      return (
        `<blockquote style="${base}padding:10px 14px;box-sizing:border-box;` +
        `border-top:1px solid ${hexToRgba(accent, 60)};` +
        `border-bottom:3px double ${hexToRgba(accent, 60)};` +
        `font-family:'JetBrains Mono','Courier New',monospace;` +
        `font-size:${Math.max(12, c.bodySize - 1)}px;">${inner}</blockquote>`
      );
    }
    if (c.blockquoteStyle === "plain") {
      return `<blockquote style="${base}padding:0 0 0 18px;font-style:italic;">${inner}</blockquote>`;
    }
    return (
      `<blockquote style="${base}padding:2px 0 2px 16px;` +
      `border-left:3px solid ${accent};font-style:italic;">${inner}</blockquote>`
    );
  };

  // Lists: "- ", "* ", "• " bullets or "1. " numbered lines.
  const listHtml = (lines: string[], i: number, numbered: boolean): string => {
    const marker =
      c.listStyle === "dash" ? "—" : c.listStyle === "diamond" ? "◆" : "";
    const items = lines
      .map((line) => {
        const text = line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "");
        const custom = !numbered && marker
          ? `<span style="color:${c.listMarkerColor};font-weight:700;">${marker}&nbsp;&nbsp;</span>`
          : "";
        return (
          `<li style="margin:0 0 6px 0;${TEXT_WRAP}` +
          (custom ? "list-style:none;padding-left:1.4em;text-indent:-1.4em;" : "") +
          `">${custom}${inlineHtml(text, c)}</li>`
        );
      })
      .join("");
    const tag = numbered || c.listStyle === "number" ? "ol" : "ul";
    const listStyle = marker && !numbered
      ? "list-style:none;padding-left:0;"
      : `list-style-type:${tag === "ol" ? "decimal" : "disc"};padding-left:1.5em;`;
    return (
      `<${tag} style="margin:0 0 ${i === paras.length - 1 ? 0 : c.paraGap}px 0;` +
      `${listStyle}${TEXT_WRAP}">${items}</${tag}>`
    );
  };

  return paras
    .map((p, i) => {
      const lines = p.split("\n").map((line) => line.trim()).filter(Boolean);
      const closing =
        applyClosing &&
        c.closingAlign !== "none" &&
        i >= paras.length - Math.max(1, Math.min(3, Math.round(c.closingCount)));
      if (!closing && lines.length && lines.every((line) => line.startsWith(">"))) {
        return quoteHtml(lines, i);
      }
      const bullet = /^\s*[-*•]\s+\S/;
      const numberedLine = /^\s*\d+[.)]\s+\S/;
      if (
        !closing &&
        lines.length &&
        (lines.every((line) => bullet.test(line)) ||
          lines.every((line) => numberedLine.test(line)))
      ) {
        return listHtml(lines, i, lines.every((line) => numberedLine.test(line)));
      }
      let content = inlineHtml(p, c);
      if (dropCapHere && i === 0 && p.length > 1 && !p.startsWith("*") && !p.startsWith("[")) {
        const first = escapeHtml(p.charAt(0));
        const rest = inlineHtml(p.slice(1), c);
        const gap = Math.max(0, c.dropCapGap);
        const anchored = c.bodyAlign === "center" || c.bodyAlign === "right";
        const placement = anchored
          ? `display:inline-block;vertical-align:${-c.dropCapTop}px;margin:0 ${gap}px 0 0;`
          : `float:left;margin:${c.dropCapTop}px ${gap}px 0 0;`;
        content =
          `<span style="${placement}font-family:${c.dropCapFont};font-size:${c.dropCapSize}em;` +
          `font-weight:${c.dropCapWeight};font-style:${c.dropCapItalic ? "italic" : "normal"};` +
          `line-height:${c.dropCapLineHeight};` +
          `color:${c.dropCapColor};">${first}</span>${rest}`;
      } else if (c.firstParaLeadIn && i === 0 && !p.startsWith("*") && !p.startsWith("[")) {
        // Small-caps lead-in: the first few words set apart, classic
        // book typography. Only plain opening words qualify, so bold /
        // link markup at the start is never split.
        const match = /^((?:[A-Za-z0-9'’-]+[ ,]*){1,5})/.exec(p);
        if (match && match[1]!.trim().length >= 2 && match[1]!.length < p.length) {
          const lead = match[1]!;
          content =
            `<span style="font-variant:small-caps;letter-spacing:0.06em;` +
            `font-weight:${Math.max(c.bodyWeight, 600)};">${inlineHtml(lead, c)}</span>` +
            inlineHtml(p.slice(lead.length), c);
        }
      }
      const indent = i === 0 ? 0 : c.firstLineIndent;
      return `<p style="${paraStyle(i, closing, indent)}">${content}</p>`;
    })
    .join("");
}

/**
 * A divider in the between-sections style. The footer divider reuses
 * this with its own kind and margins, so color, thickness, opacity, and
 * ornament size stay shared with the section divider.
 */
function dividerHtml(
  c: Config,
  kind: string = c.divider,
  marginTop: number = c.sectionGap,
  marginBottom: number = c.sectionGap,
): string {
  if (kind === "none") return "";
  const margin =
    marginTop === marginBottom
      ? `margin:${marginTop}px 0;`
      : `margin:${marginTop}px 0 ${marginBottom}px 0;`;
  if (kind === "ornament") {
    const glyph = c.ornament.trim() || "❦";
    return `<div style="${TEXT_WRAP}text-align:center;color:${hexToRgba(c.dividerColor, c.dividerOpacity)};font-size:${c.dividerOrnamentSize}px;line-height:1;${margin}">${escapeHtml(glyph)}&nbsp;&nbsp;${escapeHtml(glyph)}&nbsp;&nbsp;${escapeHtml(glyph)}</div>`;
  }
  if (kind === "hazard") {
    const stripe = hexToRgba(c.dividerColor, c.dividerOpacity);
    return `<div style="height:${Math.max(8, c.dividerWidth * 3)}px;${margin}background:repeating-linear-gradient(-45deg,${stripe} 0,${stripe} 11px,${c.bgColor1} 11px,${c.bgColor1} 22px);line-height:0;font-size:0;">&nbsp;</div>`;
  }
  if (kind === "iron") {
    return `<div style="height:${c.dividerWidth + 1}px;${margin}background:${hexToRgba(c.dividerColor, c.dividerOpacity)};box-shadow:0 1px 0 rgba(255,255,255,0.14),0 2px 3px rgba(0,0,0,0.5);line-height:0;font-size:0;">&nbsp;</div>`;
  }
  if (kind === "fade") {
    return `<div style="height:${c.dividerWidth}px;${margin}background:linear-gradient(90deg,transparent,${hexToRgba(c.dividerColor, c.dividerOpacity)},transparent);line-height:0;font-size:0;">&nbsp;</div>`;
  }
  if (kind === "taskbar") {
    // Retro desktop taskbar: Start block, clock block, beveled bar.
    const bar = c.dividerColor;
    return (
      `<div style="height:32px;${margin}line-height:0;font-size:0;` +
      `background:linear-gradient(180deg,${mixHex(c.accent1, "#ffffff", 0.35)},${c.accent1}) 5px 5px/96px 22px no-repeat,` +
      `linear-gradient(180deg,rgba(255,255,255,0.5),rgba(0,0,0,0.14)) calc(100% - 5px) 5px/68px 22px no-repeat,` +
      `linear-gradient(180deg,${mixHex(bar, "#ffffff", 0.42)},${bar} 45%,${mixHex(bar, "#000000", 0.22)});` +
      `box-shadow:inset 0 1px 0 rgba(255,255,255,0.85),inset 0 -1px 0 rgba(0,0,0,0.45),0 5px 12px rgba(0,0,0,0.35);">&nbsp;</div>`
    );
  }
  if (kind === "bulbs") {
    const bulb = hexToRgba(c.dividerColor, c.dividerOpacity);
    return `<div style="height:20px;${margin}line-height:0;font-size:0;background:radial-gradient(circle,${mixHex(c.dividerColor, "#ffffff", 0.55)} 3.5px,${bulb} 5px,transparent 6.5px) 0 50%/30px 20px repeat-x;filter:drop-shadow(0 0 6px ${bulb});">&nbsp;</div>`;
  }
  if (kind === "scallop") {
    const col = hexToRgba(c.dividerColor, c.dividerOpacity);
    return `<div style="height:15px;${margin}line-height:0;font-size:0;background:radial-gradient(circle at 50% 0,${col} 10px,transparent 11px) 0 0/26px 15px repeat-x;">&nbsp;</div>`;
  }
  return `<div style="height:0;${margin}border-top:${c.dividerWidth}px solid ${hexToRgba(c.dividerColor, c.dividerOpacity)};line-height:0;font-size:0;">&nbsp;</div>`;
}

const ACCENTS = ["accent1", "accent2", "accent3", "accent4"] as const;

// ---------- block rendering ----------
// Blocks render from the section's effective config (global values with
// per-section overrides merged) plus the section's cycling accent, so they
// follow the section's fonts and colors until a block field overrides them.

function mixHex(base: string, over: string, overWeight: number): string {
  const parse = (hex: string): [number, number, number] | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(base);
  const b = parse(over);
  if (!a || !b) return base;
  const w = Math.max(0, Math.min(1, overWeight));
  const channel = (i: number) =>
    Math.round(a[i]! + (b[i]! - a[i]!) * w).toString(16).padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/** Polaroid mat tone per variant; contrast warnings measure against it. */
export function polaroidMat(
  variant: "classic" | "evidence" | "zine" | "seance",
): string {
  return variant === "evidence"
    ? "#e8dcc0"
    : variant === "zine"
      ? "#17151a"
      : variant === "seance"
        ? "#d8d5cc"
        : "#f4efe4";
}

/** Default polaroid caption ink per variant (zine's black mat needs pale). */
export function polaroidCaptionInk(
  variant: "classic" | "evidence" | "zine" | "seance",
): string {
  return variant === "zine" ? "#ece6da" : "#2a2620";
}

/** Solid panel color for blocks: the section panel tint over the page bg. */
export function blockPanelBg(c: Config, sectionIndex = 0): string {
  // A sheet of paper is opaque: the paper surface ignores panel opacity,
  // so ink-on-paper contrast is measured against the paper tone itself.
  if (c.panelTexture === "paper") return c.panelPaperColor;
  // Cycled panels take accent1–4 by section position (see panelSurface),
  // so contrast is measured against the accent this section actually got.
  if (c.panelCycleColors)
    return [c.accent1, c.accent2, c.accent3, c.accent4][sectionIndex % 4]!;
  // Glass stays translucent whatever the opacity slider says, so contrast
  // is measured against the tint it actually lays over the frame.
  if (c.panelTexture === "glass")
    return mixHex(c.bgColor1, c.panelBgColor, Math.min(c.panelBgOpacity, 62) / 100);
  // The other named surfaces are solid panels: panel opacity does not
  // apply to them either (see panelSurface), so contrast is measured
  // against the panel color itself, never a composite over the frame
  // that would darken toward whatever sits behind the panel.
  if (c.panelTexture !== "none") return c.panelBgColor;
  return mixHex(c.bgColor1, c.panelBgColor, c.panelBgOpacity / 100);
}

/**
 * Parchment surface for a letter panel: a soft gradient with a faint
 * center fold crease, two horizontal fold lines, and a vignette
 * darkening toward the edges. Every shade derives from the paper
 * color itself (toward white for the light, toward black for the
 * shade and edge) so the sheet stays the hue the Paper color control
 * picked. The previous version mixed the shade 38% toward a fixed
 * tan (#a97c46) and the edge 50% toward a fixed brown (#6e5228):
 * in the wide editor preview the pale light/mid stops dominated and
 * the letter read cream, but on Janitor's narrower, taller column
 * the warm stop and brown vignette covered most of the sheet and
 * the same letter posted brown. The first hue-faithful pass still
 * shaded too deep (14% toward black, edge 30% toward black at 50%
 * alpha): averaged over a tall phone-width sheet that is ~#dbcdab
 * for the default #f1e0b8 — a tan sheet, not the chosen parchment,
 * and it still read dark brown on Janitor. So the shading is now
 * shallow (7% shade, edge 18% at 35% alpha starting further out)
 * and the sheet averages within a few points of the picked color
 * at any aspect ratio. The stack is fully opaque — panel opacity
 * never applies to paper — and ends in a solid layer of the paper
 * color inside the background shorthand itself, with panelSurface
 * also laying background-color under it, so no host parsing quirk
 * (reordered declarations, dropped longhand, stripped gradient
 * layers) can composite the sheet over the frame behind it and
 * darken it. Dark ink on the default tone passes contrast checks
 * against blockPanelBg.
 */
function paperBackground(c: Config): string {
  const base = c.panelPaperColor;
  const opacity = 100; // paper is opaque; panel opacity does not apply
  const light = hexToRgba(mixHex(base, "#ffffff", 0.35), opacity);
  const mid = hexToRgba(base, opacity);
  const warm = hexToRgba(mixHex(base, "#000000", 0.07), opacity);
  const edge = hexToRgba(mixHex(base, "#000000", 0.18), 35);
  const creaseDark = hexToRgba(mixHex(base, "#000000", 0.45), 10);
  const creaseLight = "rgba(255,252,240,0.35)";
  return (
    `linear-gradient(90deg,transparent 49.1%,${creaseDark} 49.75%,${creaseLight} 50.25%,transparent 50.9%),` +
    `linear-gradient(180deg,transparent 32.9%,${creaseDark} 33.3%,${creaseLight} 33.7%,transparent 34.1%,transparent 65.9%,${creaseDark} 66.3%,${creaseLight} 66.7%,transparent 67.1%),` +
    `radial-gradient(ellipse 108% 96% at 50% 44%,transparent 62%,${edge} 100%),` +
    `linear-gradient(158deg,${light} 0%,${mid} 46%,${warm} 100%),` +
    `linear-gradient(${base},${base})`
  );
}

function blockSectionBg(c: Config, sectionIndex = 0): string {
  return c.sectionPanel ? blockPanelBg(c, sectionIndex) : c.bgColor1;
}

function blockAccent(c: Config, accent: string | null, override: string | null): string {
  return override ?? accent ?? c.ruleColor;
}

function blockBorder(c: Config, accent: string | null): string {
  return hexToRgba(accent ?? c.panelBorderColor, c.panelBorderOpacity);
}

/** The most readable of the candidate text colors on a filled background. */
function readableOn(bg: string, candidates: string[]): string {
  let best = candidates[0] ?? "#ffffff";
  let bestRatio = -1;
  for (const candidate of candidates) {
    const ratio = contrastRatio(candidate, bg) ?? 0;
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = candidate;
    }
  }
  return best;
}

/**
 * Palette harmony helper: suggest readable bold / emphasis / link colors
 * derived from the design's own accents, measured against the panel the
 * text actually sits on. Each suggestion is the nearest accent-derived
 * tone that clears 4.5:1 on that panel (stepped toward black or white,
 * whichever direction the panel needs), so applying them never trades
 * harmony for legibility. Pure suggestion — nothing changes until the
 * user applies it.
 */
export interface PaletteHarmony {
  panelBg: string;
  strongColor: string;
  emColor: string;
  linkColor: string;
  ratios: { strong: number; em: number; link: number };
}

export function paletteHarmony(rawConfig: Config): PaletteHarmony {
  const c = sanitizeConfig(rawConfig);
  const panel = blockPanelBg(c);
  const toward =
    (contrastRatio("#ffffff", panel) ?? 0) >= (contrastRatio("#000000", panel) ?? 0)
      ? "#ffffff"
      : "#000000";
  const readable = (seed: string): string => {
    let color = seed;
    for (let step = 0; step <= 20; step++) {
      if ((contrastRatio(color, panel) ?? 0) >= 4.5) return color;
      color = mixHex(seed, toward, (step + 1) / 20);
    }
    return toward;
  };
  const strongColor = readable(c.headingColor);
  const emColor = readable(c.accent2);
  const linkSeed = c.accent1 === c.accent2 ? c.ruleColor : c.accent1;
  const linkColor = readable(linkSeed);
  return {
    panelBg: panel,
    strongColor,
    emColor,
    linkColor,
    ratios: {
      strong: contrastRatio(strongColor, panel) ?? 0,
      em: contrastRatio(emColor, panel) ?? 0,
      link: contrastRatio(linkColor, panel) ?? 0,
    },
  };
}

/**
 * Each block root carries its own field values in a data attribute, so
 * exported HTML brought back through In / Out restores the block exactly
 * instead of flattening it into anonymous text. Janitor may strip the
 * attribute when the bio is saved there; the visible markup is complete
 * inline-styled HTML either way and does not depend on it.
 */
function dataAttr(name: string, value: unknown): string {
  const json = JSON.stringify(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
  return ` ${name}='${json}'`;
}

function blockDataAttr(block: Block): string {
  return dataAttr("data-jce-block", block);
}

function blockParagraphs(
  c: Config,
  body: string,
  textSize: number | null,
  textColor: string | null,
  textAlign: "left" | "center" | "right" | "justify" | null = null,
): string {
  if (!body.trim()) return "";
  const bc: Config = {
    ...c,
    bodySize: textSize ?? c.bodySize,
    bodyColor: textColor ?? c.bodyColor,
    bodyAlign: textAlign ?? c.bodyAlign,
  };
  return (
    `<div style="font-family:${bc.bodyFont};font-size:${bc.bodySize}px;` +
    `font-weight:${bc.bodyWeight};font-style:${bc.bodyItalic ? "italic" : "normal"};` +
    `text-transform:${bc.bodyTransform};line-height:${bc.lineHeight};color:${bc.bodyColor};` +
    `text-align:${bc.bodyAlign};letter-spacing:${bc.bodyLetterSpacing}px;${TEXT_WRAP}">` +
    `${paragraphsHtml(bc, body, false)}</div>`
  );
}

function collapsibleHtml(block: CollapsibleBlock, c: Config, accent: string | null, sectionIndex = 0): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const panel = block.panelColor ?? blockPanelBg(c, sectionIndex);
  const labelColor = block.labelColor ?? c.headingColor;
  const bodySize = block.textSize ?? c.bodySize;
  const labelSize = block.textSize !== null ? block.textSize + 1 : Math.min(c.headingSize, 20);
  const sideSize = Math.max(12, bodySize - 3);
  const border = blockBorder(c, accent);
  let summaryBg = `background:${panel};`;
  let summaryBorder = `border:1px solid ${border};`;
  let labelChip = "";
  if (block.variant === "hazard") {
    // Stripes on the header only; the label sits on a solid chip so it
    // stays readable, and the revealed text is on the solid panel below.
    summaryBg =
      `background:repeating-linear-gradient(45deg,${accentColor} 0,${accentColor} 12px,` +
      `${panel} 12px,${panel} 24px);`;
    summaryBorder = `border:1px solid ${accentColor};`;
    labelChip = `background:${panel};padding:2px 8px;border-radius:3px;`;
  } else if (block.variant === "accent") {
    summaryBorder = `border:1px solid ${border};border-left:5px solid ${accentColor};`;
  } else if (block.variant === "redacted") {
    // Dossier drawer: near-black mono header strip, pale label; the
    // revealed body stays on the readable panel below.
    summaryBg = "background:#141414;";
    summaryBorder = `border:1px solid #141414;`;
  } else if (block.variant === "ledger") {
    summaryBg = `background:${panel};`;
    summaryBorder =
      `border:1px solid ${border};border-top:3px double ${accentColor};` +
      `border-bottom:1px solid ${accentColor};`;
  }
  const redacted = block.variant === "redacted";
  const ledger = block.variant === "ledger";
  const effectiveLabelColor = redacted ? "#f2ede2" : labelColor;
  const effectiveSideColor = redacted ? "#d8b98a" : accentColor;
  const headerFont = redacted || ledger
    ? "'JetBrains Mono','Courier New',monospace"
    : c.headingFont;
  // Blocks saved before labelAlign existed have no field; anything that
  // isn't an explicit center/right keeps the original left label.
  const labelAlign =
    block.labelAlign === "center" || block.labelAlign === "right"
      ? block.labelAlign
      : "left";
  const sideText = block.sideLabel.trim();
  const sideSpan = (margin: string): string =>
    sideText
      ? `<span style="${margin}min-width:0;${TEXT_WRAP}font-family:${c.bodyFont};` +
        `font-size:${sideSize}px;font-weight:700;letter-spacing:2px;text-transform:uppercase;` +
        `color:${effectiveSideColor};${labelChip}">${escapeHtml(sideText)}</span>`
      : "";
  const spacer = `<span style="flex:1;min-width:0;font-size:0;line-height:0;">&nbsp;</span>`;
  const labelSpan =
    `<span style="min-width:0;${labelAlign !== "left" ? `text-align:${labelAlign};` : ""}${TEXT_WRAP}` +
    `font-family:${headerFont};font-size:${labelSize}px;` +
    `font-weight:${c.headingWeight};font-style:${c.headingItalic && !redacted && !ledger ? "italic" : "normal"};` +
    `letter-spacing:${redacted || ledger ? 1.5 : c.headingSpacing}px;` +
    `${redacted || ledger ? "text-transform:uppercase;" : ""}color:${effectiveLabelColor};${labelChip}">` +
    `${escapeHtml(block.label.trim() || "Details")}</span>`;
  // Center balances a spacer against the side-label column so the label
  // sits at the true middle of the header, side label or not. Right
  // mirrors the row: side label at the left edge, label flush right.
  const headerRow =
    labelAlign === "center"
      ? `${spacer}${labelSpan}` +
        `<span style="flex:1;min-width:0;padding-left:14px;box-sizing:border-box;text-align:right;">` +
        `${sideSpan("")}</span>`
      : labelAlign === "right"
        ? `${sideSpan("margin-right:14px;")}${spacer}${labelSpan}`
        : `${labelSpan}${sideSpan("margin-left:14px;")}`;
  const group = block.group.trim() ? ` name="${escapeHtml(block.group.trim())}"` : "";
  // Blocks saved before textAlign existed have no field; anything that
  // isn't an explicit alignment inherits the section's body alignment.
  const body = blockParagraphs(
    c,
    block.body,
    block.textSize,
    block.textColor,
    block.textAlign && block.textAlign !== "inherit" ? block.textAlign : null,
  );
  return (
    `<details${group}${block.startOpen ? " open" : ""}${blockDataAttr(block)} ` +
    `style="margin:16px 0;">` +
    `<summary style="cursor:pointer;list-style:none;display:flex;align-items:center;` +
    `justify-content:space-between;padding:12px 16px;box-sizing:border-box;` +
    `${summaryBg}${summaryBorder}border-radius:${c.panelRadius}px ${c.panelRadius}px 0 0;">` +
    `${headerRow}</summary>` +
    `<div style="background:${panel};border:1px solid ${border};border-top:none;` +
    `border-radius:0 0 ${c.panelRadius}px ${c.panelRadius}px;padding:14px 16px;` +
    `box-sizing:border-box;">${body}</div></details>`
  );
}

function chipRowHtml(block: ChipRowBlock, c: Config, accent: string | null, sectionIndex = 0): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const size = block.textSize ?? Math.max(12, c.bodySize - 2);
  const shape = block.shape === "inherit" ? c.chipShape : block.shape;
  const radius = shape === "pill" || shape === "neon" ? 999 : shape === "rounded" ? 8 : 2;
  const patch = shape === "patch";
  const neonChip = shape === "neon";
  const panel = blockPanelBg(c, sectionIndex);
  const chips = block.chips.filter((chip) => chip.text.trim());
  const rendered = (chips.length ? chips : [{ id: "empty", text: "Add a chip", variant: "plain" as const }])
    .map((chip, chipIndex) => {
      let bg = panel;
      let borderColor = blockBorder(c, accent);
      let color = block.textColor ?? c.bodyColor;
      if (chip.variant === "accent") {
        bg = "transparent";
        borderColor = accentColor;
        color = block.textColor ?? accentColor;
      } else if (chip.variant === "filled") {
        bg = accentColor;
        borderColor = accentColor;
        color = block.textColor ?? readableOn(accentColor, [c.bgColor1, "#ffffff", "#000000"]);
      }
      return (
        `<span style="display:inline-block;max-width:100%;box-sizing:border-box;${TEXT_WRAP}` +
        `margin:0 6px 8px 0;padding:5px 11px;` +
        `border:1px ${patch ? "dashed" : "solid"} ${borderColor};border-radius:${radius}px;background:${neonChip && chip.variant !== "filled" ? "transparent" : bg};` +
        (patch
          ? `box-shadow:inset 0 0 0 3px ${bg === "transparent" ? panel : bg},inset 0 0 0 4px ${borderColor};` +
            `transform:rotate(${chipIndex % 2 === 0 ? -1 : 1}deg);`
          : neonChip
            ? `box-shadow:0 0 7px ${borderColor},inset 0 0 7px ${hexToRgba(borderColor.startsWith("#") ? borderColor : accentColor, 55)};`
            : "") +
        `font-family:${c.bodyFont};font-size:${size}px;font-weight:600;` +
        `${patch || neonChip ? "text-transform:uppercase;" : ""}` +
        `letter-spacing:${patch || neonChip ? 1.2 : 0.4}px;color:${neonChip && chip.variant === "plain" && !block.textColor ? borderColor : color};line-height:1.35;">` +
        `${escapeHtml(chip.text.trim())}</span>`
      );
    })
    .join("");
  return (
    `<div${blockDataAttr(block)} style="margin:16px 0 8px 0;text-align:${block.align};">` +
    `${rendered}</div>`
  );
}

function sectionHeaderHtml(block: SectionHeaderBlock, c: Config, accent: string | null): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const titleSize = block.titleSize ?? c.headingSize;
  const eyebrowSize = Math.max(12, Math.min(14, titleSize * 0.6));
  const sideSize = Math.max(12, c.bodySize - 3);
  const align = block.mirror ? "right" : "left";
  const eyebrow = block.eyebrow.trim()
    ? `<div style="${TEXT_WRAP}font-family:${c.bodyFont};font-size:${eyebrowSize}px;font-weight:700;` +
      `letter-spacing:2.5px;text-transform:uppercase;color:${accentColor};` +
      `line-height:1.4;margin:0 0 4px 0;">${escapeHtml(block.eyebrow.trim())}</div>`
    : "";
  const title = block.title.trim()
    ? `<div style="${TEXT_WRAP}font-family:${block.titleFont ?? c.headingFont};font-size:${titleSize}px;` +
      `font-weight:${c.headingWeight};font-style:${c.headingItalic ? "italic" : "normal"};` +
      `text-transform:${c.headingTransform};letter-spacing:${c.headingSpacing}px;` +
      `color:${block.titleColor ?? c.headingColor};line-height:${c.headingLineHeight};` +
      `${textEffectCss(c.headingEffect, c.headingEffectColor)}">` +
      `${escapeHtml(block.title.trim())}</div>`
    : "";
  const main = `<div style="flex:1;min-width:0;text-align:${align};">${eyebrow}${title}</div>`;
  const side = block.sideLabel.trim()
    ? `<div style="min-width:0;${TEXT_WRAP}font-family:${c.bodyFont};font-size:${sideSize}px;` +
      `font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${accentColor};` +
      `${block.mirror ? "margin-right:14px;" : "margin-left:14px;"}">` +
      `${escapeHtml(block.sideLabel.trim())}</div>`
    : "";
  let rule = "";
  if (block.rule === "gradient") {
    const direction = block.mirror ? "270deg" : "90deg";
    rule =
      `<div style="height:2px;margin:10px 0 0 0;line-height:0;font-size:0;` +
      `background:linear-gradient(${direction},${accentColor},transparent);">&nbsp;</div>`;
  } else if (block.rule === "solid") {
    rule =
      `<div style="height:0;margin:10px 0 0 0;line-height:0;font-size:0;` +
      `border-top:2px solid ${accentColor};">&nbsp;</div>`;
  } else if (block.rule === "double") {
    rule =
      `<div style="height:0;margin:10px 0 0 0;line-height:0;font-size:0;` +
      `border-top:5px double ${accentColor};">&nbsp;</div>`;
  }
  const row = block.mirror ? `${side}${main}` : `${main}${side}`;
  return (
    `<div${blockDataAttr(block)} style="margin:16px 0;">` +
    `<div style="display:flex;align-items:center;">${row}</div>${rule}</div>`
  );
}

function dividerBlockHtml(block: DividerBlock, c: Config, accent: string | null): string {
  const color = block.color ?? accent ?? c.dividerColor;
  const wrap = (inner: string) =>
    `<div${blockDataAttr(block)} style="width:${block.width}%;` +
    `margin:${block.spaceAbove}px auto ${block.spaceBelow}px auto;">${inner}</div>`;
  switch (block.variant) {
    case "ornament": {
      const glyphs = escapeHtml(block.ornament.trim() || "✦");
      const line =
        `<div style="flex:1;min-width:0;height:0;line-height:0;font-size:0;` +
        `border-top:${block.thickness}px solid ${hexToRgba(color, c.dividerOpacity)};">&nbsp;</div>`;
      return wrap(
        `<div style="display:flex;align-items:center;">${line}` +
          `<span style="margin:0 14px;min-width:0;${TEXT_WRAP}font-family:${c.headingFont};` +
          `font-size:${block.ornamentSize}px;letter-spacing:3px;color:${color};line-height:1;">` +
          `${glyphs}</span>${line}</div>`,
      );
    }
    case "gradient":
      return wrap(
        `<div style="height:${block.thickness}px;line-height:0;font-size:0;` +
          `background:linear-gradient(90deg,transparent,${color},transparent);">&nbsp;</div>`,
      );
    case "neon":
      return wrap(
        `<div style="height:${block.thickness}px;line-height:0;font-size:0;` +
          `border-radius:999px;background:${color};` +
          `box-shadow:0 0 8px ${color},0 0 18px ${color};">&nbsp;</div>`,
      );
    case "double":
      return wrap(
        `<div style="height:0;line-height:0;font-size:0;` +
          `border-top:${Math.max(3, block.thickness * 2)}px double ${color};">&nbsp;</div>`,
      );
    case "hazard":
      return wrap(
        `<div style="height:${Math.max(8, block.thickness * 4)}px;line-height:0;font-size:0;` +
          `background:repeating-linear-gradient(-45deg,${color} 0,${color} 11px,` +
          `${c.bgColor1} 11px,${c.bgColor1} 22px);">&nbsp;</div>`,
      );
    case "iron":
      return wrap(
        `<div style="height:${block.thickness + 1}px;line-height:0;font-size:0;` +
          `background:${color};box-shadow:0 1px 0 rgba(255,255,255,0.14),` +
          `0 2px 3px rgba(0,0,0,0.5);">&nbsp;</div>`,
      );
    default:
      return wrap(
        `<div style="height:0;line-height:0;font-size:0;` +
          `border-top:${block.thickness}px solid ${hexToRgba(color, c.dividerOpacity)};">&nbsp;</div>`,
      );
  }
}

function calloutHtml(block: CalloutBlock, c: Config, accent: string | null, sectionIndex = 0): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const panel = block.panelColor ?? blockPanelBg(c, sectionIndex);
  const size = block.textSize ?? c.bodySize;
  const metaSize = Math.max(12, size - 3);
  const attribution = [block.speaker.trim(), block.date.trim()].filter(Boolean);
  const body = blockParagraphs(c, block.body, block.textSize, block.textColor);
  const meta = attribution.length
    ? `<div style="${TEXT_WRAP}font-family:${block.kind === "ledger" ? "'JetBrains Mono','Courier New',monospace" : c.bodyFont};` +
      `font-size:${metaSize}px;font-weight:700;letter-spacing:1.5px;` +
      `text-transform:uppercase;color:${accentColor};line-height:1.5;` +
      `margin:${block.kind === "quote" ? "10px 0 0 0" : "0 0 8px 0"};` +
      `text-align:${block.kind === "quote" ? "right" : "left"};">` +
      `${escapeHtml(attribution.join(" · "))}</div>`
    : "";
  if (block.kind === "quote") {
    // Pull-quote: hanging indent, accent bars both sides, attribution
    // tucked under the quote at the right.
    return (
      `<div${blockDataAttr(block)} style="margin:18px 0;padding:4px 18px;box-sizing:border-box;` +
      `border-left:3px solid ${accentColor};border-right:3px solid ${accentColor};` +
      `text-align:center;font-style:italic;">${body}${meta}</div>`
    );
  }
  if (block.kind === "ledger") {
    return (
      `<div${blockDataAttr(block)} style="margin:16px 0;background:${panel};` +
      `border:1px solid ${blockBorder(c, accent)};border-left:5px solid ${accentColor};` +
      `border-radius:${c.panelRadius}px;padding:14px 16px;box-sizing:border-box;">` +
      `${meta}${body}</div>`
    );
  }
  // Margin note: quiet tint, left rule, slightly smaller type.
  const noteConfig: Config = { ...c, bodySize: Math.max(12, size - 1) };
  const noteBody = blockParagraphs(
    noteConfig,
    block.body,
    block.textSize !== null ? Math.max(12, block.textSize - 1) : null,
    block.textColor,
  );
  return (
    `<div${blockDataAttr(block)} style="margin:14px 0 14px 12px;padding:8px 0 8px 14px;` +
    `box-sizing:border-box;border-left:2px solid ${hexToRgba(accentColor, 70)};` +
    `background:${hexToRgba(panel, 55)};">${meta}${noteBody}</div>`
  );
}

function metaStripHtml(block: MetaStripBlock, c: Config, accent: string | null): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const size = block.textSize ?? Math.max(12, c.bodySize - 3);
  const items = block.items.filter((item) => item.label.trim() || item.value.trim());
  const rendered = (items.length ? items : [{ id: "empty", label: "Label", value: "Value" }])
    .map(
      (item) =>
        `<span style="display:inline-block;max-width:100%;box-sizing:border-box;${TEXT_WRAP}` +
        `margin:0 18px 6px 0;font-family:${c.bodyFont};font-size:${size}px;line-height:1.5;` +
        `color:${block.textColor ?? c.bodyColor};">` +
        (item.label.trim()
          ? `<span style="font-weight:700;letter-spacing:1.5px;text-transform:uppercase;` +
            `color:${accentColor};">${escapeHtml(item.label.trim())}</span>` +
            (item.value.trim() ? `&nbsp;&nbsp;` : "")
          : "") +
        `${escapeHtml(item.value.trim())}</span>`,
    )
    .join("");
  const justify =
    block.align === "between"
      ? "space-between"
      : block.align === "center"
        ? "center"
        : "flex-start";
  const ruleTop =
    block.rule === "top" || block.rule === "both"
      ? `border-top:1px solid ${hexToRgba(accentColor, 65)};padding-top:10px;`
      : "";
  const ruleBottom =
    block.rule === "bottom" || block.rule === "both"
      ? `border-bottom:1px solid ${hexToRgba(accentColor, 65)};padding-bottom:4px;`
      : "";
  // Flex + wrap + item margins — never gap (Janitor disables it).
  return (
    `<div${blockDataAttr(block)} style="margin:14px 0;${ruleTop}${ruleBottom}">` +
    `<div style="display:flex;flex-wrap:wrap;justify-content:${justify};align-items:baseline;">` +
    `${rendered}</div></div>`
  );
}

function warningHtml(block: WarningBlock, c: Config, accent: string | null, sectionIndex = 0): string {
  const accentColor = blockAccent(c, accent, block.accentColor);
  const panel = block.panelColor ?? blockPanelBg(c, sectionIndex);
  const border = blockBorder(c, accent);
  const headingSize =
    block.textSize !== null ? block.textSize + 2 : Math.min(c.headingSize, 20);
  const tierSize = Math.max(12, (block.textSize ?? c.bodySize) - 2);
  const icon = block.icon.trim()
    ? `<span style="margin-right:10px;font-size:${headingSize}px;line-height:1.2;` +
      `color:${accentColor};">${escapeHtml(block.icon.trim())}</span>`
    : "";
  const heading = block.heading.trim()
    ? `<div style="display:flex;align-items:center;margin:0 0 8px 0;">${icon}` +
      `<span style="min-width:0;${TEXT_WRAP}font-family:${c.headingFont};font-size:${headingSize}px;` +
      `font-weight:${Math.max(c.headingWeight, 600)};` +
      `font-style:${c.headingItalic ? "italic" : "normal"};` +
      `letter-spacing:${c.headingSpacing}px;color:${block.headingColor ?? c.headingColor};` +
      `line-height:${c.headingLineHeight};">${escapeHtml(block.heading.trim())}</span></div>`
    : "";
  const body = blockParagraphs(c, block.body, block.textSize, block.textColor);
  const tiers = block.tiers
    .filter((tier) => tier.label.trim() || tier.text.trim())
    .map(
      (tier) =>
        `<div style="margin:10px 0 0 0;padding:10px 0 0 0;` +
        `border-top:1px solid ${hexToRgba(accentColor, 35)};">` +
        (tier.label.trim()
          ? `<span style="display:inline-block;min-width:76px;max-width:100%;box-sizing:border-box;${TEXT_WRAP}margin-right:10px;` +
            `font-family:${c.bodyFont};font-size:${tierSize}px;font-weight:700;` +
            `letter-spacing:1.5px;text-transform:uppercase;color:${tier.color};` +
            `line-height:1.5;vertical-align:top;">${escapeHtml(tier.label.trim())}</span>`
          : "") +
        `<span style="${TEXT_WRAP}font-family:${c.bodyFont};font-size:${block.textSize ?? c.bodySize}px;` +
        `color:${block.textColor ?? c.bodyColor};line-height:${c.lineHeight};">` +
        `${inlineHtml(tier.text.trim(), c)}</span></div>`,
    )
    .join("");
  return (
    `<div${blockDataAttr(block)} style="margin:16px 0;background:${panel};` +
    `border:1px solid ${border};border-left:5px solid ${accentColor};` +
    `border-radius:${c.panelRadius}px;padding:16px 18px;box-sizing:border-box;">` +
    `${heading}${body}${tiers}</div>`
  );
}

const IMAGE_URL_PATTERN = /^https?:\/\/[^\s"'<>]+$/i;

/** Static image treatments. Hover-to-restore-color needs :hover, which
 *  inline styles cannot express — these stay on, and the editor says so. */
function imageFilterCss(filter: string): string {
  switch (filter) {
    case "muted":
      return "filter:grayscale(55%) contrast(1.06);";
    case "mono":
      return "filter:grayscale(92%) contrast(1.12);";
    case "sepia":
      return "filter:sepia(48%) contrast(1.04) saturate(0.85);";
    case "contrast":
      return "filter:contrast(1.18) saturate(1.08);";
    default:
      return "";
  }
}

function imageHtml(block: ImageBlock, c: Config, accent: string | null, tiltFlip = false, sectionIndex = 0): string {
  const borderColor = block.borderColor ?? accent ?? c.panelBorderColor;
  const border =
    block.borderWidth > 0 ? `border:${block.borderWidth}px solid ${borderColor};` : "";
  const captionSize = block.captionSize ?? c.captionSize;
  const caption = (color: string, font = c.captionFont) =>
    block.caption.trim()
      ? `<div style="${TEXT_WRAP}font-family:${font};font-size:${captionSize}px;` +
        `font-weight:${c.captionWeight};font-style:${c.captionItalic ? "italic" : "normal"};` +
        `letter-spacing:${c.captionSpacing}px;text-transform:${c.captionTransform};` +
        `line-height:${c.captionLineHeight};color:${color};text-align:${c.captionAlign};` +
        `margin:8px 0 0 0;">${inlineHtml(block.caption.trim(), c)}</div>`
      : "";
  const placeholder = (text: string, height: number) =>
    `<div style="height:${height}px;box-sizing:border-box;display:flex;align-items:center;` +
    `justify-content:center;text-align:center;padding:16px;background:${blockPanelBg(c, sectionIndex)};` +
    `border:1px dashed ${blockBorder(c, accent)};border-radius:${block.radius}px;` +
    `font-family:${c.bodyFont};font-size:${Math.max(12, c.bodySize - 2)}px;color:${c.bodyColor};` +
    `line-height:1.5;${TEXT_WRAP}">${escapeHtml(text)}</div>`;
  const imgTag = (image: ImageItem, style: string) =>
    `<img src="${escapeHtml(image.url.trim())}" alt="${escapeHtml(image.alt.trim())}" ` +
    `style="${style}">`;
  const accentColor = accent ?? c.ruleColor;
  // Corner pill, in flow above the image (absolute positioning is
  // Janitor-disabled, so the badge sits in its own right-aligned row
  // and pulls the image up under it with a negative margin).
  const badge = block.badge.trim()
    ? `<div style="text-align:right;margin:0 0 -14px 0;line-height:1;">` +
      `<span style="display:inline-block;max-width:100%;box-sizing:border-box;${TEXT_WRAP}` +
      `margin-right:10px;padding:4px 10px;border-radius:999px;background:${accentColor};` +
      `color:${readableOn(accentColor, [c.bgColor1, "#ffffff", "#000000"])};` +
      `font-family:${c.bodyFont};font-size:${Math.max(11, c.bodySize - 4)}px;font-weight:700;` +
      `letter-spacing:2px;text-transform:uppercase;line-height:1.4;">` +
      `${escapeHtml(block.badge.trim())}</span></div>`
    : "";
  // Bottom-edge fade: a gradient strip pulled up over the image's lower
  // edge with a negative margin (no absolute positioning, no mask).
  const edgeFade = (toColor: string) =>
    block.edgeFade
      ? `<div style="height:52px;margin:-52px 0 0 0;line-height:0;font-size:0;` +
        `background:linear-gradient(180deg,transparent,${toColor});` +
        `border-radius:0 0 ${block.radius}px ${block.radius}px;">&nbsp;</div>`
      : "";

  if (block.layout === "duo" || block.layout === "triptych") {
    const count = block.layout === "duo" ? 2 : 3;
    const slots = Array.from({ length: count }, (_, i) =>
      block.images[i] ?? { id: `image-${i + 1}`, url: "", alt: "" },
    );
    const basis = block.layout === "duo" ? 46 : 30;
    const minWidth = block.layout === "duo" ? 150 : 128;
    const height = Math.round(block.height * 0.85);
    const cells = slots
      .map((image) => {
        const cellInner = IMAGE_URL_PATTERN.test(image.url.trim())
          ? imgTag(
              image,
              `display:block;width:100%;height:${height}px;object-fit:cover;` +
                `box-sizing:border-box;border-radius:${block.radius}px;${border}` +
                `${imageFilterCss(block.filter)}`,
            )
          : placeholder(
              image.alt.trim() || "Add an image URL in the editor.",
              height,
            );
        // Percentage flex-basis with a px floor: side by side on
        // desktop, wrapping to a clean stack on 360-420px phones.
        // Item margins, never gap.
        return (
          `<div style="flex:1 1 ${basis}%;min-width:${minWidth}px;max-width:100%;` +
          `box-sizing:border-box;margin:0 5px 10px 5px;">${cellInner}</div>`
        );
      })
      .join("");
    return (
      `<div${blockDataAttr(block)} style="width:${block.width}%;margin:16px auto;">` +
      `${badge}<div style="display:flex;flex-wrap:wrap;margin:0 -5px;">${cells}</div>` +
      `${caption(block.captionColor ?? c.captionColor)}</div>`
    );
  }

  if (block.layout === "strip") {
    const usable = block.images.filter((image) => IMAGE_URL_PATTERN.test(image.url.trim()));
    const strip = usable.length
      ? `<div style="overflow-x:auto;white-space:nowrap;padding:0 0 8px 0;">` +
        usable
          .map((image) =>
            imgTag(
              image,
              `display:inline-block;width:68%;height:${Math.round(block.height * 0.75)}px;` +
                `object-fit:cover;vertical-align:top;margin-right:10px;box-sizing:border-box;` +
                `border-radius:${block.radius}px;${border}${imageFilterCss(block.filter)}`,
            ),
          )
          .join("") +
        `</div>`
      : placeholder("Image strip — add image URLs in the editor.", Math.round(block.height * 0.75));
    const hint = block.swipeHint.trim()
      ? `<div style="${TEXT_WRAP}font-family:${c.bodyFont};font-size:${Math.max(12, c.bodySize - 3)}px;` +
        `font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${c.bodyColor};` +
        `text-align:right;line-height:1.4;">${escapeHtml(block.swipeHint.trim())}</div>`
      : "";
    return (
      `<div${blockDataAttr(block)} style="width:${block.width}%;margin:16px auto;">` +
      `${badge}${strip}${hint}${caption(block.captionColor ?? c.captionColor)}</div>`
    );
  }

  const image = block.images[0] ?? { id: "image-1", url: "", alt: "" };
  const usable = IMAGE_URL_PATTERN.test(image.url.trim());
  if (block.layout === "polaroid") {
    const variant = block.polaroidVariant;
    const mat = polaroidMat(variant);
    const variantFilter =
      variant === "seance"
        ? "filter:grayscale(94%) contrast(1.08);"
        : variant === "zine"
          ? "filter:contrast(1.22) saturate(0.82);"
          : variant === "evidence"
            ? "filter:sepia(42%) contrast(1.03);"
            : imageFilterCss(block.filter);
    const inner = usable
      ? imgTag(
          image,
          `display:block;width:100%;height:${block.height}px;object-fit:cover;` +
            `box-sizing:border-box;border-radius:${Math.min(block.radius, 4)}px;${border}${variantFilter}`,
        )
      : placeholder(image.alt.trim() || "Polaroid — add an image URL in the editor.", block.height);
    const chin = Math.max(14, Math.min(96, Math.round(block.chin)));
    const tilt = tiltFlip ? -block.rotation : block.rotation;
    const tape =
      block.tape || variant === "zine"
        ? tapeHtml(block.tapeColor ?? (variant === "zine" ? "#9aa0a4" : "#d8b98a"), 12)
        : "";
    // Pushpin: a shaded dot in flow with negative margins, like the tape.
    const pin =
      variant === "evidence"
        ? `<div style="width:18px;height:18px;margin:-20px auto 2px auto;border-radius:50%;` +
          "background:radial-gradient(circle at 35% 30%,#f0b4ac,#b03a32 58%,#6e201c);" +
          'box-shadow:0 3px 5px rgba(0,0,0,0.4);line-height:0;font-size:0;">&nbsp;</div>'
        : "";
    const curl =
      variant === "seance"
        ? "border-radius:3px 3px 26px 3px / 3px 3px 18px 3px;"
        : "border-radius:3px;";
    return (
      `<div${blockDataAttr(block)} style="width:${block.width}%;margin:20px auto;` +
      `background:${mat};padding:12px 12px ${chin}px 12px;box-sizing:border-box;` +
      `${curl}box-shadow:0 10px 28px rgba(0,0,0,0.35);` +
      `transform:rotate(${tilt}deg);">${pin}${tape}${badge}${inner}${edgeFade(mat)}` +
      `${caption(
        block.captionColor ?? polaroidCaptionInk(variant),
        variant === "evidence" ? "'JetBrains Mono','Courier New',monospace" : c.captionFont,
      )}</div>`
    );
  }

  const height = block.layout === "portrait" ? Math.round(block.height * 1.4) : block.height;
  const inner = usable
    ? imgTag(
        image,
        `display:block;width:100%;height:${height}px;object-fit:cover;box-sizing:border-box;` +
          `border-radius:${block.radius}px;${border}${imageFilterCss(block.filter)}`,
      )
    : placeholder(
        image.alt.trim() || "Image slot — add an image URL in the editor.",
        height,
      );
  return (
    `<div${blockDataAttr(block)} style="width:${block.width}%;margin:16px auto;">` +
    `${badge}${inner}${edgeFade(blockSectionBg(c, sectionIndex))}` +
    `${caption(block.captionColor ?? c.captionColor)}</div>`
  );
}

const WAX_SEAL_DEFAULT_COLOR = "#8e1f2f";

/**
 * Poured-wax outline: an ellipse whose radius wobbles
 * a few percent around its rim, with one longer lobe low on the right
 * where a drip ran before the wax set. Emitted as a clip-path over a
 * strongly uneven border-radius, so the edge stays a hand-poured blob
 * even if a host strips one of the two.
 */
function waxSealClip(): string {
  // Fourteen control radii, smoothly interpolated so the outline
  // curves between lobes instead of faceting like a bottle cap.
  const control = [
    0.96, 0.99, 0.97, 0.985, 0.96, 0.99, 1.05, 0.945, 0.97, 0.955,
    0.985, 0.96, 0.98, 0.965,
  ];
  const samples = 48;
  const points: string[] = [];
  for (let i = 0; i < samples; i++) {
    const pos = (i / samples) * control.length;
    const base = Math.floor(pos);
    const t = pos - base;
    const smooth = t * t * (3 - 2 * t);
    const a = control[base % control.length]!;
    const b = control[(base + 1) % control.length]!;
    const f = a + (b - a) * smooth;
    const angle = (-90 + (i * 360) / samples) * (Math.PI / 180);
    const x = Math.max(0.5, Math.min(99.5, 50 + 49 * f * Math.cos(angle)));
    const y = Math.max(0.5, Math.min(99.5, 50 + 48.5 * f * Math.sin(angle)));
    points.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${points.join(",")})`;
}

/** Glyph size for a seal: big in the stamped field, shrinking as the
 *  stamped text grows so a monogram still fits inside the ring. */
function waxSealGlyphSize(size: number, glyph: string): number {
  const len = Math.max(1, [...glyph].length);
  const share = len === 1 ? 0.42 : len === 2 ? 0.34 : len === 3 ? 0.27 : 0.21;
  return Math.round(size * share);
}

function waxSealHtml(block: WaxSealBlock, c: Config): string {
  const wax = block.color ?? WAX_SEAL_DEFAULT_COLOR;
  const glyphColor = block.glyphColor ?? mixHex(wax, "#ffffff", 0.68);
  const glyph = block.glyph.trim() || "❄";
  const size = Math.max(36, Math.min(120, Math.round(block.size)));
  const align =
    block.position === "bottom-right" ? "right" : "center";
  const margin =
    block.position === "top-center" ? "4px 0 14px 0" : "16px 0 4px 0";
  // Matte wax tones, all derived from the chosen color: a shallow
  // light (the old sphere-bright radial read as a glossy button), a
  // darker foot, and a stamped field that sits below the rim.
  const light = mixHex(wax, "#ffffff", 0.2);
  const dark = mixHex(wax, "#000000", 0.34);
  const fieldTop = mixHex(wax, "#000000", 0.22);
  const fieldMid = mixHex(wax, "#000000", 0.14);
  const fieldFoot = mixHex(wax, "#ffffff", 0.05);
  const ring = mixHex(wax, "#000000", 0.45);
  // A poured puddle is wider than it is tall, and the stamp landed
  // off-center: the rim runs thin at the top-left and thick where the
  // wax pooled at the bottom-right.
  const width = Math.round(size * 1.1);
  const height = Math.round(size * 1.04);
  const padTop = Math.round(size * 0.105);
  const padRight = Math.round(size * 0.155);
  const padBottom = Math.round(size * 0.175);
  const padLeft = Math.round(size * 0.115);
  const fieldHeight = height - padTop - padBottom;
  const ringWidth = Math.max(1, Math.min(3, Math.round(size / 36)));
  const emboss = Math.max(1, Math.round(size / 48));
  const dot = Math.max(1.5, size * 0.035);
  const label = block.label.trim();
  const a11y = label
    ? ` role="img" aria-label="${escapeHtml(label)}"`
    : ` aria-hidden="true"`;
  // Layered so no single stripped property flattens it back to a dot:
  // solid wax under the gradients, an uneven border-radius under the
  // clip-path, a bordered stamped field inside the rim, and an
  // embossed glyph (dark above, light below — pressed in, not printed
  // on). No position/z-index/url()/svg — nothing on Janitor's list.
  return (
    `<div${blockDataAttr(block)} style="text-align:${align};margin:${margin};line-height:0;">` +
    `<span${a11y} style="display:inline-block;vertical-align:middle;` +
    `transform:rotate(-6deg);filter:drop-shadow(2px 4px 4px rgba(0,0,0,0.35));">` +
    `<span aria-hidden="true" style="display:inline-block;box-sizing:border-box;` +
    `width:${width}px;height:${height}px;` +
    `padding:${padTop}px ${padRight}px ${padBottom}px ${padLeft}px;` +
    `border-radius:57% 43% 54% 46% / 46% 56% 44% 54%;` +
    `clip-path:${waxSealClip()};` +
    `background:` +
    `radial-gradient(circle at 17% 25%,rgba(255,255,255,0.12) 0 ${dot * 0.7}px,transparent ${dot + 1}px),` +
    `radial-gradient(circle at 85% 31%,rgba(0,0,0,0.16) 0 ${dot * 0.7}px,transparent ${dot + 1}px),` +
    `radial-gradient(circle at 24% 85%,rgba(255,255,255,0.1) 0 ${dot * 0.7}px,transparent ${dot + 1}px),` +
    `linear-gradient(112deg,transparent 47%,rgba(0,0,0,0.16) 48.5%,rgba(255,255,255,0.12) 50%,transparent 52%) 82% 80%/36% 28% no-repeat,` +
    `radial-gradient(ellipse 72% 40% at 30% 6%,rgba(255,255,255,0.34),transparent 62%),` +
    `radial-gradient(ellipse 92% 56% at 50% 110%,rgba(0,0,0,0.42),transparent 64%),` +
    `radial-gradient(circle at 38% 30%,${light} 0%,${wax} 56%,${dark} 100%),` +
    `linear-gradient(${wax},${wax});` +
    `background-color:${wax};` +
    `box-shadow:inset 0 2px 3px rgba(255,255,255,0.32),` +
    `inset 0 -4px 7px rgba(0,0,0,0.45),inset 3px 0 6px rgba(255,255,255,0.1),` +
    `inset -4px 0 7px rgba(0,0,0,0.3),0 4px 10px rgba(0,0,0,0.35);">` +
    `<span style="display:block;box-sizing:border-box;width:100%;height:100%;` +
    `border-radius:49% 51% 52% 48% / 52% 49% 51% 48%;` +
    `border:${ringWidth}px solid ${ring};` +
    `background:` +
    ([...glyph].length <= 2
      ? `radial-gradient(circle at 15% 50%,${hexToRgba(glyphColor, 38)} 0 ${dot * 0.62}px,transparent ${dot * 0.62 + 1}px),` +
        `radial-gradient(circle at 85% 50%,${hexToRgba(glyphColor, 38)} 0 ${dot * 0.62}px,transparent ${dot * 0.62 + 1}px),`
      : "") +
    `linear-gradient(180deg,${fieldTop} 0%,${fieldMid} 52%,${fieldFoot} 100%);` +
    `background-color:${fieldMid};` +
    `box-shadow:inset 0 ${Math.max(2, Math.round(size * 0.06))}px ${Math.max(3, Math.round(size * 0.1))}px rgba(0,0,0,0.38),` +
    `inset 0 -2px 3px rgba(255,255,255,0.3),inset 0 0 0 2px rgba(0,0,0,0.22),` +
    `inset 0 0 0 4px rgba(255,255,255,0.1),0 1px 1px rgba(255,255,255,0.22);` +
    `color:${glyphColor};font-family:${c.headingFont};` +
    `font-size:${waxSealGlyphSize(size, glyph)}px;font-weight:700;` +
    `line-height:${fieldHeight - 2 * ringWidth}px;text-align:center;` +
    `text-shadow:0 -${emboss}px ${emboss}px rgba(0,0,0,0.65),` +
    `0 ${emboss}px ${emboss}px rgba(255,255,255,0.55),` +
    `0 ${emboss + 1}px ${emboss + 2}px rgba(0,0,0,0.3);">` +
    `${escapeHtml(glyph)}</span></span></span></div>`
  );
}
function blockHtml(block: Block, c: Config, accent: string | null, tiltFlip = false, sectionIndex = 0): string {
  switch (block.type) {
    case "collapsible":
      return collapsibleHtml(block, c, accent, sectionIndex);
    case "chipRow":
      return chipRowHtml(block, c, accent, sectionIndex);
    case "sectionHeader":
      return sectionHeaderHtml(block, c, accent);
    case "divider":
      return dividerBlockHtml(block, c, accent);
    case "warning":
      return warningHtml(block, c, accent, sectionIndex);
    case "callout":
      return calloutHtml(block, c, accent, sectionIndex);
    case "metaStrip":
      return metaStripHtml(block, c, accent);
    case "image":
      return imageHtml(block, c, accent, tiltFlip, sectionIndex);
    case "waxSeal":
      return waxSealHtml(block, c);
  }
}

/** Plaintext form of a block, for the In / Out plaintext export. */
export function blockToPlaintext(block: Block): string {
  switch (block.type) {
    case "collapsible": {
      const head = [block.label.trim(), block.sideLabel.trim()].filter(Boolean).join(" — ");
      return [head, block.body.trim()].filter(Boolean).join("\n");
    }
    case "chipRow":
      return block.chips.map((chip) => chip.text.trim()).filter(Boolean).join(" · ");
    case "sectionHeader":
      return [block.eyebrow.trim(), block.title.trim(), block.sideLabel.trim()]
        .filter(Boolean)
        .join("\n");
    case "divider":
      return block.variant === "ornament" ? block.ornament.trim() || "✦" : "———";
    case "warning": {
      const head = [block.icon.trim(), block.heading.trim()].filter(Boolean).join(" ");
      const tiers = block.tiers
        .filter((tier) => tier.label.trim() || tier.text.trim())
        .map((tier) =>
          [tier.label.trim(), tier.text.trim()].filter(Boolean).join(": "),
        );
      return [head, block.body.trim(), ...tiers].filter(Boolean).join("\n");
    }
    case "callout": {
      const head = [block.speaker.trim(), block.date.trim()].filter(Boolean).join(" · ");
      return [head, block.body.trim()].filter(Boolean).join("\n");
    }
    case "metaStrip":
      return block.items
        .filter((item) => item.label.trim() || item.value.trim())
        .map((item) => [item.label.trim(), item.value.trim()].filter(Boolean).join(": "))
        .join(" · ");
    case "image": {
      const images =
        block.layout === "strip"
          ? block.images
          : block.layout === "duo"
            ? block.images.slice(0, 2)
            : block.layout === "triptych"
              ? block.images.slice(0, 3)
              : block.images.slice(0, 1);
      const lines = images.map((image) => {
        const label = image.alt.trim() || "Image";
        return image.url.trim() ? `[${label}](${image.url.trim()})` : `[Image slot: ${label}]`;
      });
      if (block.badge.trim()) lines.unshift(`[${block.badge.trim()}]`);
      if (block.caption.trim()) lines.push(block.caption.trim());
      return lines.join("\n");
    }
    case "waxSeal":
      // Decorative seals stay out of the plaintext; a labeled one keeps
      // its label so the meaning survives the trip.
      return block.label.trim();
  }
}

// ---------- contrast warnings ----------
// Low contrast is flagged in the editor instead of silently shipping —
// warn-only: it never blocks export and never recolors a design.
// Contrast is measured against the solid color the text actually renders
// on: the frame background (bgColor1, the representative stop of any
// gradient) for title/subtitle/caption/footer, and the section panel
// tint over the frame when section panels are on. Thresholds are the
// WCAG AA pair: 4.5:1 for small text, 3:1 for large text (24px+, or
// 18.66px+ at bold weight).

function contrastThreshold(size: number, weight: number): number {
  return size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
}

function contrastWarning(
  warnings: string[],
  label: string,
  fg: string,
  bg: string,
  size: number,
  weight = 400,
  backgroundLabel?: string,
): void {
  const ratio = contrastRatio(fg, bg);
  if (ratio === null) return;
  if (ratio < contrastThreshold(size, weight)) {
    warnings.push(
      backgroundLabel
        ? `${label} contrast against the ${backgroundLabel} is low (${ratio.toFixed(1)}:1). It may be hard to read on Janitor.`
        : `${label} contrast is low (${ratio.toFixed(1)}:1). It may be hard to read on Janitor.`,
    );
  }
}

/**
 * Global (non-block) contrast warnings: title, subtitle, heading, body,
 * bold, italic, link, caption, footer, and drop cap. Section-rendered
 * fields use each section's effective values — per-section overrides and
 * cycling accents included — against that section's panel or frame
 * background; identical global checks are reported once, and a section
 * that differs gets its own labeled warning.
 */
export function globalContrastWarnings(
  rawConfig: Config,
  rawSections: Section[],
): string[] {
  const c = sanitizeConfig(rawConfig);
  const sections = sanitizeSections(rawSections);
  const warnings: string[] = [];
  const frameBg = c.bgColor1;
  // The footer renders at the bottom of the description, where the
  // end fade is at full strength, so its contrast is measured
  // against the faded frame color rather than the top-of-page one.
  const footerBg = mixHex(frameBg, endFadeColor(c), endFadeAlphaAt(c, 1));

  // Frame-rendered fields.
  contrastWarning(warnings, "Title text", c.titleEffect === "foil" ? c.titleEffectColor : c.titleColor, frameBg, c.titleSize, c.titleWeight, "frame background");
  contrastWarning(warnings, "Subtitle text", c.subtitleColor, frameBg, c.subtitleSize, c.subtitleWeight, "frame background");
  contrastWarning(warnings, "Caption text", c.captionColor, frameBg, c.captionSize, c.captionWeight, "frame background");
  contrastWarning(warnings, "Footer text", c.footerColor, footerBg, c.footerSize, c.footerWeight, "frame background");

  // Bold/italic/link markup inside subtitle/caption/footer renders on
  // the frame, not the section panel, so check those occurrences too.
  const frameInline: { label: string; text: string; size: number }[] = [
    { label: "subtitle", text: c.subtitleText, size: c.subtitleSize },
    ...(c.bannerUrl.trim()
      ? [{ label: "caption", text: c.captionText, size: c.captionSize }]
      : []),
    { label: "footer", text: c.footerText, size: c.footerSize },
  ];
  for (const { label, text, size } of frameInline) {
    if (/\*\*[^*]+\*\*/.test(text)) {
      contrastWarning(warnings, `Bold text in the ${label}`, c.strongColor, frameBg, size, c.strongWeight, "frame background");
    }
    if (/(^|[^*])\*[^*]+\*/.test(text.replace(/\*\*[^*]+\*\*/g, ""))) {
      contrastWarning(warnings, `Italic text in the ${label}`, c.emColor, frameBg, size, c.emWeight, "frame background");
    }
    if (/\[[^\]]+\]\(https?:[^)\s]+\)/.test(text)) {
      contrastWarning(warnings, `Link text in the ${label}`, c.linkColor, frameBg, size, c.linkWeight, "frame background");
    }
  }

  // Section-rendered fields, grouped by field so a global problem is
  // reported once and per-section differences follow it.
  const panelKeys = ["sectionPanel", "panelBgColor", "panelBgOpacity", "panelTexture", "panelPaperColor", "panelCycleColors"] as const;
  interface SectionField {
    globalLabel: string;
    sectionLabel: string;
    check: (
      ec: Config,
      overrides: SectionStyle,
      accent: string | null,
      dropHere: boolean,
    ) => { fg: string; size: number; weight: number; isGlobal: boolean } | null;
  }
  const fields: SectionField[] = [
    {
      globalLabel: "Heading text",
      sectionLabel: "heading text",
      check: (ec, overrides, accent) => ({
        fg:
          ec.headingEffect === "foil"
            ? ec.headingEffectColor
            : overrides.headingColor !== undefined
              ? ec.headingColor
              : accent ?? ec.headingColor,
        size: ec.headingSize,
        weight: ec.headingWeight,
        isGlobal:
          accent === null &&
          overrides.headingColor === undefined &&
          overrides.headingSize === undefined &&
          overrides.headingWeight === undefined,
      }),
    },
    {
      globalLabel: "Body text",
      sectionLabel: "body text",
      check: (ec, overrides) => ({
        fg: ec.bodyColor,
        size: ec.bodySize,
        weight: ec.bodyWeight,
        isGlobal:
          overrides.bodyColor === undefined &&
          overrides.bodySize === undefined &&
          overrides.bodyWeight === undefined,
      }),
    },
    {
      globalLabel: "Bold text",
      sectionLabel: "bold text",
      check: (ec, overrides) => ({
        fg: ec.strongColor,
        size: ec.bodySize,
        weight: ec.strongWeight,
        isGlobal:
          overrides.strongColor === undefined &&
          overrides.strongWeight === undefined &&
          overrides.bodySize === undefined,
      }),
    },
    {
      globalLabel: "Italic text",
      sectionLabel: "italic text",
      check: (ec, overrides) => ({
        fg: ec.emColor,
        size: ec.bodySize,
        weight: ec.emWeight,
        isGlobal:
          overrides.emColor === undefined &&
          overrides.emWeight === undefined &&
          overrides.bodySize === undefined,
      }),
    },
    {
      globalLabel: "Link text",
      sectionLabel: "link text",
      check: (ec, overrides) => ({
        fg: ec.linkColor,
        size: ec.bodySize,
        weight: ec.linkWeight,
        isGlobal:
          overrides.linkColor === undefined &&
          overrides.linkWeight === undefined &&
          overrides.bodySize === undefined,
      }),
    },
    {
      globalLabel: "Drop cap",
      sectionLabel: "drop cap",
      check: (ec, overrides, _accent, dropHere) =>
        dropHere
          ? {
              fg: ec.dropCapColor,
              size: ec.bodySize * ec.dropCapSize,
              weight: ec.dropCapWeight,
              isGlobal:
                overrides.dropCapColor === undefined &&
                overrides.dropCapSize === undefined &&
                overrides.dropCapWeight === undefined &&
                overrides.bodySize === undefined,
            }
          : null,
    },
  ];

  const effectiveSections = sections.length
    ? sections
    : [{ heading: "", body: "" } satisfies Section];
  const fadePositions = endFadePositions(c, effectiveSections);
  for (const field of fields) {
    const seen = new Set<string>();
    effectiveSections.forEach((section, idx) => {
      const overrides = section.style ?? {};
      const position = fadePositions[idx]!;
      const mid = (position.top + position.bottom) / 2;
      const ec: Config = endFadeTintConfig(
        { ...c, ...overrides },
        endFadePanelAlphaAt(c, mid),
        overrides,
      );
      const accent = c.perSectionAccent ? ec[ACCENTS[idx % ACCENTS.length]!] : null;
      const dropHere =
        overrides.dropCap !== undefined
          ? overrides.dropCap !== "none"
          : c.dropCap === "each" || (c.dropCap === "first" && idx === 0);
      const result = field.check(ec, overrides, accent, dropHere);
      if (!result) return;
      const panelOverridden = panelKeys.some((key) => overrides[key] !== undefined);
      const bg = ec.sectionPanel
        ? blockPanelBg(ec, idx)
        : mixHex(frameBg, endFadeColor(c), endFadeAlphaAt(c, mid));
      const backgroundLabel = ec.sectionPanel
        ? "section panel background"
        : "frame background";
      // Cycled panel colors differ per section, so those warnings are
      // per-section even when the text field itself is global. The
      // end-fade panel tint differs per section the same way.
      const fadeTinted = endFadePanelAlphaAt(c, position.bottom) > 0;
      const isGlobal =
        result.isGlobal && !panelOverridden && !ec.panelCycleColors && !fadeTinted;
      const label = isGlobal
        ? field.globalLabel
        : `Section ${idx + 1} ${field.sectionLabel}`;
      const key = [label, result.fg, bg, result.size, result.weight].join("|");
      if (seen.has(key)) return;
      seen.add(key);
      contrastWarning(
        warnings,
        label,
        result.fg,
        bg,
        result.size,
        result.weight,
        backgroundLabel,
      );
    });
  }
  return warnings;
}

// ---------- block warnings ----------
// Tiny text and low contrast in block settings are flagged in the editor
// instead of silently shipping, measured against the solid colors the
// block actually renders on (panel tint over the section background).

function tinyWarning(warnings: string[], label: string, size: number): void {
  if (size < 12) {
    warnings.push(`${label} is ${size}px — under 12px is hard to read, especially on phones.`);
  }
}

export function singleBlockWarnings(
  rawConfig: Config,
  section: Section,
  rawBlock: Block,
  sectionAccent: string | null = null,
  sectionIndex = 0,
  sectionCount = 0,
  fadePosition?: EndFadePosition,
): string[] {
  const base = sanitizeConfig(rawConfig);
  // Where this section sits in the fade: the caller's estimated
  // position when it has the whole document, else the section's
  // share of the section count.
  const mid = fadePosition
    ? (fadePosition.top + fadePosition.bottom) / 2
    : sectionCount > 1
      ? sectionIndex / (sectionCount - 1)
      : sectionCount === 1
        ? 1
        : 0;
  const amount = endFadePanelAlphaAt(base, mid);
  const c: Config = endFadeTintConfig(
    { ...base, ...(section.style ?? {}) },
    amount,
    section.style ?? {},
  );
  const block = sanitizeBlock(rawBlock) ?? rawBlock;
  const warnings: string[] = [];
  const panel = blockPanelBg(c, sectionIndex);
  const sectionBg = blockSectionBg(c, sectionIndex);
  const tintedAccent =
    sectionAccent !== null && amount > 0
      ? mixHex(sectionAccent, endFadeColor(base), amount)
      : sectionAccent;
  const accent = blockAccent(c, tintedAccent, null);

  switch (block.type) {
    case "collapsible": {
      const blockPanel =
        block.variant === "redacted" ? "#141414" : (block.panelColor ?? panel);
      const bodySize = block.textSize ?? c.bodySize;
      const labelSize =
        block.textSize !== null ? block.textSize + 1 : Math.min(c.headingSize, 20);
      tinyWarning(warnings, "Collapsible body text", bodySize);
      tinyWarning(warnings, "Collapsible label", labelSize);
      contrastWarning(warnings, "Collapsible label", block.variant === "redacted" ? "#f2ede2" : (block.labelColor ?? c.headingColor), blockPanel, labelSize, c.headingWeight);
      contrastWarning(warnings, "Collapsible body text", block.textColor ?? c.bodyColor, blockPanel, bodySize, c.bodyWeight);
      contrastWarning(
        warnings,
        "Collapsible side label",
        blockAccent(c, tintedAccent, block.accentColor),
        blockPanel,
        Math.max(12, bodySize - 3),
        700,
      );
      break;
    }
    case "chipRow": {
      const size = block.textSize ?? Math.max(12, c.bodySize - 2);
      const accentColor = blockAccent(c, tintedAccent, block.accentColor);
      tinyWarning(warnings, "Chip text", size);
      if (block.chips.some((chip) => chip.variant === "plain")) {
        contrastWarning(warnings, "Plain chip text", block.textColor ?? c.bodyColor, panel, size, 600);
      }
      if (block.chips.some((chip) => chip.variant === "accent")) {
        contrastWarning(warnings, "Accent chip text", block.textColor ?? accentColor, sectionBg, size, 600);
      }
      if (block.chips.some((chip) => chip.variant === "filled")) {
        const fg =
          block.textColor ?? readableOn(accentColor, [c.bgColor1, "#ffffff", "#000000"]);
        contrastWarning(warnings, "Filled chip text", fg, accentColor, size, 600);
      }
      break;
    }
    case "sectionHeader": {
      const titleSize = block.titleSize ?? c.headingSize;
      const accentColor = blockAccent(c, tintedAccent, block.accentColor);
      tinyWarning(warnings, "Section header title", titleSize);
      contrastWarning(warnings, "Section header title", block.titleColor ?? c.headingColor, sectionBg, titleSize, c.headingWeight);
      if (block.eyebrow.trim()) {
        contrastWarning(warnings, "Section header eyebrow", accentColor, sectionBg, Math.max(12, Math.min(14, titleSize * 0.6)), 700);
      }
      if (block.sideLabel.trim()) {
        contrastWarning(warnings, "Section header side label", accentColor, sectionBg, Math.max(12, c.bodySize - 3), 700);
      }
      break;
    }
    case "divider": {
      const color = block.color ?? accent;
      if (block.variant === "ornament") {
        tinyWarning(warnings, "Divider ornaments", block.ornamentSize);
        contrastWarning(warnings, "Divider ornaments", color, sectionBg, block.ornamentSize);
      } else {
        const ratio = contrastRatio(color, sectionBg);
        if (ratio !== null && ratio < 1.8) {
          warnings.push(
            `Divider color is very close to the background (${ratio.toFixed(1)}:1) and may disappear.`,
          );
        }
      }
      break;
    }
    case "warning": {
      const blockPanel = block.panelColor ?? panel;
      const bodySize = block.textSize ?? c.bodySize;
      const headingSize =
        block.textSize !== null ? block.textSize + 2 : Math.min(c.headingSize, 20);
      tinyWarning(warnings, "Warning card body text", bodySize);
      contrastWarning(warnings, "Warning card heading", block.headingColor ?? c.headingColor, blockPanel, headingSize, Math.max(c.headingWeight, 600));
      contrastWarning(warnings, "Warning card body text", block.textColor ?? c.bodyColor, blockPanel, bodySize, c.bodyWeight);
      for (const tier of block.tiers) {
        if (tier.label.trim()) {
          contrastWarning(
            warnings,
            `Tier label “${tier.label.trim()}”`,
            tier.color,
            blockPanel,
            Math.max(12, bodySize - 2),
            700,
          );
        }
      }
      break;
    }
    case "callout": {
      const blockPanel = block.panelColor ?? panel;
      const bodySize = block.textSize ?? c.bodySize;
      tinyWarning(warnings, "Callout text", bodySize);
      contrastWarning(
        warnings,
        "Callout text",
        block.textColor ?? c.bodyColor,
        block.kind === "quote" ? sectionBg : blockPanel,
        bodySize,
        c.bodyWeight,
      );
      if (block.speaker.trim() || block.date.trim()) {
        contrastWarning(
          warnings,
          "Callout speaker/date",
          blockAccent(c, tintedAccent, block.accentColor),
          block.kind === "quote" ? sectionBg : blockPanel,
          Math.max(12, bodySize - 3),
          700,
        );
      }
      break;
    }
    case "metaStrip": {
      const size = block.textSize ?? Math.max(12, c.bodySize - 3);
      tinyWarning(warnings, "Metadata strip text", size);
      contrastWarning(warnings, "Metadata strip values", block.textColor ?? c.bodyColor, sectionBg, size, c.bodyWeight);
      contrastWarning(
        warnings,
        "Metadata strip labels",
        blockAccent(c, tintedAccent, block.accentColor),
        sectionBg,
        size,
        700,
      );
      break;
    }
    case "image": {
      const captionSize = block.captionSize ?? c.captionSize;
      if (block.caption.trim()) {
        tinyWarning(warnings, "Image caption", captionSize);
        contrastWarning(
          warnings,
          "Image caption",
          block.captionColor ??
            (block.layout === "polaroid"
              ? polaroidCaptionInk(block.polaroidVariant)
              : c.captionColor),
          block.layout === "polaroid"
            ? polaroidMat(block.polaroidVariant)
            : sectionBg,
          captionSize,
          c.captionWeight,
        );
      }
      const shown =
        block.layout === "strip"
          ? block.images
          : block.layout === "duo"
            ? block.images.slice(0, 2)
            : block.layout === "triptych"
              ? block.images.slice(0, 3)
              : block.images.slice(0, 1);
      shown.forEach((image, i) => {
        const where = block.layout === "strip" ? `Image ${i + 1}` : "Image";
        if (!image.url.trim()) {
          warnings.push(`${where} has no URL yet, so the export shows a placeholder box.`);
        } else if (!IMAGE_URL_PATTERN.test(image.url.trim())) {
          warnings.push(`${where} URL doesn't look like an http(s) link, so the export shows a placeholder box.`);
        } else if (!image.url.trim().startsWith("https://")) {
          warnings.push(`${where} URL isn't https:// — Janitor may refuse to load it.`);
        }
        if (image.url.trim() && !image.alt.trim()) {
          warnings.push(`${where} has no alt text. Describe it for screen readers.`);
        }
      });
      if (block.layout === "polaroid" && block.rotation !== 0 && block.width > 94) {
        warnings.push(
          "A rotated polaroid at over 94% width can clip against the frame edge. Narrow it or reduce the tilt.",
        );
      }
      break;
    }
    case "waxSeal": {
      if (!block.glyph.trim()) {
        warnings.push("The wax seal has no stamped letter or glyph, so a snowflake is shown instead.");
      }
      const wax = block.color ?? WAX_SEAL_DEFAULT_COLOR;
      const glyphColor = block.glyphColor ?? mixHex(wax, "#ffffff", 0.68);
      // The glyph sits in the stamped field, a shade below the wax
      // rim, so that field tone is what its contrast is measured on.
      contrastWarning(
        warnings,
        "Wax seal glyph",
        glyphColor,
        mixHex(wax, "#000000", 0.14),
        waxSealGlyphSize(block.size, block.glyph.trim() || "❄"),
        700,
        "wax color",
      );
      break;
    }
  }
  return warnings;
}

export function blockWarnings(rawConfig: Config, sections: Section[]): string[] {
  const warnings: string[] = [];
  const openGroups = new Map<string, number>();
  const fadePositions = endFadePositions(sanitizeConfig(rawConfig), sections);
  sections.forEach((section, sectionIndex) => {
    (section.blocks ?? []).forEach((block, blockIndex) => {
      const prefix = `Section ${sectionIndex + 1}, block ${blockIndex + 1} (${BLOCK_LABELS[block.type]})`;
      const accent = rawConfig.perSectionAccent
        ? rawConfig[ACCENTS[sectionIndex % ACCENTS.length]!]
        : null;
      for (const warning of singleBlockWarnings(rawConfig, section, block, accent, sectionIndex, sections.length, fadePositions[sectionIndex])) {
        warnings.push(`${prefix}: ${warning}`);
      }
      if (block.type === "collapsible" && block.group.trim() && block.startOpen) {
        const group = block.group.trim();
        openGroups.set(group, (openGroups.get(group) ?? 0) + 1);
      }
    });
  });
  for (const [group, count] of openGroups) {
    if (count > 1) {
      warnings.push(
        `${count} collapsibles in accordion group “${group}” start open — only one can stay open, so the rest will close.`,
      );
    }
  }
  return warnings;
}

/**
 * Drop repeated properties from one style attribute value, keeping the
 * last declaration of each property — the one CSS would have applied.
 * Declarations are split on semicolons outside parentheses and quotes so
 * gradient/clip-path values survive intact. Shorthand/longhand pairs
 * (border then border-left) are distinct properties and pass through.
 */
function dedupeStyleValue(style: string): string {
  const declarations: string[] = [];
  let current = "";
  let depth = 0;
  let quote = "";
  for (const ch of style) {
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
    } else if (ch === ";" && depth === 0) {
      declarations.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim()) declarations.push(current);
  const propertyOf = (declaration: string): string => {
    const colon = declaration.indexOf(":");
    return colon > 0 ? declaration.slice(0, colon).trim().toLowerCase() : "";
  };
  const lastIndex = new Map<string, number>();
  declarations.forEach((declaration, index) => {
    const property = propertyOf(declaration);
    if (property) lastIndex.set(property, index);
  });
  const kept = declarations.filter((declaration, index) => {
    if (!declaration.trim()) return false;
    const property = propertyOf(declaration);
    return !property || lastIndex.get(property) === index;
  });
  return kept.length ? `${kept.join(";")};` : "";
}

/**
 * Run every generated style attribute through dedupeStyleValue, so no
 * element in the preview or the export ever carries a property twice
 * (the side-rules heading once emitted two margins). The walk tracks
 * quoted attribute values, so a block's data-jce-block JSON payload —
 * single-quoted, and kept exactly as it is — is never mistaken for
 * markup, and text content is passed through untouched.
 */
function dedupeInlineStyles(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, lt);
    let j = lt + 1;
    let quote = "";
    while (j < html.length) {
      const ch = html[j]!;
      if (quote) {
        if (ch === quote) quote = "";
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      j++;
    }
    const tag = html.slice(lt, Math.min(j + 1, html.length));
    out += dedupeTagStyle(tag);
    i = j + 1;
  }
  return out;
}

function dedupeTagStyle(tag: string): string {
  let quote = "";
  for (let k = 0; k < tag.length; k++) {
    const ch = tag[k]!;
    if (quote) {
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (tag.startsWith('style="', k) && (k === 0 || /\s/.test(tag[k - 1]!))) {
      const valueStart = k + 'style="'.length;
      const valueEnd = tag.indexOf('"', valueStart);
      if (valueEnd === -1) return tag;
      return (
        tag.slice(0, valueStart) +
        dedupeStyleValue(tag.slice(valueStart, valueEnd)) +
        tag.slice(valueEnd)
      );
    }
  }
  return tag;
}

/**
 * Named panel surfaces: layered gradients and shadows only, so every one
 * survives as inline styles. Colors derive from the panel color, border
 * color, and (when cycling) the section accents, so each surface stays
 * adjustable instead of being a fixed palette. `extra` carries any
 * non-background declarations; `shadow` is returned separately so the
 * double-ring panel shape can merge into the same box-shadow list
 * (a second box-shadow declaration would replace the first).
 * Glass uses backdrop-filter, which is unverified on Janitor: if it is
 * stripped, the translucent tint underneath still reads as glass.
 */
/**
 * Translucent tape strip across a top edge. Janitor disables position,
 * so this is not absolutely placed: it sits in flow as the first child
 * with negative margins that pull it up over the edge while adding no
 * net height. Torn ends come from clip-path; the striping is a gradient.
 */
function tapeHtml(color: string, topPad: number): string {
  const pull = Math.round(topPad + 12);
  const give = Math.max(0, Math.round(topPad - 14));
  return (
    `<div style="width:104px;max-width:44%;height:26px;margin:-${pull}px auto ${give}px auto;` +
    `background:repeating-linear-gradient(45deg,${hexToRgba(color, 62)} 0,${hexToRgba(color, 62)} 7px,` +
    `${hexToRgba(color, 46)} 7px,${hexToRgba(color, 46)} 14px);` +
    "clip-path:polygon(2% 12%,98% 0,100% 82%,97% 100%,3% 92%,0 24%);" +
    "transform:rotate(-4deg);box-shadow:0 2px 5px rgba(0,0,0,0.22);" +
    'line-height:0;font-size:0;">&nbsp;</div>'
  );
}

function panelSurface(
  ec: Config,
  sectionIndex: number,
  accent: string | null,
): { background: string; extra: string; shadow: string; dashed: boolean } {
  const cycle = [ec.accent1, ec.accent2, ec.accent3, ec.accent4];
  const baseSolid = ec.panelCycleColors
    ? cycle[sectionIndex % cycle.length]!
    : ec.panelBgColor;
  // Named surfaces (and color cycling) are solid panels: they export
  // opaque whatever the panel opacity slider says, so a low slider
  // value left over from a flat-panel design can never composite the
  // surface over the frame behind it and darken it on the host.
  // Glass is the one translucent surface (its case caps alpha
  // itself); a flat "none" panel keeps the slider exactly.
  const opacity =
    ec.panelTexture === "none" && !ec.panelCycleColors
      ? ec.panelBgOpacity
      : 100;
  const base = hexToRgba(baseSolid, opacity);
  const ring = accent ?? ec.panelBorderColor;
  const plain = { background: base, extra: "", shadow: "", dashed: false };
  switch (ec.panelTexture) {
    case "dossier": {
      // Manila case folder: tab strip at the top, red margin rule, faint
      // file lines, and a hard desk shadow. The tab is a sized gradient
      // layer, not a positioned pseudo-element.
      const tab = mixHex(baseSolid, ring, 0.28);
      return {
        ...plain,
        background:
          `radial-gradient(circle at 50% 50%,transparent 13px,${hexToRgba("#a62b1f", 24)} 14px,${hexToRgba("#a62b1f", 24)} 16px,transparent 17px,transparent 24px,${hexToRgba("#a62b1f", 32)} 25px,${hexToRgba("#a62b1f", 32)} 28px,transparent 29px),` +
          `linear-gradient(180deg,${hexToRgba(tab, opacity)},${hexToRgba(tab, opacity)}),` +
          `linear-gradient(90deg,transparent 34px,${hexToRgba("#a62b1f", 65)} 34px,` +
          `${hexToRgba("#a62b1f", 65)} 36px,transparent 36px),` +
          `repeating-linear-gradient(180deg,transparent 0,transparent 27px,` +
          `${hexToRgba(ring, 30)} 27px,${hexToRgba(ring, 30)} 28px),${base}`,
        extra:
          "background-size:52px 52px,46% 26px,100% 100%,100% 100%,100% 100%;" +
          "background-position:calc(100% - 14px) 8px,18px 0,0 0,0 26px,0 0;" +
          "background-repeat:no-repeat,no-repeat,no-repeat,repeat,no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 46)}px;` +
          `padding-left:${Math.max(ec.panelPadding, 48)}px;`,
        shadow: `6px 7px 0 ${hexToRgba(ring, 55)},inset 0 1px 0 rgba(255,255,255,0.28)`,
      };
    }
    case "scrapbook":
      return {
        ...plain,
        background:
          "radial-gradient(circle,rgba(96,68,34,0.13) 1px,transparent 1.4px) 0 0/13px 13px," +
          "repeating-linear-gradient(45deg,rgba(255,255,255,0.16) 0,rgba(255,255,255,0.16) 2px,transparent 2px,transparent 9px)," +
          `linear-gradient(155deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.22), opacity)},${base} 58%,${hexToRgba(mixHex(baseSolid, "#8a6a3a", 0.16), opacity)})`,
        shadow:
          `inset 0 0 0 2px ${baseSolid},inset 0 0 0 3px ${hexToRgba(ring, 65)},` +
          "7px 9px 0 rgba(0,0,0,0.28)",
      };
    case "paper":
      // Solid paper color under the gradient layers (extra lands after
      // the background shorthand in the style, so it is not reset by
      // it): if Janitor strips or reorders the texture layers, the
      // letter still sits on the exact parchment color chosen here
      // instead of whatever shows through from the frame behind it.
      return {
        ...plain,
        background: paperBackground(ec),
        extra: `background-color:${ec.panelPaperColor};`,
      };
    case "scanlines":
      return {
        ...plain,
        dashed: true,
        background:
          "repeating-linear-gradient(0deg,rgba(0,0,0,0.34) 0,rgba(0,0,0,0.34) 1px," +
          `transparent 1px,transparent 4px),${base}`,
      };
    case "glass":
      return {
        ...plain,
        background:
          "linear-gradient(158deg,rgba(255,255,255,0.34),rgba(255,255,255,0.1) 42%,rgba(255,255,255,0.02) 60%," +
          `transparent 72%),${hexToRgba(baseSolid, Math.min(ec.panelBgOpacity, 62))}`,
        extra:
          "backdrop-filter:blur(10px) saturate(1.15);" +
          "-webkit-backdrop-filter:blur(10px) saturate(1.15);",
        shadow: "inset 0 1px 0 rgba(255,255,255,0.45),inset 0 0 0 1px rgba(255,255,255,0.28),0 12px 26px rgba(0,0,0,0.35)",
      };
    case "hard-shadow":
      return { ...plain, shadow: `7px 7px 0 ${ring}` };
    case "pinstripe":
      return {
        ...plain,
        background:
          "repeating-linear-gradient(-45deg,rgba(255,255,255,0.055) 0," +
          `rgba(255,255,255,0.055) 2px,transparent 2px,transparent 8px),${base}`,
        shadow: `0 0 16px ${hexToRgba(ring, 45)},5px 5px 0 rgba(0,0,0,0.55)`,
      };
    case "rocker":
      // Denim-and-patch panel: diagonal weave, pinstripe, stitched inset
      // ring, and a restrained red glow. Static only — no flicker.
      return {
        ...plain,
        background:
          "repeating-linear-gradient(45deg,rgba(255,255,255,0.045) 0,rgba(255,255,255,0.045) 1px,transparent 1px,transparent 5px)," +
          "repeating-linear-gradient(-45deg,rgba(0,0,0,0.16) 0,rgba(0,0,0,0.16) 1px,transparent 1px,transparent 6px)," +
          `repeating-linear-gradient(90deg,${hexToRgba(ring, 13)} 0,${hexToRgba(ring, 13)} 1px,transparent 1px,transparent 11px),${base}`,
        shadow:
          `inset 0 0 0 3px ${baseSolid},inset 0 0 0 4px ${hexToRgba(ring, 78)},` +
          `0 0 18px ${hexToRgba(ring, 42)},5px 6px 0 rgba(0,0,0,0.6)`,
      };
    case "haunted":
      return {
        ...plain,
        background:
          "linear-gradient(180deg,transparent 58%,rgba(210,226,214,0.16) 78%,transparent 96%)," +
          "radial-gradient(ellipse 72% 34% at 18% 4%,rgba(220,232,222,0.2),transparent 72%)," +
          "radial-gradient(ellipse 64% 30% at 86% 96%,rgba(190,210,198,0.1),transparent 72%)," +
          `radial-gradient(ellipse 104% 92% at 50% 42%,transparent 42%,rgba(0,0,0,0.68) 100%),${base}`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 55)},inset 0 18px 34px rgba(0,0,0,0.55),` +
          "inset 0 -22px 38px rgba(0,0,0,0.62),0 10px 24px rgba(0,0,0,0.5)",
      };
    case "double-frame":
      return {
        ...plain,
        background:
          `radial-gradient(ellipse 105% 92% at 50% 42%,transparent 58%,rgba(0,0,0,0.26) 100%),${base}`,
        shadow:
          `inset 0 0 0 1px ${ring},inset 0 0 0 7px ${baseSolid},` +
          `inset 0 0 0 8px ${ring},inset 0 0 30px rgba(0,0,0,0.22)`,
      };
    case "headstone": {
      const light = mixHex(baseSolid, "#ffffff", 0.16);
      const dark = mixHex(baseSolid, "#000000", 0.3);
      return {
        ...plain,
        background: `linear-gradient(180deg,${hexToRgba(light, opacity)} 0%,${base} 58%,${hexToRgba(dark, opacity)} 100%)`,
        extra:
          `border-radius:46% 46% ${ec.panelRadius}px ${ec.panelRadius}px / 72px 72px ${ec.panelRadius}px ${ec.panelRadius}px;` +
          `border-top:3px solid ${mixHex(ring, "#ffffff", 0.3)};` +
          `padding-top:${Math.max(ec.panelPadding, 34)}px;`,
        shadow: "inset 0 12px 22px rgba(0,0,0,0.45),0 8px 18px rgba(0,0,0,0.45)",
      };
    }
    case "brass-plate": {
      // Riveted brass plate: a row of domed rivets along every edge
      // (sized gradient layers, like the ticket stub), brushed-metal
      // streaks, and a double inset ring in the border color. Rivet
      // highlight/shadow come from the ring color so one control
      // retints the whole plate.
      const rivet =
        `radial-gradient(circle,${mixHex(ring, "#ffffff", 0.55)} 0,${mixHex(ring, "#ffffff", 0.55)} 1.6px,` +
        `${ring} 2.6px,${mixHex(ring, "#000000", 0.45)} 4px,transparent 4.8px)`;
      return {
        ...plain,
        background:
          `${rivet},${rivet},${rivet},${rivet},` +
          "repeating-linear-gradient(0deg,rgba(255,255,255,0.035) 0,rgba(255,255,255,0.035) 1px,transparent 1px,transparent 4px)," +
          `radial-gradient(ellipse 105% 92% at 50% 42%,transparent 52%,rgba(0,0,0,0.5) 100%),${base}`,
        extra:
          "background-size:46px 20px,46px 20px,20px 46px,20px 46px,100% 100%,100% 100%,100% 100%;" +
          "background-position:23px 3px,23px calc(100% - 3px),3px 23px,calc(100% - 3px) 23px,0 0,0 0,0 0;" +
          "background-repeat:repeat-x,repeat-x,repeat-y,repeat-y,repeat,no-repeat,no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 36)}px;` +
          `padding-bottom:${Math.max(ec.panelPadding, 36)}px;` +
          `padding-left:${Math.max(ec.panelPadding, 38)}px;` +
          `padding-right:${Math.max(ec.panelPadding, 38)}px;`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 85)},inset 0 0 0 6px ${baseSolid},` +
          `inset 0 0 0 7px ${hexToRgba(ring, 65)},inset 0 14px 28px rgba(0,0,0,0.5),` +
          "0 10px 24px rgba(0,0,0,0.55)",
      };
    }
    case "vignette":
      return {
        ...plain,
        background:
          `radial-gradient(ellipse 100% 88% at 50% 42%,transparent 44%,rgba(0,0,0,0.62) 100%),${base}`,
        shadow: "inset 0 0 34px rgba(0,0,0,0.55)",
      };
    case "gilt-frame":
      return {
        ...plain,
        background:
          "linear-gradient(90deg,rgba(0,0,0,0.46),rgba(255,255,255,0.1) 6%,transparent 15%)," +
          "repeating-linear-gradient(0deg,transparent 0,transparent 54px,rgba(255,255,255,0.07) 54px,rgba(0,0,0,0.22) 58px,transparent 62px)," +
          "linear-gradient(90deg,transparent 0,transparent 96%,rgba(244,234,210,0.5) 97%,rgba(120,92,52,0.45) 98%,rgba(244,234,210,0.42) 99%,rgba(80,58,30,0.5) 100%)," +
          `${base}`,
        shadow:
          `inset 0 0 0 8px ${baseSolid},inset 0 0 0 9px ${ring},` +
          `inset 0 0 0 12px ${baseSolid},inset 14px 0 20px rgba(0,0,0,0.35)`,
      };
    case "ruled": {
      // Index-card ruling: horizontal lines spaced to the body line
      // height so text rows sit on them, plus a margin rule at the left.
      const period = Math.max(18, Math.round(ec.bodySize * ec.lineHeight));
      const line = hexToRgba(ring, 58);
      return {
        ...plain,
        background:
          `linear-gradient(90deg,transparent 33px,${hexToRgba("#b0534a", 55)} 33px,` +
          `${hexToRgba("#b0534a", 55)} 34px,transparent 34px),` +
          `repeating-linear-gradient(180deg,transparent 0,transparent ${period - 1}px,` +
          `${line} ${period - 1}px,${line} ${period}px),${base}`,
        extra: `padding-left:${Math.max(ec.panelPadding, 46)}px;`,
      };
    }
    case "recipe-card": {
      // A handwritten recipe card on parchment: gingham trim across
      // the top (accent 1 is the check color), binder holes and a red
      // margin rule down the left, ruled lines spaced to the body
      // line height, parchment mottling, and a faint stain ring in
      // the bottom corner. Sized gradient layers only, like the
      // dossier and ticket surfaces.
      const period = Math.max(18, Math.round(ec.bodySize * ec.lineHeight));
      const check = hexToRgba(ec.accent1, 52);
      const hole =
        "radial-gradient(circle,rgba(110,64,30,0.78) 4.5px,rgba(255,252,240,0.92) 5.5px," +
        "rgba(110,64,30,0.34) 7px,transparent 8px)";
      return {
        ...plain,
        background:
          "radial-gradient(circle at 50% 50%,transparent 26px,rgba(146,92,38,0.18) 30px," +
          "rgba(146,92,38,0.26) 34px,transparent 38px)," +
          `${hole},${hole},` +
          `repeating-linear-gradient(90deg,${check} 0,${check} 11px,transparent 11px,transparent 22px),` +
          `repeating-linear-gradient(0deg,${check} 0,${check} 11px,transparent 11px,transparent 22px),` +
          `linear-gradient(90deg,transparent 36px,${hexToRgba(ec.accent1, 55)} 36px,` +
          `${hexToRgba(ec.accent1, 55)} 38px,transparent 38px),` +
          `repeating-linear-gradient(180deg,transparent 0,transparent ${period - 1}px,` +
          `${hexToRgba(ring, 42)} ${period - 1}px,${hexToRgba(ring, 42)} ${period}px),` +
          "radial-gradient(ellipse 70% 40% at 12% 0%,rgba(255,255,255,0.34),transparent 70%)," +
          "radial-gradient(ellipse 62% 38% at 92% 100%,rgba(190,138,74,0.2),transparent 72%)," +
          `linear-gradient(165deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.18), opacity)},${base} 55%,${hexToRgba(mixHex(baseSolid, "#b07a45", 0.16), opacity)})`,
        extra:
          "background-size:96px 96px,24px 24px,24px 24px,100% 22px,100% 22px,100% 100%,100% 100%,100% 100%,100% 100%,100% 100%;" +
          "background-position:calc(100% - 4px) calc(100% - 2px),6px 54px,6px calc(100% - 78px),0 0,0 0,0 0,0 22px,0 0,0 0,0 0;" +
          "background-repeat:no-repeat,no-repeat,no-repeat,no-repeat,no-repeat,no-repeat,repeat,no-repeat,no-repeat,no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 40)}px;` +
          `padding-left:${Math.max(ec.panelPadding, 52)}px;`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 50)},6px 8px 0 rgba(101,62,28,0.28)`,
      };
    }
    case "stained-glass": {
      const panes = [ec.accent1, ec.accent2, ec.accent3, ec.accent4]
        .map((color, i) => `${hexToRgba(color, 78)} ${i * 52}px,${hexToRgba(color, 78)} ${(i + 1) * 52}px`)
        .join(",");
      return {
        ...plain,
        background:
          "repeating-linear-gradient(90deg,rgba(10,10,12,0.85) 0,rgba(10,10,12,0.85) 3px,transparent 3px,transparent 52px)," +
          `repeating-linear-gradient(90deg,${panes}),` +
          `linear-gradient(180deg,${base},${hexToRgba(mixHex(baseSolid, "#000000", 0.25), opacity)})`,
        extra:
          "background-size:100% 56px,100% 56px,100% 100%;background-repeat:no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 76)}px;`,
        shadow: "inset 0 0 40px rgba(0,0,0,0.5)",
      };
    }
    case "grid":
      return {
        ...plain,
        background:
          `linear-gradient(${hexToRgba(ring, 20)} 1px,transparent 1px) 0 0/26px 26px,` +
          `linear-gradient(90deg,${hexToRgba(ring, 20)} 1px,transparent 1px) 0 0/26px 26px,${base}`,
        shadow: "inset 0 1px 0 rgba(255,255,255,0.12),0 8px 18px rgba(0,0,0,0.32)",
      };
    case "grille":
      return {
        ...plain,
        background:
          `repeating-linear-gradient(90deg,${hexToRgba(ring, 34)} 0,${hexToRgba(ring, 34)} 3px,transparent 3px,transparent 34px),` +
          `repeating-linear-gradient(0deg,${hexToRgba(ring, 22)} 0,${hexToRgba(ring, 22)} 2px,transparent 2px,transparent 46px),${base}`,
        shadow: "inset 0 0 34px rgba(0,0,0,0.42)",
      };
    case "hazard": {
      // Hazard bands only at the top and bottom edges, so body text stays
      // on the solid panel instead of fighting diagonal stripes.
      const stripe = hexToRgba(ring, 88);
      const band = `repeating-linear-gradient(-45deg,${stripe} 0,${stripe} 11px,rgba(0,0,0,0.72) 11px,rgba(0,0,0,0.72) 22px)`;
      return {
        ...plain,
        background: `${band},${band},${base}`,
        extra:
          "background-size:100% 14px,100% 14px,100% 100%;" +
          "background-position:0 0,0 100%,0 0;" +
          "background-repeat:no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 34)}px;` +
          `padding-bottom:${Math.max(ec.panelPadding, 34)}px;`,
        shadow: "0 8px 20px rgba(0,0,0,0.45)",
      };
    }
    case "neon":
      // Neon tube frame: the border color is the tube; it glows inward
      // and outward over a dark panel with a wash of its own light.
      return {
        ...plain,
        background:
          `radial-gradient(ellipse 90% 42% at 50% 0%,${hexToRgba(ring, 26)},transparent 70%),` +
          `radial-gradient(ellipse 80% 36% at 50% 108%,${hexToRgba(ring, 18)},transparent 70%),${base}`,
        shadow:
          `inset 0 0 0 1px ${ring},inset 0 0 20px ${hexToRgba(ring, 42)},` +
          `0 0 7px ${ring},0 0 24px ${hexToRgba(ring, 68)}`,
      };
    case "window": {
      // Retro desktop window: title bar in the border color with three
      // beveled buttons, a status bar along the bottom, grey bevels.
      // No positioned elements — sized gradient layers only.
      const button = "linear-gradient(135deg,#ffffff 0%,#d8d4cc 42%,#8f8c84 100%)";
      return {
        ...plain,
        background:
          `${button},${button},${button},` +
          `linear-gradient(90deg,${ring},${mixHex(ring, "#ffffff", 0.38)}),` +
          "linear-gradient(180deg,rgba(255,255,255,0.6),rgba(0,0,0,0.16))," +
          `${base}`,
        extra:
          "background-size:18px 16px,18px 16px,18px 16px,100% 34px,100% 24px,100% 100%;" +
          "background-position:calc(100% - 24px) 9px,calc(100% - 48px) 9px,calc(100% - 72px) 9px,0 0,0 100%,0 0;" +
          "background-repeat:no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 54)}px;` +
          `padding-bottom:${Math.max(ec.panelPadding, 44)}px;`,
        shadow:
          "inset 1px 1px 0 rgba(255,255,255,0.9),inset -1px -1px 0 rgba(0,0,0,0.5)," +
          "7px 7px 0 rgba(0,0,0,0.38)",
      };
    }
    case "crt":
      // CRT screen: scanlines, aperture-grille RGB stripes, curved
      // highlight, vignette, phosphor glow in the border color.
      return {
        ...plain,
        background:
          "radial-gradient(ellipse 88% 34% at 50% -4%,rgba(255,255,255,0.17),transparent 70%)," +
          "repeating-linear-gradient(0deg,rgba(0,0,0,0.36) 0,rgba(0,0,0,0.36) 1px,transparent 1px,transparent 4px)," +
          "repeating-linear-gradient(90deg,rgba(255,80,80,0.07) 0,rgba(255,80,80,0.07) 1px,rgba(80,255,140,0.06) 1px,rgba(80,255,140,0.06) 2px,rgba(80,140,255,0.07) 2px,rgba(80,140,255,0.07) 3px,transparent 3px,transparent 4px)," +
          `radial-gradient(ellipse 104% 92% at 50% 44%,transparent 52%,rgba(0,0,0,0.66) 100%),${base}`,
        shadow:
          `inset 0 0 26px rgba(0,0,0,0.6),inset 0 0 0 1px ${hexToRgba(ring, 60)},` +
          `0 0 18px ${hexToRgba(ring, 38)}`,
      };
    case "ticket": {
      // Admit-one ticket: perforated stub down the left, punch holes,
      // a stripe across the top in the border color.
      const stub = hexToRgba(mixHex(baseSolid, ring, 0.22), opacity);
      return {
        ...plain,
        background:
          "radial-gradient(circle,rgba(0,0,0,0.3) 3.2px,transparent 4px)," +
          `repeating-linear-gradient(180deg,${hexToRgba(ring, 85)} 0,${hexToRgba(ring, 85)} 7px,transparent 7px,transparent 14px),` +
          `linear-gradient(90deg,${stub},${stub}),` +
          `linear-gradient(90deg,${ring},${ring}),${base}`,
        extra:
          "background-size:16px 44px,2px 100%,46px 100%,100% 9px,100% 100%;" +
          "background-position:7px 12px,46px 0,0 0,0 0,0 0;" +
          "background-repeat:repeat-y,no-repeat,no-repeat,no-repeat,no-repeat;" +
          `padding-left:${Math.max(ec.panelPadding, 66)}px;` +
          `padding-top:${Math.max(ec.panelPadding, 32)}px;`,
        shadow: "6px 7px 0 rgba(0,0,0,0.42)",
      };
    }
    case "marquee": {
      // Marquee bulbs around all four edges, glowing in the border color.
      const bulb =
        `radial-gradient(circle,${mixHex(ring, "#ffffff", 0.6)} 3.5px,` +
        `${ring} 5px,transparent 6.5px)`;
      return {
        ...plain,
        background:
          `${bulb},${bulb},${bulb},${bulb},` +
          `radial-gradient(ellipse 90% 50% at 50% 0%,${hexToRgba(ring, 20)},transparent 70%),${base}`,
        extra:
          "background-size:30px 18px,30px 18px,18px 30px,18px 30px,100% 100%,100% 100%;" +
          "background-position:0 3px,0 calc(100% - 3px),3px 0,calc(100% - 3px) 0,0 0,0 0;" +
          "background-repeat:repeat-x,repeat-x,repeat-y,repeat-y,no-repeat,no-repeat;" +
          `padding:${Math.max(ec.panelPadding, 32)}px;`,
        shadow: `inset 0 0 0 1px ${hexToRgba(ring, 55)},0 0 20px ${hexToRgba(ring, 45)}`,
      };
    }
    case "frost":
      return {
        ...plain,
        background:
          "radial-gradient(circle at 3% 2%,rgba(255,255,255,0.5),transparent 34%)," +
          "radial-gradient(circle at 98% 4%,rgba(255,255,255,0.42),transparent 30%)," +
          "radial-gradient(circle at 96% 98%,rgba(255,255,255,0.46),transparent 34%)," +
          "radial-gradient(circle at 2% 96%,rgba(255,255,255,0.38),transparent 30%)," +
          `${base}`,
        shadow: "inset 0 0 0 2px rgba(255,255,255,0.4),inset 0 0 30px rgba(255,255,255,0.22)",
      };
    case "chalk":
      return {
        ...plain,
        dashed: true,
        background:
          "radial-gradient(ellipse 60% 30% at 22% 12%,rgba(255,255,255,0.13),transparent 70%)," +
          "radial-gradient(ellipse 55% 28% at 82% 88%,rgba(255,255,255,0.1),transparent 70%)," +
          "repeating-linear-gradient(0deg,transparent 0,transparent 30px,rgba(255,255,255,0.05) 30px,rgba(255,255,255,0.05) 31px)," +
          `${base}`,
        shadow: "inset 0 0 34px rgba(0,0,0,0.5),0 8px 18px rgba(0,0,0,0.4)",
      };
    case "poster":
      return {
        ...plain,
        background:
          `repeating-conic-gradient(from -90deg at 50% -14%,${hexToRgba(ring, 22)} 0deg,${hexToRgba(ring, 22)} 5deg,transparent 5deg,transparent 11deg),${base}`,
        shadow: `inset 0 0 0 1px ${hexToRgba(ring, 60)},7px 7px 0 rgba(0,0,0,0.42)`,
      };
    case "noir":
      // Venetian-blind shadow bands across the panel with one amber
      // streetlamp pool in the top corner (the ring/border color is
      // the lamp). Bands stay faint so body text never fights them.
      return {
        ...plain,
        background:
          `radial-gradient(ellipse 72% 40% at 88% -6%,${hexToRgba(ring, 30)},transparent 68%),` +
          "repeating-linear-gradient(180deg,transparent 0,transparent 38px,rgba(0,0,0,0.2) 50px,rgba(0,0,0,0.34) 58px,transparent 62px)," +
          `radial-gradient(ellipse 104% 92% at 50% 42%,transparent 46%,rgba(0,0,0,0.6) 100%),${base}`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 40)},inset 0 14px 28px rgba(0,0,0,0.5),` +
          "0 10px 24px rgba(0,0,0,0.55)",
      };
    case "book-page":
      // An open book's page: spine shadow down the left, page-edge
      // lines on the right, a gilt inner frame in the border color.
      return {
        ...plain,
        background:
          "linear-gradient(90deg,rgba(60,36,16,0.42),rgba(60,36,16,0.14) 5%,transparent 11%)," +
          "repeating-linear-gradient(90deg,transparent 0,transparent 3px,rgba(120,92,52,0.35) 3px,rgba(120,92,52,0.35) 4px)," +
          `linear-gradient(180deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.14), opacity)},${base} 62%,${hexToRgba(mixHex(baseSolid, "#8a6a3a", 0.14), opacity)})`,
        extra:
          "background-size:100% 100%,9px 100%,100% 100%;" +
          "background-position:0 0,100% 0,0 0;" +
          "background-repeat:no-repeat;" +
          `padding-left:${Math.max(ec.panelPadding, 40)}px;`,
        shadow:
          `inset 0 0 0 7px ${baseSolid},inset 0 0 0 8px ${hexToRgba(ring, 75)},` +
          "inset 16px 0 22px rgba(60,36,16,0.28),7px 9px 0 rgba(0,0,0,0.4)",
      };
    case "label":
      // Apothecary bottle label: double-ruled frame in the border
      // color with a warm paper wash.
      return {
        ...plain,
        background:
          `linear-gradient(180deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.16), opacity)},${base} 58%,${hexToRgba(mixHex(baseSolid, "#8a6a3a", 0.12), opacity)})`,
        shadow:
          `inset 0 0 0 6px ${baseSolid},inset 0 0 0 7px ${hexToRgba(ring, 80)},` +
          `inset 0 0 0 11px ${baseSolid},inset 0 0 0 12px ${hexToRgba(ring, 55)},` +
          "6px 8px 0 rgba(0,0,0,0.35)",
      };
    case "polaroid":
      // Instant-photo mat: thick chin along the bottom (extra bottom
      // padding), slight warm wash, hard album shadow. Pair with the
      // panel tape strip and a small rotation for the album feel.
      return {
        ...plain,
        background:
          `linear-gradient(180deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.2), opacity)},${base} 70%)`,
        extra: `padding-bottom:${Math.max(ec.panelPadding, 22) + 30}px;`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 45)},8px 10px 0 rgba(0,0,0,0.3)`,
      };
    case "evidence":
      // Aged instant photo pinned to a board: red pushpin at top
      // center (sized gradient layer), sepia wash, thick chin.
      return {
        ...plain,
        background:
          "radial-gradient(circle at 50% 50%,#e05252 0,#c1272d 5px,rgba(0,0,0,0.35) 6px,transparent 7px)," +
          `linear-gradient(180deg,${hexToRgba(mixHex(baseSolid, "#ffffff", 0.1), opacity)},${base} 66%,${hexToRgba(mixHex(baseSolid, "#8a6a3a", 0.2), opacity)})`,
        extra:
          "background-size:22px 22px,100% 100%;" +
          "background-position:50% 5px,0 0;" +
          "background-repeat:no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 36)}px;` +
          `padding-bottom:${Math.max(ec.panelPadding, 22) + 28}px;`,
        shadow: "8px 10px 0 rgba(0,0,0,0.5)",
      };
    case "zine":
      // Photocopied zine page: halftone dots over the mat, silver
      // duct-tape band across the top, hard offset shadow.
      return {
        ...plain,
        background:
          "linear-gradient(180deg,rgba(192,192,200,0.92),rgba(160,160,170,0.92))," +
          `radial-gradient(circle,${hexToRgba(ring, 30)} 1.6px,transparent 2px) 0 0/9px 9px,` +
          `${base}`,
        extra:
          "background-size:46% 26px,9px 9px,100% 100%;" +
          "background-position:50% 0,0 0,0 0;" +
          "background-repeat:no-repeat,repeat,no-repeat;" +
          `padding-top:${Math.max(ec.panelPadding, 42)}px;` +
          `padding-bottom:${Math.max(ec.panelPadding, 22) + 26}px;`,
        shadow: `7px 7px 0 ${hexToRgba(ring, 85)}`,
      };
    case "seance":
      // Spirit photo: pale fogged mat, mist wash across the middle,
      // a curled corner lifting at the bottom right.
      return {
        ...plain,
        background:
          "linear-gradient(315deg,rgba(0,0,0,0.34) 0,rgba(255,255,255,0.5) 26px,transparent 44px)," +
          "linear-gradient(180deg,transparent 52%,rgba(220,232,222,0.22) 74%,transparent 94%)," +
          `radial-gradient(ellipse 100% 88% at 50% 40%,transparent 48%,rgba(40,52,46,0.3) 100%),${base}`,
        extra: `padding-bottom:${Math.max(ec.panelPadding, 22) + 28}px;`,
        shadow:
          `inset 0 0 0 1px ${hexToRgba(ring, 55)},inset 0 0 34px rgba(90,110,98,0.35),` +
          "8px 10px 0 rgba(0,0,0,0.45)",
      };
    default:
      return plain;
  }
}

export function generateHtml(rawConfig: Config, sections: Section[]): string {
  const c = sanitizeConfig(rawConfig);
  const clipped = c.shape === "clipped" || c.shape === "torn";
  const shadow =
    c.shadowBlur > 0 || c.shadowX !== 0 || c.shadowY !== 0
      ? hexToRgba(c.shadowColor, c.shadowOpacity)
      : null;
  let frame = "";
  if (c.shape === "clipped") frame += `clip-path:${clippedClip(Math.max(10, c.radius * 3))};`;
  if (c.shape === "torn") frame += `clip-path:${TORN_CLIP};`;
  if (c.shape === "rounded") frame += `border-radius:${c.radius}px;`;
  if (c.shape === "arch")
    frame += `border-radius:50% 50% ${c.radius}px ${c.radius}px / 110px 110px ${c.radius}px ${c.radius}px;`;
  if (c.shape === "double") frame += `border-radius:${c.radius}px;`;
  if (c.borderWidth > 0 && !clipped)
    frame += `border:${c.borderWidth}px ${c.borderStyle} ${hexToRgba(c.borderColor, c.borderOpacity)};`;
  // The double frame's outer ring is faked with box-shadow spreads, not
  // outline + outline-offset (Janitor-risky): a frame-colored spread
  // paints the gap, a wider spread behind it paints the ring, and the
  // drop shadow joins the same list. The gap is opaque frame color
  // rather than see-through — the price of the fake, and invisible
  // against the frame itself.
  const frameShadows: string[] = [];
  if (c.shape === "double" && c.outlineWidth > 0) {
    const gap = Math.max(0, c.outlineOffset);
    frameShadows.push(`0 0 0 ${gap}px ${c.bgColor1}`);
    frameShadows.push(`0 0 0 ${gap + c.outlineWidth}px ${c.outlineColor}`);
  }
  if (shadow && !clipped)
    frameShadows.push(`${c.shadowX}px ${c.shadowY}px ${c.shadowBlur}px ${shadow}`);
  if (frameShadows.length) frame += `box-shadow:${frameShadows.join(",")};`;
  if (shadow && clipped)
    frame += `filter:drop-shadow(${c.shadowX}px ${c.shadowY}px ${c.shadowBlur}px ${shadow});`;

  const width = c.fullWidth ? "width:100%;" : `max-width:${c.maxWidth}px;width:100%;`;
  const margin = c.alignCenter
    ? `margin:${c.outerMarginY}px auto;`
    : `margin:${c.outerMarginY}px 0;`;
  // A torn frame gets a minimum padding so the deckled clip can never
  // reach the text, whatever the padding controls say.
  const padX = c.shape === "torn" ? Math.max(14, c.paddingX) : c.paddingX;
  const padY = c.shape === "torn" ? Math.max(14, c.paddingY) : c.paddingY;
  const outerStyle =
    `${width}${margin}box-sizing:border-box;padding:${padY}px ${padX}px;` +
    `background:${backgroundValue(c)};color:${c.bodyColor};font-family:${c.bodyFont};` +
    `font-size:${c.bodySize}px;font-weight:${c.bodyWeight};font-style:${c.bodyItalic ? "italic" : "normal"};` +
    `text-transform:${c.bodyTransform};line-height:${c.lineHeight};letter-spacing:${c.bodyLetterSpacing}px;` +
    `text-align:${c.bodyAlign};${TEXT_WRAP}overflow:hidden;${frame}`;

  // Frame pieces are built separately, then interleaved with the
  // sections by loadSequence — default slots reproduce the classic
  // banner → title → subtitle → sections → footer exactly.
  let bannerHtml = "";
  if (c.bannerUrl.trim()) {
    const fade = c.bannerFade
      ? "-webkit-mask-image:linear-gradient(180deg,#000 62%,transparent 100%);mask-image:linear-gradient(180deg,#000 62%,transparent 100%);"
      : "";
    // "whole" fit: width:auto with max-width:100% and height:auto
    // lets the image keep its own aspect ratio, capped by both the
    // column width and max-height at the chosen banner height. In
    // a narrow column — Janitor on a phone — the banner simply
    // gets shorter instead of cropping its sides, so text baked
    // into the image edges survives. In a wide column the
    // max-height cap wins instead: the banner's width shrinks
    // below the column width (a 16:9 banner capped at 220px tall
    // renders ~391px wide however wide the column is). That
    // leftover space is why alignment matters — width:100% would
    // stretch the box to the full column and leave the auto side
    // margins nothing to distribute, so the image hugged the left
    // edge of the posted page; width:auto leaves real leftover
    // space for bannerAlign's auto margins (center by default) to
    // place it where the user chose. When the banner does fill
    // the column the margins compute to zero, so narrow columns
    // are unchanged. No object-fit here: with a clamped height it
    // would crop the very edges "whole" exists to keep. The
    // "cover" fit is the opposite trade — full column width at a
    // fixed height, object-fit:cover cropping the sides whenever
    // the column is narrower than bannerHeight × the image's
    // aspect ratio. If a host strips max-height, "whole" degrades
    // to the full uncropped image; if it strips margins, the
    // banner falls back to the left, never cropped.
    const bannerSizing =
      c.bannerFit === "cover"
        ? `width:100%;height:${c.bannerHeight}px;object-fit:cover;object-position:${c.bannerPosition};`
        : `width:auto;max-width:100%;height:auto;max-height:${c.bannerHeight}px;`;
    const bannerBottom = c.captionText.trim() ? 8 : 22;
    const bannerMargin =
      c.bannerAlign === "left"
        ? `0 0 ${bannerBottom}px 0`
        : c.bannerAlign === "right"
          ? `0 0 ${bannerBottom}px auto`
          : `0 auto ${bannerBottom}px auto`;
    bannerHtml +=
      `<img src="${escapeHtml(c.bannerUrl.trim())}" alt="" style="display:block;` +
      `${bannerSizing}border-radius:${c.bannerRadius}px;` +
      `opacity:${round(c.bannerOpacity / 100)};margin:${bannerMargin};${fade}${imageFilterCss(c.bannerFilter)}">`;
    if (c.captionText.trim()) {
      bannerHtml += `<div data-jce-matter="caption" style="${TEXT_WRAP}font-family:${c.captionFont};text-align:${c.captionAlign};font-size:${c.captionSize}px;font-weight:${c.captionWeight};letter-spacing:${c.captionSpacing}px;text-transform:${c.captionTransform};line-height:${c.captionLineHeight};color:${c.captionColor};font-style:${c.captionItalic ? "italic" : "normal"};margin:0 0 22px 0;">${inlineHtml(c.captionText.trim(), c)}</div>`;
    }
  }

  let titleHtml = "";
  if (c.titleText.trim()) {
    titleHtml +=
      `<div data-jce-matter="title" style="${TEXT_WRAP}font-family:${c.titleFont};font-size:${c.titleSize}px;font-weight:${c.titleWeight};font-style:${c.titleItalic ? "italic" : "normal"};color:${c.titleColor};` +
      `text-align:${c.titleAlign};letter-spacing:${c.titleSpacing}px;text-transform:${c.titleTransform};` +
      `line-height:${c.titleLineHeight};margin:0 0 ${c.subtitleText.trim() ? 6 : 22}px 0;` +
      `${textEffectCss(c.titleEffect, c.titleEffectColor)}">${escapeHtml(c.titleText.trim())}</div>`;
  }
  let subtitleHtml = "";
  if (c.subtitleText.trim()) {
    subtitleHtml += `<div data-jce-matter="subtitle" style="${TEXT_WRAP}font-family:${c.subtitleFont};text-align:${c.subtitleAlign};font-size:${c.subtitleSize}px;font-weight:${c.subtitleWeight};letter-spacing:${c.subtitleSpacing}px;text-transform:${c.subtitleTransform};line-height:${c.subtitleLineHeight};color:${c.subtitleColor};font-style:${c.subtitleItalic ? "italic" : "normal"};margin:0 0 24px 0;">${inlineHtml(c.subtitleText.trim(), c)}</div>`;
  }

  let polaroidCount = 0;
  const renderBlock = (b: Block, ec: Config, accent: string | null, sectionIndex: number): string => {
    const flip =
      b.type === "image" && b.layout === "polaroid"
        ? b.alternateTilt && polaroidCount++ % 2 === 1
        : false;
    return blockHtml(b, ec, accent, flip, sectionIndex);
  };
  const cleanSections = sanitizeSections(sections);
  const fadePositions = endFadePositions(c, cleanSections);
  const sectionHtml = cleanSections.map((section, idx) => {
    const overrides = section.style ?? {};
    // Effective config for this section: global values with this section's
    // overrides on top. Missing override keys inherit the global value.
    // The end fade tints it at two depths: the section's top (heading,
    // panel surface) and its middle (body accents, blocks), with a
    // gradient layer carrying the panel from top tint to bottom tint,
    // so the whole section sits on the same ramp as the frame wash.
    const position = fadePositions[idx]!;
    const mid = (position.top + position.bottom) / 2;
    const baseEc: Config = { ...c, ...overrides };
    const ec: Config = endFadeTintConfig(
      baseEc,
      endFadePanelAlphaAt(c, position.top),
      overrides,
    );
    const ecMid: Config = endFadeTintConfig(
      baseEc,
      endFadePanelAlphaAt(c, mid),
      overrides,
    );
    const accent = c.perSectionAccent ? ec[ACCENTS[idx % ACCENTS.length]!] : null;
    const accentMid = c.perSectionAccent ? ecMid[ACCENTS[idx % ACCENTS.length]!] : null;
    const dropHere =
      overrides.dropCap !== undefined
        ? overrides.dropCap !== "none"
        : c.dropCap === "each" || (c.dropCap === "first" && idx === 0);
    const body = paragraphsHtml(ecMid, section.body, dropHere, true);
    // Body text style rides on a wrapper so per-section font/size/color/
    // alignment apply to this section only, in preview and export alike.
    const bodyWrap =
      `<div style="font-family:${ec.bodyFont};font-size:${ec.bodySize}px;` +
      `font-weight:${ec.bodyWeight};font-style:${ec.bodyItalic ? "italic" : "normal"};` +
      `text-transform:${ec.bodyTransform};line-height:${ec.lineHeight};color:${ec.bodyColor};` +
      `text-align:${ec.bodyAlign};letter-spacing:${ec.bodyLetterSpacing}px;${TEXT_WRAP}">${body}</div>`;
    const blocksBefore = (section.blocks ?? [])
      .filter((b) => b.placement === "before")
      .map((b) => renderBlock(b, ecMid, accentMid, idx))
      .join("");
    const blocksAfter = (section.blocks ?? [])
      .filter((b) => b.placement === "after")
      .map((b) => renderBlock(b, ecMid, accentMid, idx))
      .join("");
    let block: string;
    if (c.detailsMode) {
      const hintAccent = overrides.ornamentColor !== undefined ? null : accent;
      const hint = c.summaryHint.trim()
        ? ` <span style="${TEXT_WRAP}font-size:0.62em;letter-spacing:2px;text-transform:uppercase;color:${hintAccent ?? ec.ornamentColor};">${escapeHtml(c.summaryHint.trim())}</span>`
        : "";
      const heading = section.heading.trim()
        ? headingHtml(ec, section.heading.trim(), accent, overrides)
        : "";
      // Summary carries the heading markup; strip its outer margins via wrapper.
      block =
        `<details${c.detailsOpen ? " open" : ""} style="margin:0;">` +
        `<summary style="cursor:pointer;list-style:none;">${heading}${hint}</summary>` +
        `${blocksBefore}${bodyWrap}${blocksAfter}</details>`;
    } else {
      const heading = section.heading.trim()
        ? headingHtml(ec, section.heading.trim(), accent, overrides)
        : "";
      block = `${heading}${blocksBefore}${bodyWrap}${blocksAfter}`;
    }
    if (ec.sectionPanel) {
      let panelFrame = "";
      if (ec.panelShape === "rounded" || ec.panelShape === "double")
        panelFrame += `border-radius:${ec.panelRadius}px;`;
      if (ec.panelShape === "arch")
        panelFrame += `border-radius:46% 46% ${ec.panelRadius}px ${ec.panelRadius}px / 72px 72px ${ec.panelRadius}px ${ec.panelRadius}px;`;
      if (ec.panelShape === "clipped") panelFrame += `clip-path:${clippedClip(14)};`;
      if (ec.panelShape === "torn") panelFrame += `clip-path:${TORN_CLIP};`;
      const panelAccent = overrides.panelBorderColor !== undefined ? null : accent;
      const surface = panelSurface(ec, idx, panelAccent);
      if (ec.panelBorderWidth > 0 && ec.panelShape !== "clipped" && ec.panelShape !== "torn")
        panelFrame += `border:${ec.panelBorderWidth}px ${surface.dashed ? "dashed" : ec.panelBorderStyle} ${hexToRgba(panelAccent ?? ec.panelBorderColor, ec.panelBorderOpacity)};`;
      const panelShadows: string[] = [];
      if (surface.shadow) panelShadows.push(surface.shadow);
      if (ec.panelShape === "double") {
        // Inner ring via inset spreads — no outline-offset.
        const ringColor = hexToRgba(panelAccent ?? ec.panelBorderColor, ec.panelBorderOpacity);
        panelShadows.push(
          `inset 0 0 0 6px ${ec.panelCycleColors ? [ec.accent1, ec.accent2, ec.accent3, ec.accent4][idx % 4]! : ec.panelBgColor}`,
          `inset 0 0 0 7px ${ringColor}`,
        );
      }
      if (panelShadows.length) panelFrame += `box-shadow:${panelShadows.join(",")};`;
      const overlay = endFadePanelOverlay(c, position);
      let surfaceExtra = surface.extra;
      if (overlay) {
        // The overlay becomes the first background layer; prepend a
        // matching entry to each sizing list the surface declares so
        // its own layers keep their sizes, positions, and repeats.
        surfaceExtra = surfaceExtra
          .replace("background-size:", "background-size:100% 100%,")
          .replace("background-position:", "background-position:0 0,")
          .replace("background-repeat:", "background-repeat:no-repeat,");
      }
      const background = overlay
        ? `${overlay},${surface.background}`
        : surface.background;
      // Torn/clipped panels keep a minimum padding so the deckled edge
      // never eats into the letter text.
      const padding =
        ec.panelShape === "torn" || ec.panelShape === "clipped"
          ? Math.max(16, ec.panelPadding)
          : ec.panelShape === "arch"
            ? Math.max(28, ec.panelPadding)
            : ec.panelPadding;
      // Panel settings ride along in a data attribute (like blocks) so
      // exported HTML brought back through In / Out restores the paper,
      // tilt, and closing exactly; the visible markup stands on its own
      // if Janitor strips the attribute. Overrides spread first, then
      // the panel fields explicitly. Colors come from baseEc — the
      // untinted config — not ec/ecMid: the end fade tints at render
      // time, so storing tinted colors would tint them a second time
      // on re-import with End Fade still active.
      const panelData = dataAttr("data-jce-panel", {
        ...overrides,
        sectionPanel: true,
        panelTexture: ec.panelTexture,
        panelPaperColor: baseEc.panelPaperColor,
        panelBgColor: baseEc.panelBgColor,
        panelBgOpacity: ec.panelBgOpacity,
        panelPadding: ec.panelPadding,
        panelShape: ec.panelShape,
        panelRadius: ec.panelRadius,
        panelRotation: ec.panelRotation,
        panelCycleColors: ec.panelCycleColors,
        panelTape: ec.panelTape,
        panelTapeColor: ec.panelTapeColor,
        panelBorderWidth: ec.panelBorderWidth,
        panelBorderStyle: ec.panelBorderStyle,
        panelBorderColor: baseEc.panelBorderColor,
        panelBorderOpacity: ec.panelBorderOpacity,
        closingAlign: ec.closingAlign,
        closingItalic: ec.closingItalic,
        closingCount: ec.closingCount,
      });
      const tape = ec.panelTape ? tapeHtml(ec.panelTapeColor, padding) : "";
      block =
        `<div${panelData} style="background:${background};` +
        `padding:${padding}px;box-sizing:border-box;${panelFrame}${surfaceExtra}">${tape}${block}</div>`;
      // Wrapper carries the tilt and the drop shadow: a shadow on the
      // clipped panel itself would be clipped away with the corners,
      // while drop-shadow on the wrapper follows the deckled shape.
      // Side margins give a tilted panel room so its corners never push
      // past the frame edge on a phone.
      const rotation = Math.max(-2, Math.min(2, ec.panelRotation));
      const needsWrapper =
        rotation !== 0 || ec.panelShape === "torn" || ec.panelShape === "clipped";
      if (needsWrapper) {
        const tilt = rotation !== 0 ? `transform:rotate(${rotation}deg);` : "";
        const sideMargin = rotation !== 0 ? 8 : 0;
        block =
          `<div style="margin:0 ${sideMargin}px;${tilt}` +
          `filter:drop-shadow(0 10px 18px rgba(0,0,0,0.35));">${block}</div>`;
      }
    }
    return block;
  });

  let footerHtml = "";
  if (c.footerText.trim()) {
    // The footer sits in the deep end of the end fade; its divider
    // and text tint with it (guarded, so the text never gets harder
    // to read against the faded frame).
    const footerEc = endFadeTintConfig(c, endFadePanelAlphaAt(c, 1));
    const footerFade = endFadeColor(c);
    const footerBg = mixHex(c.bgColor1, footerFade, endFadeAlphaAt(c, 1));
    const footerCandidate = mixHex(
      c.footerColor,
      footerFade,
      endFadePanelAlphaAt(c, 1) * 0.5,
    );
    const footerColor =
      (contrastRatio(footerCandidate, footerBg) ?? 0) >=
      (contrastRatio(c.footerColor, footerBg) ?? 0)
        ? footerCandidate
        : c.footerColor;
    // footerMarginTop is the total space above the footer line. With a
    // divider, the divider sits centered in that space (its own height
    // counted), so turning the divider on doesn't push the footer down.
    let footerTopMargin = c.footerMarginTop;
    if (c.footerDivider !== "none") {
      const dividerHeight =
        c.footerDivider === "ornament" ? c.dividerOrnamentSize : c.dividerWidth;
      const slack = Math.max(0, c.footerMarginTop - dividerHeight);
      const above = Math.floor(slack / 2);
      footerHtml += dividerHtml(footerEc, c.footerDivider, above, slack - above);
      footerTopMargin = 0;
    }
    footerHtml += `<div data-jce-matter="footer" data-jce-footer-divider="${c.footerDivider}" data-jce-footer-margin="${c.footerMarginTop}" style="${TEXT_WRAP}font-family:${c.footerFont};text-align:${c.footerAlign};font-size:${c.footerSize}px;font-weight:${c.footerWeight};letter-spacing:${c.footerSpacing}px;text-transform:${c.footerTransform};line-height:${c.footerLineHeight};color:${footerColor};font-style:${c.footerItalic ? "italic" : "normal"};margin:${footerTopMargin}px 0 0 0;">${inlineHtml(c.footerText.trim(), c)}</div>`;
  }

  // Interleave frame pieces and sections in load order. Between two
  // sections the between-sections divider/gap applies as always;
  // frame pieces carry their own margins, so only a piece moved in
  // among the sections needs a gap where its margin assumed the frame
  // edge (above a mid-list banner/title/subtitle, below a mid-list
  // footer). Default slots assemble byte-identically to before.
  const matterHtml: Record<MatterKind, string> = {
    banner: bannerHtml,
    title: titleHtml,
    subtitle: subtitleHtml,
    footer: footerHtml,
  };
  const gapHtml = `<div style="height:${c.sectionGap}px;line-height:0;font-size:0;">&nbsp;</div>`;
  const sequence = loadSequence(c, sectionHtml.length);
  let inner = "";
  sequence.forEach((item, i) => {
    const prev = sequence[i - 1];
    if (prev) {
      if (prev.kind === "section" && item.kind === "section") {
        inner +=
          c.divider === "none"
            ? gapHtml
            : dividerHtml(
                endFadeTintConfig(
                  c,
                  endFadePanelAlphaAt(c, fadePositions[prev.index]!.bottom),
                ),
              );
      } else if (
        prev.kind === "section" &&
        item.kind === "matter" &&
        item.matter !== "footer"
      ) {
        inner += gapHtml;
      } else if (
        prev.kind === "matter" &&
        item.kind === "section" &&
        (prev.matter === "footer" ||
          (prev.matter === "title" && c.subtitleText.trim() !== ""))
      ) {
        inner += gapHtml;
      }
    }
    inner += item.kind === "section" ? sectionHtml[item.index]! : matterHtml[item.matter];
  });

  return dedupeInlineStyles(`<div style="${outerStyle}">${inner}</div>`);
}

// Pretty variant for reading/editing by hand. Janitor can turn indented or
// blank lines into code blocks, so the compact form is the paste-safe one.
export function prettifyHtml(html: string): string {
  return html.replace(/></g, ">\n<");
}

export function contrastRatio(fg: string, bg: string): number | null {
  const lum = (hex: string): number | null => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const n = parseInt(m[1]!, 16);
    const chan = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * chan[0]! + 0.7152 * chan[1]! + 0.0722 * chan[2]!;
  };
  const a = lum(fg);
  const b = lum(bg);
  if (a === null || b === null) return null;
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

// ---------- sanitization ----------
// Config can arrive from pasted HTML, a design bundle, or storage. Every
// value that lands inside a style="…" attribute is allowlisted/coerced here
// so nothing can break out of the attribute in the preview or the export.

const COLOR_FIELDS = [
  "borderColor", "outlineColor", "shadowColor", "bgColor1", "bgColor2",
  "bgColor3", "bgEndFadeColor", "textureColor", "titleColor", "subtitleColor", "headingColor",
  "ruleColor", "ornamentColor", "headingShadowColor", "bodyColor",
  "strongColor", "emColor", "linkColor", "blockquoteColor", "listMarkerColor", "dropCapColor", "panelBgColor", "panelPaperColor",
  "panelBorderColor", "accent1", "accent2", "accent3", "accent4",
  "dividerColor", "captionColor", "footerColor", "titleEffectColor",
  "headingEffectColor", "panelTapeColor",
] as const;

const ENUM_FIELDS: Record<string, string[]> = {
  shape: ["none", "rounded", "clipped", "torn", "arch", "double"],
  borderStyle: ["solid", "double", "dashed", "dotted", "groove", "ridge", "inset", "outset"],
  bgType: ["solid", "linear", "radial", "layered"],
  texture: ["none", "striations", "mist", "vignette", "frost", "grain", "reeds", "rings", "grid", "dots", "diagonal", "pinstripe", "grille", "hazard", "sunburst", "checker", "bricks", "scanlines", "rain", "blinds", "snow", "gingham", "damask", "cork", "halftone", "wood", "waves", "diamonds", "stars", "gears"],
  outlineStyle: ["solid", "double", "dashed", "dotted", "groove", "ridge", "inset", "outset"],
  titleAlign: ["left", "center", "right", "justify"],
  titleTransform: ["none", "uppercase", "lowercase", "capitalize"],
  subtitleAlign: ["left", "center", "right", "justify"],
  subtitleTransform: ["none", "uppercase", "lowercase", "capitalize"],
  headingTransform: ["none", "uppercase", "lowercase", "capitalize"],
  headingAlign: ["left", "center", "right", "justify"],
  headingRule: ["none", "above", "below", "both", "sides"],
  ruleStyle: ["solid", "double", "dashed", "dotted", "groove", "ridge", "inset", "outset"],
  bodyAlign: ["left", "center", "right", "justify"],
  bodyTransform: ["none", "uppercase", "lowercase", "capitalize"],
  dropCap: ["none", "first", "each"],
  panelShape: ["rounded", "clipped", "torn", "arch", "double", "none"],
  panelTexture: ["none", "dossier", "paper", "scrapbook", "scanlines", "glass", "hard-shadow", "pinstripe", "rocker", "double-frame", "haunted", "headstone", "vignette", "gilt-frame", "stained-glass", "ruled", "recipe-card", "grid", "grille", "hazard", "neon", "window", "crt", "ticket", "marquee", "frost", "chalk", "poster", "noir", "book-page", "label", "polaroid", "evidence", "zine", "seance", "brass-plate"],
  chipShape: ["square", "rounded", "pill", "patch", "neon"],
  titleEffect: ["none", "engraved", "neon", "foil", "chromatic", "pixel", "sticker", "embossed", "underline-fade", "double-shadow"],
  headingEffect: ["none", "engraved", "neon", "foil", "chromatic", "pixel", "sticker", "embossed", "underline-fade", "double-shadow"],
  blockquoteStyle: ["bar", "panel", "ledger", "plain"],
  listStyle: ["disc", "dash", "diamond", "number"],
  bannerFilter: ["none", "muted", "mono", "sepia", "contrast"],
  closingAlign: ["none", "right", "center"],
  panelBorderStyle: ["solid", "double", "dashed", "dotted", "groove", "ridge", "inset", "outset"],
  divider: ["none", "rule", "ornament", "fade", "hazard", "iron", "taskbar", "bulbs", "scallop"],
  bannerFit: ["whole", "cover"],
  bannerAlign: ["left", "center", "right"],
  bannerPosition: ["center", "top", "bottom"],
  captionAlign: ["left", "center", "right", "justify"],
  captionTransform: ["none", "uppercase", "lowercase", "capitalize"],
  footerAlign: ["left", "center", "right", "justify"],
  footerTransform: ["none", "uppercase", "lowercase", "capitalize"],
  footerDivider: ["none", "ornament", "rule", "fade", "hazard", "iron", "taskbar", "bulbs", "scallop"],
};

const FONT_FIELDS = [
  "titleFont", "subtitleFont", "headingFont", "bodyFont", "dropCapFont",
  "captionFont", "footerFont",
] as const;

const GENERIC_FAMILIES = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui",
  "ui-serif", "ui-sans-serif", "ui-monospace",
]);

function sanitizeFont(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const exact = FONTS.find((f) => f.value === value);
  if (exact) return exact.value;
  // A preset mentioned by first family alone (e.g. imported HTML naming
  // just "Georgia") maps to that preset's full stack.
  const firstFamily = value.split(",")[0]?.replace(/['"]/g, "").trim().toLowerCase() ?? "";
  if (!firstFamily) return fallback;
  // Prefer a preset whose first family matches ("EB Garamond" alone should
  // not land on the Garamond stack that merely lists it as a fallback);
  // only then accept a match against any family in a preset's stack.
  const familyOf = (part: string) => part.replace(/['"]/g, "").trim().toLowerCase();
  const match =
    FONTS.find((f) => familyOf(f.value.split(",")[0] ?? "") === firstFamily) ??
    FONTS.find((f) => f.value.split(",").some((part) => familyOf(part) === firstFamily));
  if (match && !value.includes(",")) return match.value;
  // Custom family names (typed in the editor or recovered from imported
  // HTML) are kept, reduced to characters that cannot break out of the
  // style attribute: letters, digits, spaces, and hyphens only.
  const families = value
    .split(",")
    .map((part) => part.replace(/[^A-Za-z0-9 -]/g, "").replace(/\s+/g, " ").trim().slice(0, 48))
    .filter(Boolean)
    .slice(0, 4);
  if (!families.length) return fallback;
  const rendered = families.map((family) =>
    GENERIC_FAMILIES.has(family.toLowerCase()) || !family.includes(" ")
      ? family
      : `'${family}'`,
  );
  if (!families.some((f) => GENERIC_FAMILIES.has(f.toLowerCase()))) {
    rendered.push("serif");
  }
  return rendered.join(",");
}

export function sanitizeConfig(input: Partial<Config>): Config {
  // Designs saved before subtitle/caption/footer had their own text controls
  // inherited those looks from the title/body. Seed the new fields from the
  // values they used to follow so old designs render unchanged.
  const migrated: Partial<Config> = { ...input };
  if (migrated.subtitleAlign === undefined && typeof input.titleAlign === "string")
    migrated.subtitleAlign = input.titleAlign;
  for (const field of ["subtitleFont", "captionFont", "footerFont"] as const) {
    if (migrated[field] === undefined && typeof input.bodyFont === "string")
      migrated[field] = input.bodyFont;
  }
  for (const field of ["subtitleLineHeight", "captionLineHeight", "footerLineHeight"] as const) {
    if (migrated[field] === undefined && typeof input.lineHeight === "number")
      migrated[field] = input.lineHeight;
  }
  if (migrated.dividerOpacity === undefined && input.divider === "rule")
    migrated.dividerOpacity = 60;
  // The footer used to sit sectionGap below the last section. Seed the
  // new space-above-footer from it so saved designs render unchanged;
  // footerDivider defaults to "none" the same way.
  if (
    migrated.footerMarginTop === undefined &&
    typeof input.sectionGap === "number" &&
    Number.isFinite(input.sectionGap)
  )
    migrated.footerMarginTop = input.sectionGap;
  const merged: Config = { ...DEFAULT_CONFIG, ...migrated };
  const out = { ...merged } as unknown as Record<string, unknown>;
  const defaults = DEFAULT_CONFIG as unknown as Record<string, unknown>;

  for (const key of Object.keys(DEFAULT_CONFIG) as (keyof Config)[]) {
    const value = merged[key];
    const fallback = defaults[key];
    if (typeof fallback === "number") {
      const n = typeof value === "number" ? value : Number(value);
      out[key] = Number.isFinite(n) ? Math.max(-200, Math.min(2000, n)) : fallback;
    } else if (typeof fallback === "boolean") {
      out[key] = value === true;
    } else if (typeof fallback === "string") {
      out[key] = typeof value === "string" ? value : fallback;
    }
  }
  for (const field of COLOR_FIELDS) {
    const value = out[field];
    out[field] =
      typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim())
        ? value.trim().toLowerCase()
        : defaults[field];
  }
  for (const [field, allowed] of Object.entries(ENUM_FIELDS)) {
    if (!allowed.includes(out[field] as string)) out[field] = defaults[field];
  }
  for (const field of FONT_FIELDS) {
    out[field] = sanitizeFont(out[field], defaults[field] as string);
  }
  out.panelRotation = Math.max(-2, Math.min(2, Number(out.panelRotation) || 0));
  out.bgEndFadeStrength = Math.max(
    0,
    Math.min(100, Number(out.bgEndFadeStrength) || 0),
  );
  out.bgEndFadeStart = Math.max(
    0,
    Math.min(95, Number(out.bgEndFadeStart) || 0),
  );
  // The slider runs 0-64, but a design seeded from a larger sectionGap
  // keeps its exact spacing until the slider is touched.
  out.footerMarginTop = Math.max(
    0,
    Math.min(200, Number(out.footerMarginTop) || 0),
  );
  out.closingCount = Math.max(
    1,
    Math.min(3, Math.round(Number(out.closingCount) || 1)),
  );
  // Ornament is rendered as text (escaped), but keep it short regardless.
  out.ornament = String(out.ornament ?? "").slice(0, 4);
  // Banner must be a plain http(s) image URL.
  const banner = String(out.bannerUrl ?? "").trim();
  out.bannerUrl = /^https?:\/\/[^\s"'<>]+$/i.test(banner) ? banner : "";
  // Load-in slots are whole section counts; 999 is the footer's
  // "after the last section, however many there are" sentinel.
  for (const field of ["bannerSlot", "titleSlot", "subtitleSlot", "footerSlot"]) {
    const n = Number(out[field]);
    out[field] = Number.isFinite(n)
      ? Math.max(0, Math.min(999, Math.round(n)))
      : defaults[field];
  }
  out.matterOrder = matterOrderList(out as unknown as Config).join(",");
  return out as unknown as Config;
}

/**
 * Coerce one block from storage, a bundle, or imported HTML into safe
 * shape. Unknown types are dropped; missing fields fall back to the fresh
 * block defaults, so a block written by a newer editor still loads here.
 * Every value that lands in a style attribute or an HTML attribute is
 * allowlisted, clamped, or escaped at render time.
 */
export function sanitizeBlock(input: unknown, index = 0): Block | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const type = raw.type;
  if (
    type !== "collapsible" && type !== "chipRow" && type !== "sectionHeader" &&
    type !== "divider" && type !== "warning" && type !== "callout" &&
    type !== "metaStrip" && type !== "image" && type !== "waxSeal"
  ) {
    return null;
  }
  const base = createBlock(type);
  const str = (value: unknown, max: number, fallback: string): string =>
    typeof value === "string" ? value.slice(0, max) : fallback;
  const num = (value: unknown, min: number, max: number, fallback: number): number => {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  };
  const bool = (value: unknown, fallback: boolean): boolean =>
    typeof value === "boolean" ? value : fallback;
  const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
    typeof value === "string" && (allowed as readonly string[]).includes(value)
      ? (value as T)
      : fallback;
  const colorOrNull = (value: unknown): string | null =>
    typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim())
      ? value.trim().toLowerCase()
      : null;
  const sizeOrNull = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(9, Math.min(48, value))
      : null;
  const idOf = (value: unknown, fallback: string): string =>
    typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : fallback;

  const common = {
    id: idOf(raw.id, `block-${index + 1}`),
    placement: oneOf(raw.placement, ["before", "after"] as const, base.placement),
  };

  switch (type) {
    case "collapsible": {
      const d = base as CollapsibleBlock;
      return {
        ...common, type,
        label: str(raw.label, 200, d.label),
        sideLabel: str(raw.sideLabel, 40, d.sideLabel),
        body: str(raw.body, 20000, d.body),
        variant: oneOf(raw.variant, ["plain", "hazard", "accent", "redacted", "ledger"] as const, d.variant),
        labelAlign: oneOf(raw.labelAlign, ["left", "center", "right"] as const, d.labelAlign),
        textAlign: oneOf(raw.textAlign, ["inherit", "left", "center", "right", "justify"] as const, d.textAlign),
        startOpen: bool(raw.startOpen, d.startOpen),
        group: str(raw.group, 80, d.group),
        accentColor: colorOrNull(raw.accentColor),
        labelColor: colorOrNull(raw.labelColor),
        textColor: colorOrNull(raw.textColor),
        panelColor: colorOrNull(raw.panelColor),
        textSize: sizeOrNull(raw.textSize),
      };
    }
    case "chipRow": {
      const d = base as ChipRowBlock;
      const rawChips = Array.isArray(raw.chips) ? raw.chips.slice(0, 40) : d.chips;
      return {
        ...common, type,
        chips: rawChips.map((chip, i) => {
          const c = (chip ?? {}) as Record<string, unknown>;
          return {
            id: idOf(c.id, `chip-${i + 1}`),
            text: str(c.text, 80, ""),
            variant: oneOf(c.variant, ["plain", "accent", "filled"] as const, "plain"),
          };
        }),
        align: oneOf(raw.align, ["left", "center", "right"] as const, d.align),
        shape: oneOf(raw.shape, ["inherit", "square", "rounded", "pill", "patch", "neon"] as const, d.shape),
        accentColor: colorOrNull(raw.accentColor),
        textColor: colorOrNull(raw.textColor),
        textSize: sizeOrNull(raw.textSize),
      };
    }
    case "sectionHeader": {
      const d = base as SectionHeaderBlock;
      return {
        ...common, type,
        eyebrow: str(raw.eyebrow, 120, d.eyebrow),
        title: str(raw.title, 200, d.title),
        sideLabel: str(raw.sideLabel, 40, d.sideLabel),
        mirror: bool(raw.mirror, d.mirror),
        rule: oneOf(raw.rule, ["gradient", "solid", "double", "none"] as const, d.rule),
        titleFont:
          typeof raw.titleFont === "string" && raw.titleFont.trim()
            ? sanitizeFont(raw.titleFont, FONTS[0]!.value)
            : null,
        titleSize: sizeOrNull(raw.titleSize),
        titleColor: colorOrNull(raw.titleColor),
        accentColor: colorOrNull(raw.accentColor),
      };
    }
    case "divider": {
      const d = base as DividerBlock;
      return {
        ...common, type,
        variant: oneOf(
          raw.variant,
          ["line", "ornament", "gradient", "neon", "double", "hazard", "iron"] as const,
          d.variant,
        ),
        ornament: str(raw.ornament, 40, d.ornament),
        width: num(raw.width, 10, 100, d.width),
        thickness: num(raw.thickness, 1, 8, d.thickness),
        color: colorOrNull(raw.color),
        spaceAbove: num(raw.spaceAbove, 0, 96, d.spaceAbove),
        spaceBelow: num(raw.spaceBelow, 0, 96, d.spaceBelow),
        ornamentSize: num(raw.ornamentSize, 9, 40, d.ornamentSize),
      };
    }
    case "warning": {
      const d = base as WarningBlock;
      const rawTiers = Array.isArray(raw.tiers) ? raw.tiers.slice(0, 12) : d.tiers;
      return {
        ...common, type,
        heading: str(raw.heading, 200, d.heading),
        body: str(raw.body, 20000, d.body),
        tiers: rawTiers.map((tier, i) => {
          const t = (tier ?? {}) as Record<string, unknown>;
          return {
            id: idOf(t.id, `tier-${i + 1}`),
            label: str(t.label, 60, ""),
            text: str(t.text, 2000, ""),
            color: colorOrNull(t.color) ?? "#c9554a",
          };
        }),
        accentColor: colorOrNull(raw.accentColor),
        icon: str(raw.icon, 8, d.icon),
        headingColor: colorOrNull(raw.headingColor),
        textColor: colorOrNull(raw.textColor),
        panelColor: colorOrNull(raw.panelColor),
        textSize: sizeOrNull(raw.textSize),
      };
    }
    case "callout": {
      const d = base as CalloutBlock;
      return {
        ...common, type,
        kind: oneOf(raw.kind, ["margin", "quote", "ledger"] as const, d.kind),
        speaker: str(raw.speaker, 120, d.speaker),
        date: str(raw.date, 80, d.date),
        body: str(raw.body, 20000, d.body),
        accentColor: colorOrNull(raw.accentColor),
        panelColor: colorOrNull(raw.panelColor),
        textColor: colorOrNull(raw.textColor),
        textSize: sizeOrNull(raw.textSize),
      };
    }
    case "metaStrip": {
      const d = base as MetaStripBlock;
      const rawItems = Array.isArray(raw.items) ? raw.items.slice(0, 12) : d.items;
      return {
        ...common, type,
        items: rawItems.map((item, i) => {
          const it = (item ?? {}) as Record<string, unknown>;
          return {
            id: idOf(it.id, `meta-${i + 1}`),
            label: str(it.label, 60, ""),
            value: str(it.value, 160, ""),
          };
        }),
        align: oneOf(raw.align, ["left", "center", "between"] as const, d.align),
        rule: oneOf(raw.rule, ["none", "top", "bottom", "both"] as const, d.rule),
        accentColor: colorOrNull(raw.accentColor),
        textColor: colorOrNull(raw.textColor),
        textSize: sizeOrNull(raw.textSize),
      };
    }
    case "image": {
      const d = base as ImageBlock;
      // Accept a singular url/alt shape too, so a hand-written bundle with
      // one image still loads.
      const rawImages = Array.isArray(raw.images)
        ? raw.images.slice(0, 12)
        : typeof raw.url === "string"
          ? [{ url: raw.url, alt: raw.alt }]
          : d.images;
      const images = rawImages.map((image, i) => {
        const im = (image ?? {}) as Record<string, unknown>;
        return {
          id: idOf(im.id, `image-${i + 1}`),
          url: str(im.url, 2000, ""),
          alt: str(im.alt, 300, ""),
        };
      });
      return {
        ...common, type,
        images: images.length ? images : d.images,
        caption: str(raw.caption, 500, d.caption),
        layout: oneOf(
          raw.layout,
          ["banner", "polaroid", "portrait", "strip", "duo", "triptych"] as const,
          d.layout,
        ),
        width: num(raw.width, 20, 100, d.width),
        height: num(raw.height, 60, 720, d.height),
        radius: num(raw.radius, 0, 48, d.radius),
        borderWidth: num(raw.borderWidth, 0, 12, d.borderWidth),
        borderColor: colorOrNull(raw.borderColor),
        rotation: num(raw.rotation, -12, 12, d.rotation),
        swipeHint: str(raw.swipeHint, 40, d.swipeHint),
        filter: oneOf(
          raw.filter,
          ["none", "muted", "mono", "sepia", "contrast"] as const,
          d.filter,
        ),
        chin: num(raw.chin, 14, 96, d.chin),
        alternateTilt: bool(raw.alternateTilt, d.alternateTilt),
        tape: bool(raw.tape, d.tape),
        tapeColor: colorOrNull(raw.tapeColor),
        polaroidVariant: oneOf(
          raw.polaroidVariant,
          ["classic", "evidence", "zine", "seance"] as const,
          d.polaroidVariant,
        ),
        captionColor: colorOrNull(raw.captionColor),
        captionSize: sizeOrNull(raw.captionSize),
        badge: str(raw.badge, 40, d.badge),
        edgeFade: bool(raw.edgeFade, d.edgeFade),
      };
    }
    case "waxSeal": {
      const d = base as WaxSealBlock;
      return {
        ...common, type,
        glyph: str(raw.glyph, 8, d.glyph),
        size: num(raw.size, 36, 120, d.size),
        position: oneOf(
          raw.position,
          ["bottom-right", "bottom-center", "top-center"] as const,
          d.position,
        ),
        color: colorOrNull(raw.color),
        glyphColor: colorOrNull(raw.glyphColor),
        label: str(raw.label, 200, d.label),
      };
    }
  }
}

export function sanitizeBlocks(input: unknown): Block[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const blocks: Block[] = [];
  input.slice(0, 60).forEach((raw, index) => {
    const block = sanitizeBlock(raw, index);
    if (!block) return;
    let id = block.id;
    let suffix = 2;
    while (seen.has(id)) {
      id = `${block.id}-${suffix}`;
      suffix += 1;
    }
    seen.add(id);
    blocks.push(id === block.id ? block : { ...block, id });
  });
  return blocks;
}

/**
 * Coerce sections from storage, a bundle, or an importer into safe shape.
 * Sections saved before per-section styles existed have no `style` key and
 * pass through untouched; override values are validated exactly like the
 * matching global config fields, and unknown keys are dropped.
 */
export function sanitizeSections(input: unknown): Section[] {
  if (!Array.isArray(input)) return [];
  return input.map((raw) => {
    const entry = (raw ?? {}) as Partial<Section>;
    const section: Section = {
      heading: typeof entry.heading === "string" ? entry.heading : "",
      body: typeof entry.body === "string" ? entry.body : "",
    };
    const rawStyle = entry.style;
    if (rawStyle && typeof rawStyle === "object") {
      const present = SECTION_STYLE_KEYS.filter(
        (key) => (rawStyle as Record<string, unknown>)[key] !== undefined,
      );
      if (present.length) {
        const validated = sanitizeConfig(rawStyle as Partial<Config>);
        const style: Record<string, unknown> = {};
        for (const key of present) style[key] = validated[key];
        section.style = style as SectionStyle;
      }
    }
    // Stored in export order (before-body blocks, then after-body) so
    // the editor list, preview, and exports always agree. Designs saved
    // with interleaved blocks render identically — only the list order
    // in the editor settles into the order the export already used.
    const blocks = orderBlocks(sanitizeBlocks(entry.blocks));
    if (blocks.length) section.blocks = blocks;
    return section;
  });
}
