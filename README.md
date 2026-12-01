# SVG2CSS Studio — VS Code Extension 🎨⚡

> Convert any SVG file or vector snippet into production-ready **CSS Data URIs**, **CSS `mask-image` (currentColor)**, and **Tailwind CSS arbitrary classes** with a single click.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Web Studio](https://img.shields.io/badge/Web%20App-svg2css.com-emerald.svg)](https://svg2css.com)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-success.svg)](package.json)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-support-ffdd00?logo=buymeacoffee&logoColor=000000)](https://buymeacoffee.com/kurosys)

---

## 🚀 Why SVG2CSS Studio?

Most SVG converters force you to use **Base64 encoding**, which inflates file size by **~33%**, breaks Gzip/Brotli dictionary compression, and makes your stylesheets impossible to inspect.

**SVG2CSS Studio** uses lightweight **UTF-8 URL-Encoding** (`data:image/svg+xml,...`) and provides instant one-click copies directly inside your editor.

---

## ✨ Features

- ⚡ **Right-Click Context Menu**: Convert directly from the File Explorer or editor.
- 🎨 **Dynamic CSS `mask-image`**: Generate icon masks that inherit text color using `currentColor` without touching the SVG.
- 💨 **Tailwind CSS Ready**: Output arbitrary utility classes (e.g. `bg-[url('...')]`) formatted for Tailwind's JIT parser.
- 🧹 **Automatic Minification**: Strips Figma, Illustrator, and Inkscape metadata bloat automatically before encoding.
- 🔒 **100% Offline & Private**: Zero data leaves your machine. All parsing and encoding happen locally.
- 🌐 **Web Companion**: Need interactive canvas testing or theme preview? Jump directly to [SVG2CSS Studio](https://svg2css.com).

---

## 🎯 How to Use

### 1. From File Explorer
Right-click on any `.svg` file in the sidebar and choose **SVG2CSS Studio**:
- `Copy as CSS background-image`
- `Copy as CSS mask-image (currentColor)`
- `Copy as Tailwind CSS Class`
- `Copy URL-encoded Data URI`

### 2. From Code Editor
Highlight any SVG markup in your `.html`, `.jsx`, `.tsx`, `.vue`, `.astro`, or `.css` file, right-click, and select the output format.

### 3. From Command Palette
Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (macOS) and search:
- `SVG2CSS: Copy as CSS background-image`
- `SVG2CSS: Copy as CSS mask-image (currentColor)`
- `SVG2CSS: Copy as Tailwind CSS Class`

---

## 📋 Output Examples

### 1. CSS Background Image (UTF-8 URL Encoded)
```css
.badge-icon {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%236366f1' d='M12 2L2 7l10 5 10-5-10-5z'/%3E%3C/svg%3E");
}
```

### 2. CSS Mask Image (Color Themes with `currentColor`)
```css
.dynamic-icon {
  display: inline-block;
  width: 20px;
  height: 20px;
  background-color: currentColor;
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2L2 7l10 5 10-5-10-5z'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2L2 7l10 5 10-5-10-5z'/%3E%3C/svg%3E");
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
}
```

### 3. Tailwind CSS Class
```html
<span class="inline-block h-5 w-5 bg-[url('data:image/svg+xml,%3Csvg_xmlns=\'http://www.w3.org/2000/svg\'_viewBox=\'0_0_24_24\'%3E%3Cpath_fill=\'%236366f1\'_d=\'M12_2L2_7l10_5_10-5-10-5z\'/%3E%3C/svg%3E')] bg-no-repeat bg-contain bg-center"></span>
```

---

## 🌐 Web Studio & Docs

Need interactive canvas testing, dark/light canvas preview, or in-depth technical guides?
- 🖥️ **Interactive Web Studio**: [https://svg2css.com](https://svg2css.com)
- 📚 **Technical Documentation**: [https://svg2css.com/docs](https://svg2css.com/docs)
- 📊 **URL Encode vs Base64 Benchmark**: [Read the performance guide](https://svg2css.com/docs/svg-url-encode-vs-base64)

---

## 🤖 AI Agent Skill (`skills.sh`)

Using Claude Code, Cursor, Copilot, Codex, or Antigravity? Install the `svg-to-css` skill so your coding agent uses our offline zero-dependency converter and escaping rules instead of breaking SVG Data URIs by hand:

```bash
npx skills add Kurosyss/vscode-svg2css
```

---

## ☕ Support

SVG2CSS Studio is 100% free, offline-first, and ad-free. If this extension saves you time, you can support ongoing maintenance:

- [Buy Me a Coffee](https://buymeacoffee.com/kurosys)

---

## 📄 License

MIT License. Free for personal and commercial use.
