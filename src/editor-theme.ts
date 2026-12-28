// Editor chrome themes derived from the preset palettes.
//
// A theme recolors only the editor's own UI — the CSS custom properties
// in theme.css that every control already reads. The design, the live
// preview, and every export are inline-styled from the design config and
// never see these values.
//
// Derivation keeps each preset's identity (frame background, panel tint,
// body-text tint, rule/accent color) but does not copy preset text colors
// blindly: some presets pair a light frame with dark panel text or the
// reverse, which cannot serve as chrome text on every surface. Every
// text-bearing token is stepped in HSL lightness until it clears a
// contrast floor against every surface it can sit on — body text 7:1,
// dim text, on-accent, and danger 4.6:1, focus outline 3:1.

import {
  DEFAULT_CONFIG,
  blockPanelBg,
  contrastRatio,
  type Preset,
} from "./editor";

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: Rgb): string {
  return (
    "#" +
    rgb
      .map((v) =>
        Math.round(Math.max(0, Math.min(255, v)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Blend `a` toward `b` by weight w (0 = a, 1 = b). */
function mix(a: string, b: string, w: number): string {
  const A = parseHex(a);
  const B = parseHex(b);
  return toHex([
    A[0] + (B[0] - A[0]) * w,
    A[1] + (B[1] - A[1]) * w,
    A[2] + (B[2] - A[2]) * w,
  ]);
}

function hsl(hex: string): [number, number, number] {
  const [r = 0, g = 0, b = 0] = parseHex(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return [h, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: Rgb = [0, 0, 0];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return toHex([ (rgb[0] + m) * 255, (rgb[1] + m) * 255, (rgb[2] + m) * 255 ]);
}

function luminance(hex: string): number {
  const chan = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (chan[0] ?? 0) + 0.7152 * (chan[1] ?? 0) + 0.0722 * (chan[2] ?? 0);
}

function ratio(a: string, b: string): number {
  return contrastRatio(a, b) ?? 1;
}

/**
 * Step `color` in HSL lightness toward `dir` (+1 lighten, -1 darken),
 * keeping hue and (capped) saturation, until it clears `min` contrast
 * against every background in `bgs`.
 */
function ensureContrast(
  color: string,
  bgs: string[],
  min: number,
  dir: 1 | -1,
  satCap = 1,
): string {
  const [h, rawS, startL] = hsl(color);
  const s = Math.min(rawS, satCap);
  let l = startL;
  for (let i = 0; i <= 100; i++) {
    const candidate = fromHsl(h, s, l);
    if (bgs.every((bg) => ratio(candidate, bg) >= min)) return candidate;
    l += dir * 0.01;
    if (l < 0 || l > 1) break;
  }
  return fromHsl(h, s, dir > 0 ? 1 : 0);
}

function bestOn(candidates: string[], bg: string): string {
  return candidates.reduce(
    (best, next) => (ratio(next, bg) > ratio(best, bg) ? next : best),
    candidates[0] ?? "#ffffff",
  );
}

function hueGap(a: string, b: string): number {
  const d = Math.abs(hsl(a)[0] - hsl(b)[0]) % 360;
  return Math.min(d, 360 - d);
}

export interface EditorTheme {
  /** Preset name, or "default" for the built-in editor theme. */
  id: string;
  name: string;
  dark: boolean;
  /** CSS custom properties for the editor chrome. Empty for default. */
  vars: Record<string, string>;
  /** Four identity dots, same recipe as the preset picker. */
  dots: string[];
}

/** The built-in chrome theme: theme.css tokens, following system light/dark. */
export const DEFAULT_EDITOR_THEME: EditorTheme = {
  id: "default",
  name: "Default",
  dark: false,
  vars: {},
  dots: ["#d9e2d6", "#f7f9f4", "#24513c", "#14211a"],
};

/** Derive one preset's editor chrome theme from its palette. */
export function editorThemeForPreset(preset: Preset): EditorTheme {
  const c = preset.config;
  const panel = blockPanelBg({ ...DEFAULT_CONFIG, ...c });
  const dark = luminance(c.bgColor1) < 0.2;
  // Direction text steps to gain contrast on these surfaces.
  const dir: 1 | -1 = dark ? 1 : -1;

  let bg: string;
  let surface: string;
  let surface2: string;
  let inputBg: string;
  let headerBg: string;
  let headerHover: string;
  if (dark) {
    bg = mix(c.bgColor1, "#000000", 0.12);
    const panelLight = luminance(panel) > 0.35;
    // A cream-panel preset (Dark Green Case File) tints the chrome
    // surfaces sage rather than flipping them light: one text color has
    // to read on both the frame background and the panels.
    surface = mix(c.bgColor1, panel, panelLight ? 0.2 : 0.55);
    if (hsl(surface)[2] < hsl(bg)[2] + 0.035) {
      const [h, s] = hsl(surface);
      surface = fromHsl(h, s, hsl(bg)[2] + 0.05);
    }
    surface2 = mix(surface, panelLight ? panel : "#ffffff", 0.1);
    inputBg = mix(surface, bg, 0.5);
    headerBg = mix(surface, bg, 0.35);
    headerHover = surface2;
  } else {
    bg = mix(c.bgColor1, c.bgColor2, 0.45);
    surface =
      luminance(panel) > luminance(bg) ? panel : mix(bg, "#ffffff", 0.55);
    surface2 = mix(surface, bg, 0.5);
    inputBg = mix(surface, "#ffffff", 0.5);
    headerBg = surface2;
    headerHover = mix(surface, bg, 0.22);
  }

  const textBgs = [surface, bg, surface2, inputBg, headerBg, headerHover];
  // Body color carries the preset's text tint, unless it was chosen for a
  // panel of the opposite polarity (dark text on a cream panel inside a
  // dark frame) — then take whichever preset text color reads best here.
  const bodyFits = dark
    ? luminance(c.bodyColor) > luminance(surface)
    : luminance(c.bodyColor) < luminance(surface);
  const textSeed = bodyFits
    ? c.bodyColor
    : bestOn([c.headingColor, c.titleColor, c.subtitleColor, c.strongColor], surface);
  const text = ensureContrast(textSeed, textBgs, 7, dir, 0.5);

  // Dim text: the preset's subtitle color when it already reads and sits
  // in the same hue family; otherwise a step from text toward surface.
  const subtitleFits =
    ratio(c.subtitleColor, surface) >= 4.6 &&
    (hsl(c.subtitleColor)[1] < 0.12 ||
      hueGap(c.subtitleColor, text) < 45 ||
      hueGap(c.subtitleColor, surface) < 45);
  const dimSeed = subtitleFits ? c.subtitleColor : mix(text, surface, 0.36);
  const dim = ensureContrast(
    dimSeed,
    [surface, bg, surface2, inputBg, headerBg],
    4.6,
    dir,
    0.55,
  );

  // Accent: the rule color is the preset's identity stroke; fall through
  // to border/accent/link when the rule is a neutral gray.
  const accentSeed =
    [c.ruleColor, c.borderColor, c.accent1, c.linkColor].find(
      (candidate) => hsl(candidate)[1] >= 0.06,
    ) ?? c.ruleColor;
  let accent = accentSeed;
  const pickOnAccent = () =>
    bestOn(["#ffffff", mix(accent, "#000000", 0.85), bg, surface, text], accent);
  let onAccent = pickOnAccent();
  if (ratio(onAccent, accent) < 4.6) {
    accent = ensureContrast(
      accent,
      [onAccent],
      4.6,
      luminance(onAccent) > luminance(accent) ? -1 : 1,
    );
    onAccent = pickOnAccent();
  }
  // The accent also draws borders and control tints on bg/surface.
  if (Math.min(ratio(accent, bg), ratio(accent, surface)) < 2.2) {
    accent = ensureContrast(accent, [bg, surface], 2.2, dir);
    if (ratio(onAccent, accent) < 4.6) onAccent = pickOnAccent();
  }

  let headerOpenBg = mix(surface, accent, dark ? 0.3 : 0.2);
  // A light accent tinted into a dark surface can fight the text; pull
  // the tint back toward the surface polarity until text reads on it.
  for (let i = 0; i < 60 && ratio(text, headerOpenBg) < 7; i++) {
    const [h, s, l] = hsl(headerOpenBg);
    headerOpenBg = fromHsl(h, s, l - dir * 0.01);
  }
  const textFinal = ensureContrast(text, [...textBgs, headerOpenBg], 7, dir, 0.5);
  const dimFinal = ensureContrast(
    dim,
    [surface, bg, surface2, inputBg, headerBg, headerOpenBg],
    4.6,
    dir,
    0.55,
  );

  const border = ensureContrast(
    mix(surface, c.panelBorderColor, 0.55),
    [surface, bg],
    1.55,
    dir,
  );
  const borderStrong = ensureContrast(
    c.borderColor,
    [surface, bg, inputBg],
    2.6,
    dir,
  );
  const brassSeed =
    [c.accent2, c.linkColor].find((candidate) => hueGap(candidate, accent) > 25) ??
    mix(accent, textFinal, 0.35);
  const brass = ensureContrast(brassSeed, [surface, bg], 2.4, dir);

  let danger = ensureContrast(
    "#b3372c",
    [surface, bg, surface2, inputBg],
    4.6,
    dir,
  );
  const pickOnDanger = () =>
    bestOn(["#ffffff", mix(danger, "#000000", 0.85)], danger);
  let onDanger = pickOnDanger();
  if (ratio(onDanger, danger) < 4.6) {
    danger = ensureContrast(
      danger,
      [onDanger],
      4.6,
      luminance(onDanger) > luminance(danger) ? -1 : 1,
    );
    onDanger = pickOnDanger();
  }

  const focus = ensureContrast(accent, [bg, surface], 3, dir);

  return {
    id: preset.name,
    name: preset.name,
    dark,
    dots: [c.bgColor1, panel, c.ruleColor, c.bodyColor],
    vars: {
      "--bg": bg,
      "--surface": surface,
      "--surface2": surface2,
      "--text": textFinal,
      "--dim": dimFinal,
      "--border": border,
      "--border-strong": borderStrong,
      "--accent": accent,
      "--on-accent": onAccent,
      "--brass": brass,
      "--danger": danger,
      "--on-danger": onDanger,
      "--header-bg": headerBg,
      "--header-hover": headerHover,
      "--header-open-bg": headerOpenBg,
      "--input-bg": inputBg,
      "--focus": focus,
      "color-scheme": dark ? "dark" : "light",
    },
  };
}
