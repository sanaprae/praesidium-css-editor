# Praesidium CSS Editor

Design a styled character-card bio with a live preview, style presets,
structured content blocks, and export that survives where plain HTML
doesn't: compact inline-style HTML, plus a Tavern V2 character-card PNG
with the styled bio embedded.

It grew out of styling a bio for Vintermyr — the **Vintermyr Winter**
preset is where it all started.

Companion tool: the
[Praesidium Profile Editor](https://sanaprae.github.io/praesidium-janitor-profile-editor/)
styles your JanitorAI / Chub profile page. The editor header links
there too ("Profile editor ↗").

## Using the hosted editor

Just open the hosted page — no account, no install. Everything runs in
your browser:

- **Saved designs, section presets, your in-progress draft, interface
  state, and your default editor theme live in this browser's
  localStorage.** There is no server copy.
- Clearing browser data erases them. Back up first: **Saved →
  Download backup (JSON)** carries every saved design, section
  preset, and shared theme in one file, and restoring it adds copies
  alongside what's already there. For a single design, the
  **In / Out** tab's design
  bundle restores the exact look (content, style variables, card
  fields, and avatar when it fits).
- Anyone using this same browser profile can see saved designs —
  there is no account or password. On a shared computer, treat the
  library as visible to whoever sits down at that browser.
- Browser storage is finite and shared with other apps on the same
  site — including the companion profile editor. **Saved** shows a
  meter of how much of the ~5 MB quota this site is using, so you
  can see quota pressure before a save fails. A saved design —
  avatar image included — is capped at about
  150 KB so a few avatar designs can't exhaust the shared quota, and
  an avatar too large for that stays in the editor for the session
  (a design bundle or library backup can still carry it). If storage
  fills up, the editor says so instead of failing silently: download
  a library backup for what you want to keep, delete saved designs
  or section presets you no longer need, then save again.
- Blocks include collapsibles (with redacted/ledger variants and
  Content notes / Cast / World rules starter sets), chip rows, section
  headers, dividers, warning cards, callouts (margin note / pull-quote
  / ledger entry), metadata strips, image slots (banner, polaroid,
  portrait, gallery strip, duo, triptych — with badge pills and
  bottom-edge fade), and wax seals. Typography adds embossed,
  underline-fade, and double-shadow text effects, a small-caps
  first-paragraph lead-in, blockquote (`>` lines) and list (`-` / `1.`
  lines) styling, and a palette harmony helper that suggests readable
  bold/emphasis/link colors from your accents. Greetings show
  character and rough token counts with a chat-bubble preview.
- Export targets JanitorAI's rules as verified by live testing: inline
  styles only (no classes, style tags, CSS variables, `gap`, `url()`,
  pseudo-elements, or keyframes in the bio HTML), and character cards
  as pure Tavern V2 PNGs. The editor warns about markup Janitor strips
  and checks the produced PNG by decoding it back.

Not affiliated with JanitorAI. JanitorAI can change what it accepts;
if an export stops working there, that's theirs to change and this
editor's to chase.

## Support

If the editor's useful to you, tips are welcome on
[Ko-fi](https://ko-fi.com/sanaprae).

## Running it yourself

Requires Node.js (or Bun) for the build only; the result is a static
site you can host anywhere.

```sh
npm install
npm run dev      # local development
npm run build    # static site in dist/
npm run preview  # preview the built site
```

`dist/` is plain HTML/CSS/JS with relative asset paths (`base: "./"`),
so it works from any static host, including a project subpath such as
GitHub Pages (`https://<user>.github.io/praesidium-css-editor/`).

## Hosting on GitHub Pages

This repo includes `.github/workflows/deploy.yml`, which builds with
Bun (`bun install --frozen-lockfile`, then `bun run build` — typecheck
plus Vite) and deploys `dist/` to GitHub Pages on every push to
`main`. To turn it on: **Settings → Pages → Build and deployment →
Source: GitHub Actions**. No other configuration is needed; the
relative asset base makes the project subpath work as-is.

## Credits

Full credits and preset terms are in [CREDITS.md](CREDITS.md).
Courtesy credit for the community resources this editor learned from.
Knowledge only — no one's code, templates, or class names are copied
into the editor or its presets; techniques are reimplemented.

- **Sana Praesidium** — creator.
- **Puppy (Permanent)** — [JAI Bio Builder](https://puppywastaken.github.io/JAI-Bio-Builder/)
  and [JAI Page Breakdown](https://rentry.co/jaielements), referenced
  with permission. What Janitor strips, and the font catalog, were
  learned from these.
- **Tigerdropped** — [Tigerfonts](https://tigerdropped.github.io/tigerfonts/),
  the Janitor font catalog. Preview fonts load from Google Fonts; the
  fonts themselves belong to their designers.
- **333Faerieology** — [bio tutorial](https://janitorai.com/characters/6001c1ad-9a93-444f-a996-a18fe7776e40)
  (who credits @Tezavrus with teaching her): the character-card PNG
  route for styled bios.
- **Temani Afif** — [CSS Generators](https://css-generators.com):
  shape and pattern techniques studied there.
- **Janitor CSS Code Collection** — lunaxlee and contributors
  Ikyokeye, Maddieismystar, Rosewing, Ursium, weirdykins, Iorveths,
  Oishiidesu, Silverado, and Crowbirdie: base-code patterns studied,
  never copied.

## Preset terms

Presets are free to use on your own bios and character cards. Credit
**Sana Praesidium / Praesidium CSS Editor** where the design appears.
Please don't resell the presets themselves, use them for paid
commissions, or claim them as your own work.

## License

The editor's code is MIT-licensed — see [LICENSE](LICENSE). The preset
terms above apply to the bundled presets as designs.
