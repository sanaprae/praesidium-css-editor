// Round-trip importers: bring chat-developed plaintext or existing inline
// HTML into the editor, so it can go back out as Janitor HTML, plaintext,
// or a portable design bundle.
import {
  DEFAULT_CONFIG,
  blockToPlaintext,
  loadSequence,
  sanitizeBlock,
  sanitizeConfig,
  type Block,
  type Config,
  type Section,
} from "./editor";

function looksLikeHeading(block: string): boolean {
  const line = block.trim();
  if (!line || line.includes("\n")) return false;
  if (/^#{1,6}\s+/.test(line)) return true;
  if (/^\*\*[^*]+\*\*$/.test(line)) return true;
  if (line.length > 64) return false;
  if (/[.!?,;:]$/.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length > 8) return false;
  // Title-ish: most words capitalized, or all caps.
  const caps = words.filter((w) => /^[A-Z]/.test(w)).length;
  return caps >= Math.ceil(words.length / 2);
}

function cleanHeading(block: string): string {
  return block
    .trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/^\*\*([^*]+)\*\*$/, "$1")
    .trim();
}

export function parsePlaintext(text: string): Section[] {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const sections: Section[] = [];
  let current: Section | null = null;
  for (const block of blocks) {
    // A heading line glued to its first paragraph by a single newline.
    const lines = block.split("\n");
    const firstLine = lines[0]?.trim() ?? "";
    if (lines.length > 1 && looksLikeHeading(firstLine)) {
      current = { heading: cleanHeading(firstLine), body: lines.slice(1).join("\n").trim() };
      sections.push(current);
      continue;
    }
    if (looksLikeHeading(block)) {
      current = { heading: cleanHeading(block), body: "" };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { heading: "", body: block };
      sections.push(current);
    } else {
      current.body = current.body ? `${current.body}\n\n${block}` : block;
    }
  }
  return sections.length ? sections : [{ heading: "", body: text.trim() }];
}

/**
 * Plaintext in load order: title, subtitle, and footer sit wherever
 * the Export order organizer put them among the sections. The banner
 * image itself has no plaintext form (its caption never exported
 * here either), so it is skipped.
 */
export function sectionsToPlaintext(config: Config, sections: Section[]): string {
  const parts: string[] = [];
  for (const item of loadSequence(config, sections.length)) {
    if (item.kind === "matter") {
      const text =
        item.matter === "title"
          ? config.titleText
          : item.matter === "subtitle"
            ? config.subtitleText
            : item.matter === "footer"
              ? config.footerText
              : "";
      if (text.trim()) parts.push(text.trim());
      continue;
    }
    const s = sections[item.index]!;
    if (s.heading.trim()) parts.push(s.heading.trim());
    for (const block of s.blocks ?? []) {
      if (block.placement !== "before") continue;
      const text = blockToPlaintext(block);
      if (text.trim()) parts.push(text);
    }
    if (s.body.trim()) parts.push(s.body.trim());
    for (const block of s.blocks ?? []) {
      if (block.placement !== "after") continue;
      const text = blockToPlaintext(block);
      if (text.trim()) parts.push(text);
    }
  }
  return parts.join("\n\n");
}

// --- inline HTML import (best effort: recover content + main variables) ---

function nodeToMarkdown(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === "br") return "\n";
  const inner = Array.from(el.childNodes).map(nodeToMarkdown).join("");
  if (tag === "strong" || tag === "b") return inner.trim() ? `**${inner.trim()}**` : inner;
  if (tag === "em" || tag === "i") return inner.trim() ? `*${inner.trim()}*` : inner;
  if (tag === "a") {
    const href = el.getAttribute("href") ?? "";
    return href ? `[${inner.trim()}](${href})` : inner;
  }
  return inner;
}

function styleValue(style: string, prop: string): string | null {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i").exec(style);
  return m ? m[1]!.trim() : null;
}

function firstHex(value: string | null): string | null {
  if (!value) return null;
  const m = /#([0-9a-f]{6})\b/i.exec(value);
  return m ? `#${m[1]!.toLowerCase()}` : null;
}

function pxNumber(value: string | null): number | null {
  if (!value) return null;
  const m = /([\d.]+)px/.exec(value);
  return m ? Number(m[1]) : null;
}

export interface HtmlImport {
  config: Partial<Config>;
  sections: Section[];
  recovered: string[];
}

export function parseInlineHtml(html: string): HtmlImport {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const root =
    (doc.body.querySelector("div[style]") as HTMLElement | null) ?? doc.body;
  const recovered: string[] = [];
  const config: Partial<Config> = { ...DEFAULT_CONFIG };

  const rootStyle = root.getAttribute("style") ?? "";
  const bg = styleValue(rootStyle, "background") ?? styleValue(rootStyle, "background-color");
  const bgHexes = bg ? [...bg.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => `#${m[1]!.toLowerCase()}`) : [];
  if (bgHexes[0]) {
    config.bgColor1 = bgHexes[0];
    config.bgColor2 = bgHexes[1] ?? bgHexes[0];
    config.bgColor3 = bgHexes[2] ?? bgHexes[bgHexes.length - 1]!;
    config.bgType = bgHexes.length > 1 ? "linear" : "solid";
    config.texture = "none";
    recovered.push("background colors");
  }
  const bodyColor = firstHex(styleValue(rootStyle, "color"));
  if (bodyColor) {
    config.bodyColor = bodyColor;
    recovered.push("body text color");
  }
  const font = styleValue(rootStyle, "font-family");
  if (font) {
    config.bodyFont = font;
    // Subtitle/caption/footer used to inherit the body font; keep them
    // following it on import until deliberately styled apart.
    config.subtitleFont = font;
    config.captionFont = font;
    config.footerFont = font;
    recovered.push("body font");
  }
  const fontSize = pxNumber(styleValue(rootStyle, "font-size"));
  if (fontSize) config.bodySize = fontSize;
  const lineHeight = styleValue(rootStyle, "line-height");
  if (lineHeight && /^[\d.]+$/.test(lineHeight)) config.lineHeight = Number(lineHeight);
  const maxWidth = pxNumber(styleValue(rootStyle, "max-width"));
  if (maxWidth) {
    config.maxWidth = maxWidth;
    config.fullWidth = false;
  }
  const padding = styleValue(rootStyle, "padding");
  if (padding) {
    const nums = [...padding.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]));
    if (nums.length === 1) {
      config.paddingY = nums[0]!;
      config.paddingX = nums[0]!;
    } else if (nums.length >= 2) {
      config.paddingY = nums[0]!;
      config.paddingX = nums[1]!;
    }
    if (nums.length) recovered.push("padding");
  }
  if (/clip-path\s*:/i.test(rootStyle)) {
    config.shape = "torn";
    recovered.push("irregular edge shape");
  } else if (/border-radius\s*:/i.test(rootStyle)) {
    config.shape = "rounded";
    config.radius = pxNumber(styleValue(rootStyle, "border-radius")) ?? config.radius;
  }
  const border = styleValue(rootStyle, "border");
  if (border) {
    config.borderWidth = pxNumber(border) ?? 1;
    const hex = firstHex(border);
    if (hex) config.borderColor = hex;
    recovered.push("border");
  }

  // The banner is the first image that isn't part of an editor block.
  const img = Array.from(root.querySelectorAll("img")).find(
    (candidate) => !candidate.closest("[data-jce-block]"),
  );
  if (img?.getAttribute("src")) {
    config.bannerUrl = img.getAttribute("src")!;
    recovered.push("banner image");
  }

  // Editor blocks carry their field values in a data attribute (see
  // blockDataAttr in editor.ts), so HTML exported from this editor
  // restores its blocks exactly. HTML that passed through Janitor may
  // have lost the attribute; those blocks import as ordinary text below.
  const blockByElement = new Map<Element, Block>();
  root.querySelectorAll("[data-jce-block]").forEach((el, index) => {
    try {
      const parsed: unknown = JSON.parse(el.getAttribute("data-jce-block") ?? "");
      const block = sanitizeBlock(parsed, index);
      if (block) blockByElement.set(el, block);
    } catch {
      // unreadable block data: fall through to text import
    }
  });
  let recoveredBlocks = 0;
  // Section panels carry their settings in a data attribute (see
  // generateHtml), so a paper letter panel restores its texture, tilt,
  // and closing on re-import. The panel element wraps the section's
  // heading/body/blocks; remember it and apply its style to the section
  // that content lands in.
  let pendingPanel: { el: Element; style: Record<string, unknown> } | null = null;
  let recoveredPanels = 0;
  const applyPendingPanel = (section: Section, el: Element) => {
    if (!pendingPanel) return;
    if (el.closest("[data-jce-panel]") !== pendingPanel.el) return;
    section.style = {
      ...(section.style ?? {}),
      ...(pendingPanel.style as Section["style"]),
    };
    pendingPanel = null;
    recoveredPanels += 1;
  };

  // Walk block-level elements in document order.
  const sections: Section[] = [];
  let current: Section | null = null;
  let headingStyleSeen = false;
  // A plain <p> preview hook sitting before the styled root div (the
  // shape a Janitor description takes: hook first, then the bio frame)
  // is outside the root, so collect it first or it would be dropped.
  if (root !== doc.body) {
    const hooks = Array.from(doc.body.querySelectorAll("p")).filter(
      (el) =>
        !root.contains(el) &&
        (el.compareDocumentPosition(root) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0,
    );
    const hookText = hooks
      .map((el) => nodeToMarkdown(el).replace(/[ \t]+/g, " ").trim())
      .filter(Boolean)
      .join("\n\n");
    if (hookText) {
      current = { heading: "", body: hookText };
      sections.push(current);
      recovered.push("leading preview hook");
    }
  }
  const blocks = root.querySelectorAll("p, summary, details, h1, h2, h3, h4, div");
  const seen = new Set<Element>();
  blocks.forEach((el) => {
    if (seen.has(el)) return;
    if (el.hasAttribute("data-jce-panel")) {
      try {
        const parsed: unknown = JSON.parse(el.getAttribute("data-jce-panel") ?? "");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          pendingPanel = { el, style: parsed as Record<string, unknown> };
        }
      } catch {
        // unreadable panel data: import the content without its panel
      }
    }
    const blockRoot = el.closest("[data-jce-block]");
    if (blockRoot && blockByElement.has(blockRoot)) {
      if (!current) {
        current = { heading: "", body: "" };
        sections.push(current);
      }
      applyPendingPanel(current, el);
      current.blocks = [...(current.blocks ?? []), blockByElement.get(blockRoot)!];
      recoveredBlocks += 1;
      seen.add(blockRoot);
      blockRoot.querySelectorAll("*").forEach((child) => seen.add(child));
      return;
    }
    const tag = el.tagName.toLowerCase();
    if (tag === "details") {
      // Text sitting directly inside <details> (no inner <p>/<div>) is
      // invisible to the block walk below. The summary still becomes
      // the heading; inner block elements are walked on their own.
      const summary = el.querySelector(":scope > summary");
      const directText = Array.from(el.childNodes)
        .filter(
          (node) =>
            node !== summary &&
            !(
              node.nodeType === Node.ELEMENT_NODE &&
              /^(p|div|details|summary|h[1-4]|ul|ol|table|blockquote)$/.test(
                (node as HTMLElement).tagName.toLowerCase(),
              )
            ),
        )
        .map((node) => nodeToMarkdown(node))
        .join("")
        .replace(/[ \t]+/g, " ")
        .trim();
      if (directText) {
        const headingText = summary
          ? nodeToMarkdown(summary).replace(/[ \t]+/g, " ").trim()
          : "";
        current = { heading: headingText, body: directText };
        sections.push(current);
        applyPendingPanel(current, el);
        if (summary) seen.add(summary);
      }
      return;
    }
    const hasBlockChild = el.querySelector("p, div, details, summary") !== null;
    if (tag === "div" && hasBlockChild) return; // container, children handled
    const text = nodeToMarkdown(el).replace(/[ \t]+/g, " ").trim();
    if (!text) return;
    // Skip ornament-only and divider lines.
    if (/^[❦❧✦✧†·—❄☙⁂◆◇✿\s]+$/.test(text)) return;
    const style = el.getAttribute("style") ?? "";
    const size = pxNumber(styleValue(style, "font-size"));
    const isHeadingTag = /^h[1-4]$/.test(tag) || tag === "summary";
    const isHeading =
      isHeadingTag ||
      (tag === "div" && text.length <= 72 && !/[.!?]$/.test(text) &&
        ((size !== null && fontSize !== null && size > fontSize + 1) ||
          /text-align\s*:\s*center/i.test(style) && text.split(/\s+/).length <= 8));
    seen.add(el);
    el.querySelectorAll("*").forEach((child) => seen.add(child));
    if (isHeading) {
      const headingText = text.replace(/^[❦❧✦✧†·—❄☙⁂◆◇✿]\s*/, "").replace(/\s*[❦❧✦✧†·—❄☙⁂◆◇✿]$/, "").trim();
      current = { heading: headingText, body: "" };
      sections.push(current);
      applyPendingPanel(current, el);
      if (!headingStyleSeen) {
        headingStyleSeen = true;
        const hc = firstHex(styleValue(style, "color"));
        if (hc) config.headingColor = hc;
        if (size) config.headingSize = size;
        const hf = styleValue(style, "font-family");
        if (hf) config.headingFont = hf;
        if (/text-align\s*:\s*center/i.test(style)) config.headingAlign = "center";
        else if (/text-align\s*:\s*right/i.test(style)) config.headingAlign = "right";
        else if (/text-align\s*:\s*left/i.test(style)) config.headingAlign = "left";
        recovered.push("heading style");
      }
    } else {
      if (!current) {
        current = { heading: "", body: "" };
        sections.push(current);
      }
      applyPendingPanel(current, el);
      current.body = current.body ? `${current.body}\n\n${text}` : text;
    }
  });

  if (recoveredPanels > 0) {
    recovered.push(
      `${recoveredPanels} section panel${recoveredPanels === 1 ? "" : "s"} (paper, tilt, closing)`,
    );
  }
  if (recoveredBlocks > 0) {
    recovered.push(`${recoveredBlocks} editor block${recoveredBlocks === 1 ? "" : "s"}`);
  }
  const cleaned = sections.filter(
    (s) => s.heading.trim() || s.body.trim() || (s.blocks?.length ?? 0) > 0,
  );
  return {
    config: sanitizeConfig(config),
    sections: cleaned.length ? cleaned : [{ heading: "", body: nodeToMarkdown(root).trim() }],
    recovered,
  };
}
