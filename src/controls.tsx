import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";

/**
 * Accordion coordination for editor control groups.
 *
 * Groups inside one <Accordion> share a single open slot: opening a group
 * closes whichever sibling was open, and clicking the open group closes it.
 * Nesting an <Accordion> inside a group creates an independent level, so
 * opening a sub-group never collapses the section that contains it.
 * Everything starts collapsed.
 */
interface AccordionState {
  openId: string | null;
  setOpenId: (id: string | null) => void;
}

const AccordionContext = createContext<AccordionState | null>(null);

export function Accordion({
  children,
  openId,
  onOpenChange,
}: {
  children: ReactNode;
  /** Controlled open group id; omit for internal state. */
  openId?: string | null;
  onOpenChange?: (id: string | null) => void;
}) {
  const [internalOpenId, setInternalOpenId] = useState<string | null>(null);
  const controlled = openId !== undefined;
  const value: AccordionState = {
    openId: controlled ? openId : internalOpenId,
    setOpenId: (id) => {
      if (!controlled) setInternalOpenId(id);
      onOpenChange?.(id);
    },
  };
  return <AccordionContext.Provider value={value}>{children}</AccordionContext.Provider>;
}

export function Group({
  title,
  hint,
  id,
  children,
}: {
  title: string;
  hint?: string;
  /** Stable identity within the surrounding Accordion; defaults to title. */
  id?: string;
  children: ReactNode;
}) {
  const accordion = useContext(AccordionContext);
  const [localOpen, setLocalOpen] = useState(false);
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const groupId = id ?? title;
  const open = accordion ? accordion.openId === groupId : localOpen;
  const panelId = `group-panel-${reactId}`;

  function toggle() {
    if (accordion) accordion.setOpenId(open ? null : groupId);
    else setLocalOpen(!open);
  }

  return (
    <section
      className={`mb-2 overflow-hidden rounded-lg border-2 bg-[var(--surface)] ${
        open ? "border-[var(--accent)]" : "border-[var(--border-strong)]"
      }`}
    >
      <h3 className="m-0">
        <button
          type="button"
          aria-label={hint ? `${title}, ${hint}` : title}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          className={`flex w-full items-center gap-3 px-3 py-3 text-left transition-colors ${
            open
              ? "bg-[var(--header-open-bg)] text-[var(--text)]"
              : "bg-[var(--header-bg)] text-[var(--text)] hover:bg-[var(--header-hover)]"
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
              open
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            <svg
              viewBox="0 0 16 16"
              className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 6l5 5 5-5" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-bold leading-snug [font-family:Georgia,serif]">
              {title}
            </span>
            {hint ? (
              <span className="block text-[13px] font-medium leading-snug text-[var(--dim)]">
                {hint}
              </span>
            ) : null}
          </span>
          <span
            aria-hidden="true"
            className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${
              open
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)]"
            }`}
          >
            {open ? "Hide" : "Show"}
          </span>
        </button>
      </h3>
      {open ? (
        <div
          id={panelId}
          className="flex flex-col gap-3 border-t-2 border-[var(--accent)] bg-[var(--surface)] px-3 py-3"
        >
          {children}
        </div>
      ) : null}
    </section>
  );
}

const inputClass =
  "rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm text-[var(--text)]";

export function Slider({
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        <input
          aria-label={`${ariaLabel ?? label} value`}
          type="number"
          className="w-[68px] rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1 text-right text-sm font-semibold text-[var(--text)]"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
          }}
        />
        {unit ? <span className="w-6 text-xs font-semibold text-[var(--dim)]">{unit}</span> : null}
      </span>
      <input
        aria-label={ariaLabel ?? label}
        type="range"
        className="col-span-2 w-full"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function ColorField({
  label,
  ariaLabel,
  value,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <input
          aria-label={`${ariaLabel ?? label} hex`}
          type="text"
          className="w-[86px] rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1 font-mono text-xs font-semibold text-[var(--text)]"
          value={value}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          aria-label={ariaLabel ?? label}
          type="color"
          className="h-9 w-11 shrink-0 rounded-md"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </label>
  );
}

export interface SelectOption {
  label: string;
  value: string;
  /** Options sharing a group render under one <optgroup> heading. */
  group?: string;
}

export function SelectField({
  label,
  ariaLabel,
  value,
  options,
  onChange,
  previewFont = false,
}: {
  label: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
  /** Render each option (and the closed select) in its own font stack. */
  previewFont?: boolean;
}) {
  // Group consecutive runs are merged, so callers may list options in any
  // order as long as each group's first appearance sets its position.
  const groups: { name: string | null; options: SelectOption[] }[] = [];
  for (const option of options) {
    const name = option.group ?? null;
    const existing = groups.find((g) => g.name === name);
    if (existing) existing.options.push(option);
    else groups.push({ name, options: [option] });
  }
  const renderOption = (o: SelectOption) => (
    <option
      key={o.value}
      value={o.value}
      style={previewFont ? { fontFamily: o.value } : undefined}
    >
      {o.label}
    </option>
  );
  return (
    <label className="flex items-center justify-between gap-3 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <select
        aria-label={ariaLabel ?? label}
        className={`${inputClass} max-w-[58%] font-medium`}
        style={previewFont ? { fontFamily: value } : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {groups.map((group) =>
          group.name === null ? (
            group.options.map(renderOption)
          ) : (
            <optgroup key={group.name} label={group.name}>
              {group.options.map(renderOption)}
            </optgroup>
          ),
        )}
      </select>
    </label>
  );
}

export function Toggle({
  label,
  ariaLabel,
  value,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center justify-between gap-3 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <input
        aria-label={ariaLabel ?? label}
        type="checkbox"
        className="h-5 w-5 shrink-0"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

export function TextField({
  label,
  ariaLabel,
  id,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  /** Anchor id so another control can scroll to and focus this field. */
  id?: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text)]">
      <span>{label}</span>
      <input
        id={id}
        aria-label={ariaLabel ?? label}
        type="text"
        className={inputClass}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-[13px] leading-relaxed text-[var(--dim)]">{children}</p>;
}

/**
 * Font picker used for every text element: grouped preset stacks plus a
 * custom family name box, so any face the viewing page has (script faces
 * included) can be named exactly. The name is sanitized before it reaches
 * the exported HTML. Groups are shown most-reliable first — Janitor's own
 * built-in faces ahead of device fonts and faces that may fall back — and
 * each option previews in its own stack where the browser allows it.
 */
const FONT_GROUP_ORDER = [
  "Custom",
  "Janitor built-in",
  "Serif — device fonts",
  "Sans — device fonts",
  "Mono — device fonts",
  "Script & display — device fonts",
  "System",
  "Other web fonts — may fall back",
];

export function FontField({
  label,
  ariaLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  ariaLabel?: string;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
}) {
  const name = ariaLabel ?? label;
  const isPreset = options.some((o) => o.value === value);
  const firstFamily = value.split(",")[0]?.replace(/['"]/g, "") ?? "";
  const allOptions = isPreset
    ? options
    : [
        { label: `Custom: ${firstFamily.trim() || value}`, value, group: "Custom" },
        ...options,
      ];
  const ordered = [...allOptions].sort((a, b) => {
    const rank = (o: SelectOption) => {
      const index = FONT_GROUP_ORDER.indexOf(o.group ?? "");
      return index === -1 ? FONT_GROUP_ORDER.length : index;
    };
    return rank(a) - rank(b);
  });
  return (
    <div className="flex flex-col gap-1">
      <SelectField
        label={label}
        ariaLabel={name}
        value={value}
        options={ordered}
        previewFont
        onChange={onChange}
      />
      <input
        aria-label={`${name} custom name`}
        type="text"
        className={inputClass}
        value={isPreset ? "" : firstFamily}
        placeholder="Or type a font name, e.g. Berkshire Swash"
        spellCheck={false}
        onChange={(e) => {
          const typed = e.target.value.replace(/['"<>;]/g, "");
          // Clearing the custom name resets to the first listed font
          // instead of refusing to delete the last character.
          if (typed.trim()) onChange(`'${typed}',serif`);
          else onChange(options[0]?.value ?? "Georgia,'Times New Roman',serif");
        }}
      />
    </div>
  );
}

/**
 * Body textarea for fields that parse markdown-lite (**bold**, *italic*,
 * [label](https://…)). B/I buttons above wrap the selection in markers —
 * or insert the markers with the cursor between them when nothing is
 * selected — and toggling an already-wrapped selection unwraps it.
 * Ctrl/Cmd+B and Ctrl/Cmd+I do the same from the keyboard. The stored
 * text stays plain markdown; nothing here changes the parser or format.
 */
type Marker = "**" | "*";

/** True when `text` is wrapped in exactly this marker (not the other one). */
function isWrapped(text: string, marker: Marker): boolean {
  if (text.length <= marker.length * 2) return false;
  if (!text.startsWith(marker) || !text.endsWith(marker)) return false;
  // *…* must not match **…** (bold), and **…** must not match ***…***.
  const inner = text.slice(marker.length, -marker.length);
  return !inner.startsWith("*") && !inner.endsWith("*");
}

interface ToggleResult {
  value: string;
  selStart: number;
  selEnd: number;
}

function toggleMarker(value: string, start: number, end: number, marker: Marker): ToggleResult {
  const len = marker.length;
  const selected = value.slice(start, end);
  // Markers sit just outside the selection (or around a bare cursor):
  // remove them, keeping the inner text selected.
  const before = value.slice(Math.max(0, start - len), start);
  const after = value.slice(end, end + len);
  const charBefore = value[start - len - 1];
  const charAfter = value[end + len];
  if (
    start >= len &&
    before === marker &&
    after === marker &&
    charBefore !== "*" &&
    charAfter !== "*"
  ) {
    return {
      value: value.slice(0, start - len) + selected + value.slice(end + len),
      selStart: start - len,
      selEnd: end - len,
    };
  }
  if (start === end) {
    // Nothing selected: drop in the marker pair, cursor between them.
    return {
      value: value.slice(0, start) + marker + marker + value.slice(end),
      selStart: start + len,
      selEnd: start + len,
    };
  }
  // Wrap (or unwrap) each paragraph chunk separately: the renderer splits
  // paragraphs before parsing inline markers, so one pair spanning a
  // blank line would never match.
  const chunks = selected.split(/(\n[ \t]*\n)/);
  const next = chunks
    .map((chunk) => {
      if (!chunk.trim() || /^\n[ \t]*\n$/.test(chunk)) return chunk;
      return isWrapped(chunk, marker)
        ? chunk.slice(len, -len)
        : marker + chunk + marker;
    })
    .join("");
  return {
    value: value.slice(0, start) + next + value.slice(end),
    selStart: start,
    selEnd: start + next.length,
  };
}

export function MarkdownTextArea({
  label,
  ariaLabel,
  value,
  placeholder,
  textareaClassName = "min-h-24",
  onChange,
}: {
  label?: string;
  ariaLabel: string;
  value: string;
  placeholder?: string;
  textareaClassName?: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  function apply(marker: Marker) {
    const el = ref.current;
    if (!el) return;
    const result = toggleMarker(
      value,
      el.selectionStart ?? value.length,
      el.selectionEnd ?? value.length,
      marker,
    );
    onChange(result.value);
    // Restore focus and selection once React has the new value in place.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(result.selStart, result.selEnd);
    });
  }

  const buttonClass =
    "flex min-w-9 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[15px] leading-none text-[var(--text)] hover:bg-[var(--header-hover)]";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        {label ? (
          <span className="flex-1 text-sm font-medium text-[var(--text)]">{label}</span>
        ) : (
          <span className="flex-1" />
        )}
        <button
          type="button"
          aria-label={`Bold — ${ariaLabel}`}
          title="Bold (Ctrl+B)"
          className={`${buttonClass} font-bold`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => apply("**")}
        >
          B
        </button>
        <button
          type="button"
          aria-label={`Italic — ${ariaLabel}`}
          title="Italic (Ctrl+I)"
          className={`${buttonClass} italic [font-family:Georgia,serif]`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => apply("*")}
        >
          I
        </button>
      </div>
      <textarea
        ref={ref}
        aria-label={ariaLabel}
        className={`${textareaClassName} rounded-md border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-1.5 text-sm leading-relaxed text-[var(--text)]`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
          const key = e.key.toLowerCase();
          if (key === "b" || key === "i") {
            e.preventDefault();
            apply(key === "b" ? "**" : "*");
          }
        }}
      />
      <span className="text-[13px] leading-relaxed text-[var(--dim)]">
        <strong>**bold**</strong> · <em>*italic*</em> · [label](https://…) — HTML
        tags show as text.
      </span>
    </div>
  );
}
