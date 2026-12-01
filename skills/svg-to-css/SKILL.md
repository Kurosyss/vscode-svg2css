---
name: svg-to-css
description: Convert SVG files, raw SVG markup, or CSS Data URIs into optimized RFC 3986 URL-encoded CSS background-image rules, cross-browser currentColor mask-image declarations, Tailwind CSS v3/v4 arbitrary classes, Base64 Data URIs, or decode existing CSS Data URIs back to clean SVG XML. Use when styling CSS backgrounds or icons with inline SVG, tinting icons with CSS masks, debugging broken unescaped SVG data URIs, or optimizing vector assets for stylesheets.
---

# SVG to CSS (`svg-to-css`)

**Deterministic, zero-dependency conversion between SVG assets and production CSS or Tailwind CSS declarations.**

## When to Use This Skill

- Embedding SVG icons or background patterns directly in CSS without extra HTTP requests
- Converting single-color icons to `mask-image` with `currentColor` for dark mode and hover states
- Generating valid Tailwind CSS v3/v4 arbitrary classes (`bg-[url(...)]`, `[mask-image:url(...)]`)
- Debugging broken CSS Data URIs caused by unescaped `#` hex colors or spaces
- Reverse-decoding an existing CSS `data:image/svg+xml` or Base64 string back into editable SVG markup

## Output Formats

| Format (`--format`) | Use Case | Best For |
| :--- | :--- | :--- |
| `background` | `background-image: url(...)` | Multi-color icons, gradients, patterns |
| `mask` | `mask-image` + `-webkit-mask-image` + `currentColor` | Single-color UI icons needing theme/hover tinting |
| `tailwind` | `bg-[url('...')] bg-no-repeat bg-contain bg-center` | Tailwind v3/v4 utility classes (spaces escaped as `_`) |
| `tailwind-mask` | `[mask-image:url('...')] bg-current` | Dynamic Tailwind `currentColor` icon masks |
| `data-uri` | Raw `data:image/svg+xml,...` string | Custom CSS properties or JS style bindings |
| `base64` | `data:image/svg+xml;base64,...` | Legacy HTML email clients |
| `decode` | Reconstructed clean SVG XML | Extracting SVGs from existing CSS stylesheets |
| `all` | JSON with all formats & byte stats | Programmatic inspection & XSS threat report |

## Quick CLI Usage

Run the bundled offline converter (`scripts/svg2css.mjs`) instead of hand-escaping SVG strings.

Convert a local `.svg` file to a CSS `background-image` declaration:

```bash
node scripts/svg2css.mjs ./icon.svg --format background
```

Generate a full cross-browser `currentColor` mask rule:

```bash
node scripts/svg2css.mjs ./icon.svg --format mask --rule --selector ".icon-check"
```

Generate Tailwind CSS v3/v4 arbitrary background or mask classes:

```bash
node scripts/svg2css.mjs ./icon.svg --format tailwind
node scripts/svg2css.mjs ./icon.svg --format tailwind-mask
```

Reverse-decode a CSS Data URI or Base64 string back to SVG:

```bash
node scripts/svg2css.mjs "data:image/svg+xml,%3Csvg..." --format decode
```

Pipe SVG markup via `stdin` and return all formats as JSON:

```bash
cat ./icon.svg | node scripts/svg2css.mjs - --format all
```

Available flags: `--rule` / `-r` (wrap in selector block), `--selector` / `-s` (default `.icon`), `--no-opt` (skip minification), `--json`.

## CSS & Tailwind Standards

1. **Prefer URL-Encoded SVG over Base64**: URL-encoded `data:image/svg+xml,...` compresses cleanly under Gzip/Brotli and avoids Base64's ~33% size overhead. Reserve Base64 only for legacy email clients.
2. **Mandatory Character Escaping**:
   - `#` → `%23` (unescaped hashes act as URL fragments and render blank icons)
   - `%` → `%25`, `{` → `%7B`, `}` → `%7D`, angle brackets percent-encoded
   - Standardize inner double quotes `"` to single quotes `'`
3. **Cross-Browser Mask Prefixes**: Always include `-webkit-mask-image`, `-webkit-mask-size`, `-webkit-mask-repeat`, and `-webkit-mask-position` alongside standard properties for iOS and Safari support.
4. **Tailwind Arbitrary Values**: Replace whitespace inside `bg-[url('...')]` with underscores (`_`) and percent-encode quotes (`%27` / `%22`) so Tailwind's JIT parser tokenizes the class cleanly.
5. **Responsive Scaling & Hygiene**: Always preserve a valid `viewBox` attribute, keep inlined stylesheet SVGs small (under 10–15 KB), and strip `script`, `foreignObject`, `on*` event attributes, and `DOCTYPE`/`ENTITY` declarations before embedding.

## Links

- **Interactive Web Studio & Docs**: [svg2css.com](https://svg2css.com)
- **VS Code Extension**: `Kurosyss.svg2css`
- **Support Ad-Free Development**: [buymeacoffee.com/kurosys](https://buymeacoffee.com/kurosys)
