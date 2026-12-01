---
name: svg-to-css
description: Convert SVG files, raw SVG markup, or CSS Data URIs into optimized RFC 3986 URL-encoded CSS background-image rules, cross-browser currentColor mask-image declarations, Tailwind CSS v3/v4 arbitrary classes, Base64 Data URIs, or decode existing CSS Data URIs back to clean SVG XML. Use when styling CSS backgrounds/icons with inline SVG, tinting icons with CSS masks, debugging broken unescaped SVG data URIs, or optimizing vector assets for stylesheets.
---

# SVG to CSS (`svg-to-css`)

Deterministic, zero-dependency conversion between SVG markup and production CSS / Tailwind declarations.

## Quick CLI Conversion

Use the bundled offline converter script (`scripts/svg2css.mjs`) instead of hand-escaping SVG strings:

```bash
# 1. CSS background-image declaration (RFC 3986 URL-encoded)
node scripts/svg2css.mjs ./icon.svg --format background

# 2. Full CSS selector rule with custom selector
node scripts/svg2css.mjs ./icon.svg --format background --rule --selector ".btn-arrow::after"

# 3. Dynamic single-color CSS mask (Safari + Chromium + Firefox via currentColor)
node scripts/svg2css.mjs ./icon.svg --format mask --rule --selector ".icon-check"

# 4. Tailwind CSS v3/v4 arbitrary classes (background or mask)
node scripts/svg2css.mjs ./icon.svg --format tailwind
node scripts/svg2css.mjs ./icon.svg --format tailwind-mask

# 5. Reverse-decode an existing CSS Data URI or Base64 string back to clean SVG
node scripts/svg2css.mjs "background-image: url('data:image/svg+xml,...')" --format decode

# 6. Read inline SVG from stdin and return all formats as JSON
echo '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>' | node scripts/svg2css.mjs - --format all
```

Supported `--format` values: `background`, `mask`, `tailwind`, `tailwind-mask`, `data-uri`, `base64`, `decode`, `all`.

## Engineering Rules for SVG in CSS

When generating, reviewing, or debugging inlined SVGs without running the script, enforce these standards:

1. **Prefer URL-Encoded SVG over Base64**:
   - Use `data:image/svg+xml,...` with percent-escaped reserved characters. Base64 expands payloads by ~33% and compresses poorly under Gzip/Brotli.
   - Reserve `data:image/svg+xml;base64,...` only for legacy HTML email clients.

2. **Mandatory URL-Encoding Escapes**:
   - Always convert `#` → `%23` (an unescaped `#` is treated as a URL fragment and truncates the SVG silently).
   - Escape `<` → `%3C`, `>` → `%3E`, `%` → `%25`, `{` → `%7B`, `}` → `%7D`, and standardize inner double quotes `"` to single quotes `'`.

3. **Use `mask-image` + `currentColor` for Dynamic Icons**:
   - Use `background-image` for multi-color artwork or gradients.
   - Use CSS masks with `background-color: currentColor;` when icons must adapt to hover states or dark mode, **always** including `-webkit-` prefixes for iOS/Safari WebKit compatibility:
     ```css
     -webkit-mask-image: url("data:image/svg+xml,...");
     mask-image: url("data:image/svg+xml,...");
     -webkit-mask-size: contain;
     mask-size: contain;
     -webkit-mask-repeat: no-repeat;
     mask-repeat: no-repeat;
     background-color: currentColor;
     ```

4. **Tailwind Arbitrary Bracket Escaping**:
   - Inside `bg-[url('...')]` or `[mask-image:url('...')]`, spaces break Tailwind's JIT parser—replace whitespace with `_` and percent-encode single/double quotes (`%27` / `%22`).

5. **Responsive Scaling & Bundle Budget**:
   - Always keep a valid `viewBox="0 0 width height"` attribute so `background-size: contain` scales cleanly across Retina displays.
   - Inline small UI icons (`< 10–15 KB`); keep large illustrations as external `.svg` files for independent caching.

6. **XSS Hygiene**:
   - Strip `<script>`, `on*` event attributes, `<foreignObject>`, `<!ENTITY>`, and `javascript:` `href` values before embedding untrusted SVGs.

## Resources

- Interactive visual preview, dark/light canvas check & docs: [svg2css.com](https://svg2css.com)
- VS Code Extension: `Kurosyss.svg2css`
- Support this ad-free open utility: [buymeacoffee.com/kurosys](https://buymeacoffee.com/kurosys)
