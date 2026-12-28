import { Fragment } from "react";
import {
  Accordion,
  ColorField,
  FontField,
  Group,
  MarkdownTextArea,
  Note,
  SelectField,
  Slider,
  TextField,
  Toggle,
} from "./controls";
import {
  BLOCK_LABELS,
  DIVIDER_ORNAMENT_PRESETS,
  FONTS,
  WARNING_ICON_PRESETS,
  blockPanelBg,
  cloneBlock,
  createBlock,
  moveBlockOrder,
  newBlockId,
  orderBlocks,
  polaroidCaptionInk,
  setBlockPlacement,
  singleBlockWarnings,
  type Block,
  type BlockType,
  type ChipRowBlock,
  type CollapsibleBlock,
  type Config,
  type DividerBlock,
  type ImageBlock,
  type Section,
  type SectionHeaderBlock,
  type WarningBlock,
  type WaxSealBlock,
} from "./editor";

// Field editors for the seven block types. Blocks inherit the section's
// effective fonts and colors; override controls start in "inherit" and
// only store a value once the user deliberately sets one.

interface EditorCtx {
  /** Unique accessible-name prefix, e.g. "Section 1 block 2". */
  prefix: string;
  /** Section effective config (global + per-section overrides). */
  eff: Config;
  accentInherited: string;
  panelInherited: string;
}

function NullableColor({
  label,
  aria,
  value,
  inherited,
  onChange,
}: {
  label: string;
  aria: string;
  value: string | null;
  inherited: string;
  onChange: (v: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Toggle
        label={`${label} — inherit section`}
        ariaLabel={`${aria} inherit section color`}
        value={value === null}
        onChange={(inherit) => onChange(inherit ? null : inherited)}
      />
      {value !== null && (
        <ColorField label={label} ariaLabel={aria} value={value} onChange={onChange} />
      )}
    </div>
  );
}

function NullableSize({
  label,
  aria,
  value,
  inherited,
  onChange,
}: {
  label: string;
  aria: string;
  value: number | null;
  inherited: number;
  onChange: (v: number | null) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Toggle
        label={`${label} — inherit section`}
        ariaLabel={`${aria} inherit section size`}
        value={value === null}
        onChange={(inherit) => onChange(inherit ? null : inherited)}
      />
      {value !== null && (
        <Slider
          label={label}
          ariaLabel={aria}
          value={value}
          min={9}
          max={40}
          step={0.5}
          unit="px"
          onChange={onChange}
        />
      )}
    </div>
  );
}

function BlockTextArea({
  label,
  aria,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  aria: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  // Only markdown-parsing block bodies (collapsible, warning card) use
  // this, so it carries the B/I wrap buttons and the syntax hint.
  return (
    <MarkdownTextArea
      label={label}
      ariaLabel={aria}
      value={value}
      placeholder={placeholder}
      onChange={onChange}
    />
  );
}

function ItemButtons({
  aria,
  canUp,
  canDown,
  canRemove,
  onUp,
  onDown,
  onRemove,
}: {
  aria: string;
  canUp: boolean;
  canDown: boolean;
  canRemove: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}) {
  const buttonClass =
    "rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" aria-label={`Move ${aria} up`} className={buttonClass} disabled={!canUp} onClick={onUp}>
        ↑
      </button>
      <button type="button" aria-label={`Move ${aria} down`} className={buttonClass} disabled={!canDown} onClick={onDown}>
        ↓
      </button>
      <button
        type="button"
        aria-label={`Remove ${aria}`}
        className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--danger)] disabled:opacity-40"
        disabled={!canRemove}
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  );
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const next = [...items];
  const target = index + direction;
  if (target < 0 || target >= next.length) return items;
  const [moved] = next.splice(index, 1);
  if (moved) next.splice(target, 0, moved);
  return next;
}

function CollapsibleFields({
  block,
  ctx,
  update,
}: {
  block: CollapsibleBlock;
  ctx: EditorCtx;
  update: (next: CollapsibleBlock) => void;
}) {
  const set = <K extends keyof CollapsibleBlock>(key: K, value: CollapsibleBlock[K]) =>
    update({ ...block, [key]: value });
  return (
    <>
      <TextField label="Label" ariaLabel={`${ctx.prefix} label`} value={block.label} onChange={(v) => set("label", v)} />
      <TextField
        label="Side label (optional)"
        ariaLabel={`${ctx.prefix} side label`}
        value={block.sideLabel}
        placeholder="e.g. OPEN or READ"
        onChange={(v) => set("sideLabel", v)}
      />
      <BlockTextArea
        label="Body text"
        aria={`${ctx.prefix} body text`}
        value={block.body}
        placeholder="The text revealed when opened. Blank line = new paragraph."
        onChange={(v) => set("body", v)}
      />
      <SelectField
        label="Variant"
        ariaLabel={`${ctx.prefix} variant`}
        value={block.variant}
        options={[
          { label: "Plain panel", value: "plain" },
          { label: "Hazard stripes header", value: "hazard" },
          { label: "Accent bar", value: "accent" },
        ]}
        onChange={(v) => set("variant", v as CollapsibleBlock["variant"])}
      />
      <Toggle
        label="Start open"
        ariaLabel={`${ctx.prefix} start open`}
        value={block.startOpen}
        onChange={(v) => set("startOpen", v)}
      />
      <TextField
        label="Accordion group (optional)"
        ariaLabel={`${ctx.prefix} accordion group`}
        value={block.group}
        placeholder="Same name = opening one closes the others"
        onChange={(v) => set("group", v)}
      />
      <NullableColor label="Accent color" aria={`${ctx.prefix} accent color`} value={block.accentColor} inherited={ctx.accentInherited} onChange={(v) => set("accentColor", v)} />
      <NullableColor label="Label color" aria={`${ctx.prefix} label color`} value={block.labelColor} inherited={ctx.eff.headingColor} onChange={(v) => set("labelColor", v)} />
      <NullableColor label="Body text color" aria={`${ctx.prefix} body text color`} value={block.textColor} inherited={ctx.eff.bodyColor} onChange={(v) => set("textColor", v)} />
      <NullableColor label="Panel color" aria={`${ctx.prefix} panel color`} value={block.panelColor} inherited={ctx.panelInherited} onChange={(v) => set("panelColor", v)} />
      <NullableSize label="Text size" aria={`${ctx.prefix} text size`} value={block.textSize} inherited={ctx.eff.bodySize} onChange={(v) => set("textSize", v)} />
    </>
  );
}

function ChipRowFields({
  block,
  ctx,
  update,
}: {
  block: ChipRowBlock;
  ctx: EditorCtx;
  update: (next: ChipRowBlock) => void;
}) {
  const set = <K extends keyof ChipRowBlock>(key: K, value: ChipRowBlock[K]) =>
    update({ ...block, [key]: value });
  return (
    <>
      {block.chips.map((chip, i) => (
        <div key={chip.id} className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
          <TextField
            label={`Chip ${i + 1} text`}
            ariaLabel={`${ctx.prefix} chip ${i + 1} text`}
            value={chip.text}
            onChange={(v) =>
              set("chips", block.chips.map((c) => (c.id === chip.id ? { ...c, text: v } : c)))
            }
          />
          <SelectField
            label={`Chip ${i + 1} variant`}
            ariaLabel={`${ctx.prefix} chip ${i + 1} variant`}
            value={chip.variant}
            options={[
              { label: "Plain", value: "plain" },
              { label: "Accent outline", value: "accent" },
              { label: "Filled", value: "filled" },
            ]}
            onChange={(v) =>
              set(
                "chips",
                block.chips.map((c) =>
                  c.id === chip.id ? { ...c, variant: v as typeof chip.variant } : c,
                ),
              )
            }
          />
          <ItemButtons
            aria={`${ctx.prefix} chip ${i + 1}`}
            canUp={i > 0}
            canDown={i < block.chips.length - 1}
            canRemove={block.chips.length > 1}
            onUp={() => set("chips", moveItem(block.chips, i, -1))}
            onDown={() => set("chips", moveItem(block.chips, i, 1))}
            onRemove={() => set("chips", block.chips.filter((c) => c.id !== chip.id))}
          />
        </div>
      ))}
      <button
        type="button"
        aria-label={`Add chip to ${ctx.prefix}`}
        className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
        onClick={() =>
          set("chips", [...block.chips, { id: newBlockId("chip"), text: "New chip", variant: "plain" }])
        }
      >
        Add chip
      </button>
      <SelectField
        label="Alignment"
        ariaLabel={`${ctx.prefix} alignment`}
        value={block.align}
        options={[
          { label: "Left", value: "left" },
          { label: "Center", value: "center" },
          { label: "Right", value: "right" },
        ]}
        onChange={(v) => set("align", v as ChipRowBlock["align"])}
      />
      <SelectField
        label="Chip shape"
        ariaLabel={`${ctx.prefix} chip shape`}
        value={block.shape}
        options={[
          { label: "Inherit default chip shape", value: "inherit" },
          { label: "Square", value: "square" },
          { label: "Rounded", value: "rounded" },
          { label: "Pill", value: "pill" },
          { label: "Patch (stitched, uppercase)", value: "patch" },
          { label: "Neon glow (uppercase)", value: "neon" },
        ]}
        onChange={(v) => set("shape", v as ChipRowBlock["shape"])}
      />
      <NullableColor label="Accent color" aria={`${ctx.prefix} accent color`} value={block.accentColor} inherited={ctx.accentInherited} onChange={(v) => set("accentColor", v)} />
      <NullableColor label="Text color" aria={`${ctx.prefix} text color`} value={block.textColor} inherited={ctx.eff.bodyColor} onChange={(v) => set("textColor", v)} />
      <NullableSize label="Text size" aria={`${ctx.prefix} text size`} value={block.textSize} inherited={Math.max(12, ctx.eff.bodySize - 2)} onChange={(v) => set("textSize", v)} />
      <Note>Chips wrap onto the next line on narrow screens. Inherit follows the default chip shape in Style (patch under Dive Bar); patch chips get a stitched inner ring and a slight static tilt; neon chips glow in their border color.</Note>
    </>
  );
}

function SectionHeaderFields({
  block,
  ctx,
  update,
}: {
  block: SectionHeaderBlock;
  ctx: EditorCtx;
  update: (next: SectionHeaderBlock) => void;
}) {
  const set = <K extends keyof SectionHeaderBlock>(key: K, value: SectionHeaderBlock[K]) =>
    update({ ...block, [key]: value });
  return (
    <>
      <TextField label="Eyebrow (optional)" ariaLabel={`${ctx.prefix} eyebrow`} value={block.eyebrow} placeholder="Small line above the title" onChange={(v) => set("eyebrow", v)} />
      <TextField label="Title" ariaLabel={`${ctx.prefix} title`} value={block.title} onChange={(v) => set("title", v)} />
      <TextField label="Side label (optional)" ariaLabel={`${ctx.prefix} side label`} value={block.sideLabel} placeholder="e.g. 01 or PAGE 1" onChange={(v) => set("sideLabel", v)} />
      <Toggle
        label="Mirror (title right, side label left)"
        ariaLabel={`${ctx.prefix} mirror left right`}
        value={block.mirror}
        onChange={(v) => set("mirror", v)}
      />
      <SelectField
        label="Rule under header"
        ariaLabel={`${ctx.prefix} rule style`}
        value={block.rule}
        options={[
          { label: "Fading gradient", value: "gradient" },
          { label: "Solid", value: "solid" },
          { label: "Double", value: "double" },
          { label: "None", value: "none" },
        ]}
        onChange={(v) => set("rule", v as SectionHeaderBlock["rule"])}
      />
      <div className="flex flex-col gap-1">
        <Toggle
          label="Title font — inherit section heading"
          ariaLabel={`${ctx.prefix} title font inherit section heading`}
          value={block.titleFont === null}
          onChange={(inherit) => set("titleFont", inherit ? null : ctx.eff.headingFont)}
        />
        {block.titleFont !== null && (
          <FontField
            label="Title font"
            ariaLabel={`${ctx.prefix} title font`}
            value={block.titleFont}
            options={FONTS}
            onChange={(v) => set("titleFont", v)}
          />
        )}
      </div>
      <NullableSize label="Title size" aria={`${ctx.prefix} title size`} value={block.titleSize} inherited={ctx.eff.headingSize} onChange={(v) => set("titleSize", v)} />
      <NullableColor label="Title color" aria={`${ctx.prefix} title color`} value={block.titleColor} inherited={ctx.eff.headingColor} onChange={(v) => set("titleColor", v)} />
      <NullableColor label="Accent color" aria={`${ctx.prefix} accent color`} value={block.accentColor} inherited={ctx.accentInherited} onChange={(v) => set("accentColor", v)} />
    </>
  );
}

function DividerFields({
  block,
  ctx,
  update,
}: {
  block: DividerBlock;
  ctx: EditorCtx;
  update: (next: DividerBlock) => void;
}) {
  const set = <K extends keyof DividerBlock>(key: K, value: DividerBlock[K]) =>
    update({ ...block, [key]: value });
  const presetValue = DIVIDER_ORNAMENT_PRESETS.includes(block.ornament) ? block.ornament : "";
  return (
    <>
      <SelectField
        label="Variant"
        ariaLabel={`${ctx.prefix} variant`}
        value={block.variant}
        options={[
          { label: "Plain line", value: "line" },
          { label: "Ornament glyphs", value: "ornament" },
          { label: "Gradient fade", value: "gradient" },
          { label: "Neon glow", value: "neon" },
          { label: "Double rule", value: "double" },
          { label: "Hazard stripes", value: "hazard" },
          { label: "Iron rule", value: "iron" },
        ]}
        onChange={(v) => set("variant", v as DividerBlock["variant"])}
      />
      {block.variant === "ornament" && (
        <>
          <SelectField
            label="Ornament preset"
            ariaLabel={`${ctx.prefix} ornament preset`}
            value={presetValue}
            options={[
              { label: "Custom (edit below)", value: "" },
              ...DIVIDER_ORNAMENT_PRESETS.map((preset) => ({ label: preset, value: preset })),
            ]}
            onChange={(v) => {
              if (v) set("ornament", v);
            }}
          />
          <TextField
            label="Ornament glyphs"
            ariaLabel={`${ctx.prefix} ornament glyphs`}
            value={block.ornament}
            onChange={(v) => set("ornament", v)}
          />
          <Slider
            label="Ornament size"
            ariaLabel={`${ctx.prefix} ornament size`}
            value={block.ornamentSize}
            min={9}
            max={40}
            step={0.5}
            unit="px"
            onChange={(v) => set("ornamentSize", v)}
          />
        </>
      )}
      <Slider label="Width" ariaLabel={`${ctx.prefix} width`} value={block.width} min={10} max={100} step={1} unit="%" onChange={(v) => set("width", v)} />
      <Slider label="Thickness" ariaLabel={`${ctx.prefix} thickness`} value={block.thickness} min={1} max={8} step={0.5} unit="px" onChange={(v) => set("thickness", v)} />
      <NullableColor label="Color" aria={`${ctx.prefix} color`} value={block.color} inherited={ctx.eff.dividerColor} onChange={(v) => set("color", v)} />
      <Slider label="Space above" ariaLabel={`${ctx.prefix} space above`} value={block.spaceAbove} min={0} max={96} step={1} unit="px" onChange={(v) => set("spaceAbove", v)} />
      <Slider label="Space below" ariaLabel={`${ctx.prefix} space below`} value={block.spaceBelow} min={0} max={96} step={1} unit="px" onChange={(v) => set("spaceBelow", v)} />
    </>
  );
}

function WarningFields({
  block,
  ctx,
  update,
}: {
  block: WarningBlock;
  ctx: EditorCtx;
  update: (next: WarningBlock) => void;
}) {
  const set = <K extends keyof WarningBlock>(key: K, value: WarningBlock[K]) =>
    update({ ...block, [key]: value });
  const iconPreset = WARNING_ICON_PRESETS.includes(block.icon) ? block.icon : "custom";
  return (
    <>
      <TextField label="Heading" ariaLabel={`${ctx.prefix} heading`} value={block.heading} onChange={(v) => set("heading", v)} />
      <SelectField
        label="Icon glyph preset"
        ariaLabel={`${ctx.prefix} icon glyph preset`}
        value={iconPreset}
        options={[
          { label: "Custom (edit below)", value: "custom" },
          ...WARNING_ICON_PRESETS.map((icon) => ({
            label: icon === "" ? "None" : icon,
            value: icon,
          })),
        ]}
        onChange={(v) => {
          if (v !== "custom") set("icon", v);
        }}
      />
      <TextField label="Icon glyph" ariaLabel={`${ctx.prefix} icon glyph`} value={block.icon} placeholder="One glyph, or leave empty" onChange={(v) => set("icon", v)} />
      <BlockTextArea
        label="Body text"
        aria={`${ctx.prefix} body text`}
        value={block.body}
        placeholder="What the reader should know. Blank line = new paragraph."
        onChange={(v) => set("body", v)}
      />
      {block.tiers.map((tier, i) => (
        <div key={tier.id} className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
          <TextField
            label={`Tier ${i + 1} label`}
            ariaLabel={`${ctx.prefix} tier ${i + 1} label`}
            value={tier.label}
            placeholder="e.g. Heavy, Medium, Also"
            onChange={(v) =>
              set("tiers", block.tiers.map((t) => (t.id === tier.id ? { ...t, label: v } : t)))
            }
          />
          <TextField
            label={`Tier ${i + 1} text`}
            ariaLabel={`${ctx.prefix} tier ${i + 1} text`}
            value={tier.text}
            onChange={(v) =>
              set("tiers", block.tiers.map((t) => (t.id === tier.id ? { ...t, text: v } : t)))
            }
          />
          <ColorField
            label={`Tier ${i + 1} accent color`}
            ariaLabel={`${ctx.prefix} tier ${i + 1} accent color`}
            value={tier.color}
            onChange={(v) =>
              set("tiers", block.tiers.map((t) => (t.id === tier.id ? { ...t, color: v } : t)))
            }
          />
          <ItemButtons
            aria={`${ctx.prefix} tier ${i + 1}`}
            canUp={i > 0}
            canDown={i < block.tiers.length - 1}
            canRemove
            onUp={() => set("tiers", moveItem(block.tiers, i, -1))}
            onDown={() => set("tiers", moveItem(block.tiers, i, 1))}
            onRemove={() => set("tiers", block.tiers.filter((t) => t.id !== tier.id))}
          />
        </div>
      ))}
      <button
        type="button"
        aria-label={`Add tier row to ${ctx.prefix}`}
        className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
        onClick={() =>
          set("tiers", [
            ...block.tiers,
            { id: newBlockId("tier"), label: "Note", text: "", color: "#c9554a" },
          ])
        }
      >
        Add tier row
      </button>
      <NullableColor label="Accent bar color" aria={`${ctx.prefix} accent bar color`} value={block.accentColor} inherited={ctx.accentInherited} onChange={(v) => set("accentColor", v)} />
      <NullableColor label="Heading color" aria={`${ctx.prefix} heading color`} value={block.headingColor} inherited={ctx.eff.headingColor} onChange={(v) => set("headingColor", v)} />
      <NullableColor label="Body text color" aria={`${ctx.prefix} body text color`} value={block.textColor} inherited={ctx.eff.bodyColor} onChange={(v) => set("textColor", v)} />
      <NullableColor label="Panel color" aria={`${ctx.prefix} panel color`} value={block.panelColor} inherited={ctx.panelInherited} onChange={(v) => set("panelColor", v)} />
      <NullableSize label="Text size" aria={`${ctx.prefix} text size`} value={block.textSize} inherited={ctx.eff.bodySize} onChange={(v) => set("textSize", v)} />
      <Note>With a softer heading this doubles as a general alert or info card.</Note>
    </>
  );
}

function ImageFields({
  block,
  ctx,
  update,
}: {
  block: ImageBlock;
  ctx: EditorCtx;
  update: (next: ImageBlock) => void;
}) {
  const set = <K extends keyof ImageBlock>(key: K, value: ImageBlock[K]) =>
    update({ ...block, [key]: value });
  const shown = block.layout === "strip" ? block.images : block.images.slice(0, 1);
  return (
    <>
      <SelectField
        label="Layout"
        ariaLabel={`${ctx.prefix} layout`}
        value={block.layout}
        options={[
          { label: "Banner (wide crop)", value: "banner" },
          { label: "Polaroid (tilted mat)", value: "polaroid" },
          { label: "Portrait (tall crop)", value: "portrait" },
          { label: "Gallery strip (swipe)", value: "strip" },
        ]}
        onChange={(v) => {
          const layout = v as ImageBlock["layout"];
          // A fresh polaroid starts with the thick chin and a sepia
          // cast; both stay adjustable below.
          update(
            layout === "polaroid"
              ? {
                  ...block,
                  layout,
                  chin: Math.max(block.chin, 44),
                  filter: block.filter === "none" ? "sepia" : block.filter,
                }
              : { ...block, layout },
          );
        }}
      />
      {shown.map((image, i) => (
        <div key={image.id} className="flex flex-col gap-2 rounded-md border border-[var(--border)] p-2">
          <TextField
            label={block.layout === "strip" ? `Image ${i + 1} URL` : "Image URL"}
            ariaLabel={`${ctx.prefix} image ${i + 1} URL`}
            value={image.url}
            placeholder="Paste a Janitor-hosted image link"
            onChange={(v) =>
              set("images", block.images.map((im) => (im.id === image.id ? { ...im, url: v } : im)))
            }
          />
          <TextField
            label={block.layout === "strip" ? `Image ${i + 1} alt text` : "Alt text"}
            ariaLabel={`${ctx.prefix} image ${i + 1} alt text`}
            value={image.alt}
            placeholder="Describe the image for screen readers"
            onChange={(v) =>
              set("images", block.images.map((im) => (im.id === image.id ? { ...im, alt: v } : im)))
            }
          />
          {block.layout === "strip" && (
            <ItemButtons
              aria={`${ctx.prefix} image ${i + 1}`}
              canUp={i > 0}
              canDown={i < block.images.length - 1}
              canRemove={block.images.length > 1}
              onUp={() => set("images", moveItem(block.images, i, -1))}
              onDown={() => set("images", moveItem(block.images, i, 1))}
              onRemove={() => set("images", block.images.filter((im) => im.id !== image.id))}
            />
          )}
        </div>
      ))}
      {block.layout === "strip" && (
        <button
          type="button"
          aria-label={`Add image to ${ctx.prefix}`}
          className="self-start rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm text-[var(--text)]"
          onClick={() =>
            set("images", [...block.images, { id: newBlockId("image"), url: "", alt: "" }])
          }
        >
          Add image
        </button>
      )}
      {block.layout !== "strip" && block.images.length > 1 && (
        <Note>
          Only the first image shows in this layout. Switch to gallery strip to use
          all {block.images.length}.
        </Note>
      )}
      <TextField label="Caption (optional)" ariaLabel={`${ctx.prefix} caption`} value={block.caption} onChange={(v) => set("caption", v)} />
      <Slider label="Width" ariaLabel={`${ctx.prefix} width`} value={block.width} min={20} max={100} step={1} unit="%" onChange={(v) => set("width", v)} />
      <Slider label="Image height" ariaLabel={`${ctx.prefix} image height`} value={block.height} min={60} max={720} step={10} unit="px" onChange={(v) => set("height", v)} />
      <Slider label="Corner radius" ariaLabel={`${ctx.prefix} corner radius`} value={block.radius} min={0} max={48} step={1} unit="px" onChange={(v) => set("radius", v)} />
      <Slider label="Border width" ariaLabel={`${ctx.prefix} border width`} value={block.borderWidth} min={0} max={12} step={1} unit="px" onChange={(v) => set("borderWidth", v)} />
      <NullableColor label="Border color" aria={`${ctx.prefix} border color`} value={block.borderColor} inherited={ctx.eff.panelBorderColor} onChange={(v) => set("borderColor", v)} />
      <SelectField
        label="Image filter"
        ariaLabel={`${ctx.prefix} image filter`}
        value={block.filter}
        options={[
          { label: "None", value: "none" },
          { label: "Muted (part grayscale)", value: "muted" },
          { label: "Near-monochrome", value: "mono" },
          { label: "Sepia", value: "sepia" },
          { label: "Extra contrast", value: "contrast" },
        ]}
        onChange={(v) => set("filter", v as ImageBlock["filter"])}
      />
      <Note>Filters stay on — hover-to-color needs :hover, which inline styles can't express.</Note>
      {block.layout === "polaroid" && (
        <>
          <SelectField
            label="Polaroid variant"
            ariaLabel={`${ctx.prefix} polaroid variant`}
            value={block.polaroidVariant}
            options={[
              { label: "Classic (cream mat)", value: "classic" },
              { label: "Evidence board (aged, pushpin, typewriter caption)", value: "evidence" },
              { label: "Zine (black mat, duct tape, high contrast)", value: "zine" },
              { label: "Seance (grayscale, curled corner)", value: "seance" },
            ]}
            onChange={(v) => set("polaroidVariant", v as ImageBlock["polaroidVariant"])}
          />
          <Slider label="Rotation" ariaLabel={`${ctx.prefix} rotation`} value={block.rotation} min={-12} max={12} step={0.5} unit="°" onChange={(v) => set("rotation", v)} />
          <Toggle
            label="Alternate tilt direction per polaroid"
            ariaLabel={`${ctx.prefix} alternate tilt`}
            value={block.alternateTilt}
            onChange={(v) => set("alternateTilt", v)}
          />
          <Slider label="Bottom mat (chin) height" ariaLabel={`${ctx.prefix} chin height`} value={block.chin} min={14} max={96} step={2} unit="px" onChange={(v) => set("chin", v)} />
          <Toggle
            label="Tape strip across the top"
            ariaLabel={`${ctx.prefix} tape strip`}
            value={block.tape}
            onChange={(v) => set("tape", v)}
          />
          <NullableColor label="Tape color" aria={`${ctx.prefix} tape color`} value={block.tapeColor} inherited="#d8b98a" onChange={(v) => set("tapeColor", v)} />
          <Note>
            The caption sits in the chin. Tilt is static — hover-to-straighten
            needs :hover, which inline styles can't express. Variant filters
            (evidence sepia, zine contrast, seance grayscale) replace the
            image filter above.
          </Note>
        </>
      )}
      {block.layout === "strip" && (
        <TextField
          label="Swipe hint (optional)"
          ariaLabel={`${ctx.prefix} swipe hint`}
          value={block.swipeHint}
          placeholder="e.g. Swipe →"
          onChange={(v) => set("swipeHint", v)}
        />
      )}
      <NullableColor label="Caption color" aria={`${ctx.prefix} caption color`} value={block.captionColor} inherited={block.layout === "polaroid" ? polaroidCaptionInk(block.polaroidVariant) : ctx.eff.captionColor} onChange={(v) => set("captionColor", v)} />
      <NullableSize label="Caption size" aria={`${ctx.prefix} caption size`} value={block.captionSize} inherited={ctx.eff.captionSize} onChange={(v) => set("captionSize", v)} />
    </>
  );
}

function WaxSealFields({
  block,
  ctx,
  update,
}: {
  block: WaxSealBlock;
  ctx: EditorCtx;
  update: (next: WaxSealBlock) => void;
}) {
  const set = <K extends keyof WaxSealBlock>(key: K, value: WaxSealBlock[K]) =>
    update({ ...block, [key]: value });
  return (
    <>
      <Note>
        A stamped wax seal to close a letter section. It sits after the
        body by default — pair it with a paper panel, a slight tilt, and a
        right-aligned closing in the section's style overrides.
      </Note>
      <TextField
        label="Stamped letter or glyph"
        ariaLabel={`${ctx.prefix} stamped glyph`}
        value={block.glyph}
        placeholder="e.g. V or ❄"
        onChange={(v) => set("glyph", v.slice(0, 8))}
      />
      <SelectField
        label="Seal position"
        ariaLabel={`${ctx.prefix} seal position`}
        value={block.position}
        options={[
          { label: "Bottom right", value: "bottom-right" },
          { label: "Bottom center", value: "bottom-center" },
          { label: "Top center", value: "top-center" },
        ]}
        onChange={(v) => set("position", v as WaxSealBlock["position"])}
      />
      <Slider label="Seal size" ariaLabel={`${ctx.prefix} seal size`} value={block.size} min={36} max={120} step={2} unit="px" onChange={(v) => set("size", v)} />
      <NullableColor label="Wax color" aria={`${ctx.prefix} wax color`} value={block.color} inherited="#8e1f2f" onChange={(v) => set("color", v)} />
      <NullableColor label="Glyph color" aria={`${ctx.prefix} glyph color`} value={block.glyphColor} inherited="#e8c9c9" onChange={(v) => set("glyphColor", v)} />
      <TextField
        label="Accessible label (optional)"
        ariaLabel={`${ctx.prefix} accessible label`}
        value={block.label}
        placeholder="Leave empty if the seal is purely decorative"
        onChange={(v) => set("label", v)}
      />
      <Note>
        With no label, screen readers skip the seal as decoration. Add one
        — “Wax seal of the household” — when it carries meaning.
      </Note>
    </>
  );
}

const ACCENT_KEYS = ["accent1", "accent2", "accent3", "accent4"] as const;
const BLOCK_TYPES: BlockType[] = [
  "collapsible",
  "chipRow",
  "sectionHeader",
  "divider",
  "warning",
  "image",
  "waxSeal",
];

function blockSummary(block: Block): string {
  switch (block.type) {
    case "collapsible":
      return block.label.trim() || "Details";
    case "chipRow":
      return `${block.chips.length} chip${block.chips.length === 1 ? "" : "s"}`;
    case "sectionHeader":
      return block.title.trim() || "Header";
    case "divider":
      return block.variant;
    case "warning":
      return block.heading.trim() || "Card";
    case "image":
      return block.layout === "strip"
        ? `${block.images.length} images`
        : block.layout;
    case "waxSeal":
      return `“${block.glyph.trim() || "❄"}” · ${block.position.replace("-", " ")}`;
  }
}

export function BlockEditor({
  section,
  sectionIndex,
  config,
  onChange,
  openBlockId,
  onOpenBlockChange,
}: {
  section: Section;
  sectionIndex: number;
  config: Config;
  onChange: (blocks: Block[]) => void;
  /** Which block is open; lifted so it can be restored on return. */
  openBlockId: string | null;
  onOpenBlockChange: (id: string | null) => void;
}) {
  const blocks = section.blocks ?? [];
  const eff: Config = { ...config, ...(section.style ?? {}) };
  const accent = config.perSectionAccent
    ? config[ACCENT_KEYS[sectionIndex % ACCENT_KEYS.length]!]
    : null;

  function addBlock(type: BlockType) {
    const block = createBlock(type);
    // Land in export position: a before-body block joins the end of
    // the before group, an after-body block goes last.
    onChange(orderBlocks([...blocks, block]));
    onOpenBlockChange(block.id);
  }
  function replaceBlock(next: Block) {
    onChange(blocks.map((b) => (b.id === next.id ? next : b)));
  }
  // The list is in export order — before-body blocks, the body, then
  // after-body blocks — and ↑/↓ step through that sequence, crossing
  // the body (flipping placement) when they reach it.
  function moveBlock(index: number, direction: -1 | 1) {
    const next = moveBlockOrder(blocks, index, direction);
    if (next) onChange(next);
  }
  function canMove(index: number, direction: -1 | 1): boolean {
    return moveBlockOrder(blocks, index, direction) !== null;
  }

  return (
    <Group
      title="Blocks in this section"
      hint={blocks.length ? `${blocks.length} block${blocks.length === 1 ? "" : "s"}` : "collapsibles, chips, headers, dividers, cards, images, wax seals"}
    >
      <Note>
        Blocks sit before or after this section's body text and inherit its
        fonts and colors until a block field overrides them. Edit them here —
        no hand-written HTML. The list is in export order: numbered blocks
        load into the bot in this sequence, with the body text where the
        marker sits. ↑ and ↓ step a block through the sequence, across the
        body included.
      </Note>
      <div className="grid grid-cols-2 gap-2">
        {BLOCK_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-label={`Add ${BLOCK_LABELS[type].toLowerCase()} block to section ${sectionIndex + 1}`}
            className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-sm font-medium text-[var(--text)]"
            onClick={() => addBlock(type)}
          >
            + {BLOCK_LABELS[type]}
          </button>
        ))}
      </div>
      {blocks.length === 0 ? (
        <Note>No blocks in this section yet.</Note>
      ) : (
        <Accordion openId={openBlockId} onOpenChange={onOpenBlockChange}>
          {blocks.map((block, blockIndex) => {
            const prefix = `Section ${sectionIndex + 1} block ${blockIndex + 1}`;
            const ctx: EditorCtx = {
              prefix,
              eff,
              accentInherited: accent ?? eff.ruleColor,
              panelInherited: blockPanelBg(eff, sectionIndex),
            };
            const warnings = singleBlockWarnings(config, section, block, accent, sectionIndex);
            // The body marker sits where the body text loads in the
            // export sequence: after the last before-body block.
            const bodyMarkerBefore =
              block.placement === "after" &&
              (blockIndex === 0 || blocks[blockIndex - 1]!.placement === "before");
            return (
              <Fragment key={block.id}>
              {bodyMarkerBefore && (
                <p className="mb-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface2)] px-3 py-2 text-center text-[13px] font-semibold text-[var(--dim)]">
                  — Section {sectionIndex + 1} body text loads here —
                </p>
              )}
              <Group
                id={block.id}
                title={`Block ${blockIndex + 1} — ${BLOCK_LABELS[block.type]}`}
                hint={`${blockSummary(block)} · ${block.placement === "before" ? "before body" : "after body"}`}
              >
                {warnings.length > 0 && (
                  <ul className="flex flex-col gap-1 rounded-lg border border-[var(--brass)] p-3 text-sm text-[var(--text)]">
                    {warnings.map((warning) => (
                      <li key={warning}>⚠ {warning}</li>
                    ))}
                  </ul>
                )}
                <SelectField
                  label="Position in section"
                  ariaLabel={`${prefix} position in section`}
                  value={block.placement}
                  options={[
                    { label: "Before body text", value: "before" },
                    { label: "After body text", value: "after" },
                  ]}
                  onChange={(v) =>
                    onChange(
                      setBlockPlacement(blocks, block.id, v as Block["placement"]),
                    )
                  }
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-label={`Move ${prefix} up`}
                    className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40"
                    disabled={!canMove(blockIndex, -1)}
                    onClick={() => moveBlock(blockIndex, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${prefix} down`}
                    className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)] disabled:opacity-40"
                    disabled={!canMove(blockIndex, 1)}
                    onClick={() => moveBlock(blockIndex, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Duplicate ${prefix}`}
                    className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--text)]"
                    onClick={() => {
                      const clone = cloneBlock(block);
                      onChange([
                        ...blocks.slice(0, blockIndex + 1),
                        clone,
                        ...blocks.slice(blockIndex + 1),
                      ]);
                      onOpenBlockChange(clone.id);
                    }}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${prefix}`}
                    className="rounded-md border border-[var(--border)] px-2 py-1 text-sm text-[var(--danger)]"
                    onClick={() => onChange(blocks.filter((b) => b.id !== block.id))}
                  >
                    Delete
                  </button>
                </div>
                {block.type === "collapsible" && (
                  <CollapsibleFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "chipRow" && (
                  <ChipRowFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "sectionHeader" && (
                  <SectionHeaderFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "divider" && (
                  <DividerFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "warning" && (
                  <WarningFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "image" && (
                  <ImageFields block={block} ctx={ctx} update={replaceBlock} />
                )}
                {block.type === "waxSeal" && (
                  <WaxSealFields block={block} ctx={ctx} update={replaceBlock} />
                )}
              </Group>
              </Fragment>
            );
          })}
          {blocks.every((b) => b.placement === "before") && (
            <p className="mb-2 rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--surface2)] px-3 py-2 text-center text-[13px] font-semibold text-[var(--dim)]">
              — Section {sectionIndex + 1} body text loads here —
            </p>
          )}
        </Accordion>
      )}
    </Group>
  );
}
