#!/usr/bin/env node
/**
 * SVG2CSS Studio — Zero-Dependency CLI Converter for AI Coding Agents
 * Converts SVG files/strings into RFC 3986 URL-encoded CSS Data URIs,
 * CSS background-image, cross-browser mask-image (currentColor),
 * Tailwind CSS v3/v4 arbitrary classes, Base64 Data URIs, or decodes Data URIs back to SVG.
 * License: MIT | https://svg2css.com
 */

import fs from 'node:fs';
import path from 'node:path';

function sanitizeSvg(svgString) {
  if (!svgString || typeof svgString !== 'string') {
    return { sanitizedSvg: '', threatsFound: [] };
  }

  const threatsFound = [];
  let cleaned = svgString;

  if (/<!DOCTYPE[\s\S]*?>/gi.test(cleaned)) {
    threatsFound.push('DOCTYPE declaration stripped');
    cleaned = cleaned.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  }
  if (/<!ENTITY[\s\S]*?>/gi.test(cleaned)) {
    threatsFound.push('XML Entity expansion stripped');
    cleaned = cleaned.replace(/<!ENTITY[\s\S]*?>/gi, '');
  }

  if (/<script\b[\s\S]*?>[\s\S]*?<\/script>/gi.test(cleaned) || /<script\b[\s\S]*?\/>/gi.test(cleaned)) {
    threatsFound.push('<script> tag removed');
    cleaned = cleaned.replace(/<script\b[\s\S]*?>[\s\S]*?<\/script>/gi, '');
    cleaned = cleaned.replace(/<script\b[\s\S]*?\/>/gi, '');
  }

  if (/<foreignObject\b[\s\S]*?>[\s\S]*?<\/foreignObject>/gi.test(cleaned) || /<foreignObject\b[\s\S]*?\/>/gi.test(cleaned)) {
    threatsFound.push('<foreignObject> tag removed');
    cleaned = cleaned.replace(/<foreignObject\b[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '');
    cleaned = cleaned.replace(/<foreignObject\b[\s\S]*?\/>/gi, '');
  }

  const dangerousTags = ['iframe', 'object', 'embed', 'applet', 'meta', 'link'];
  for (const tag of dangerousTags) {
    const regex = new RegExp('<' + tag + '\\b[\\s\\S]*?>[\\s\\S]*?<\\/' + tag + '>|<' + tag + '\\b[\\s\\S]*?\\/>', 'gi');
    if (regex.test(cleaned)) {
      threatsFound.push('<' + tag + '> tag removed');
      cleaned = cleaned.replace(regex, '');
    }
  }

  const eventHandlerRegex = /\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
  if (eventHandlerRegex.test(cleaned)) {
    threatsFound.push('Inline event handlers stripped');
    cleaned = cleaned.replace(eventHandlerRegex, '');
  }

  const jsHrefRegex = /\s+(?:xlink:)?href\s*=\s*["']\s*(?:javascript:|data:text\/html)[^"']*["']/gi;
  if (jsHrefRegex.test(cleaned)) {
    threatsFound.push('javascript: / data: pseudo-protocol stripped');
    cleaned = cleaned.replace(jsHrefRegex, '');
  }

  cleaned = cleaned.replace(/<style[\s\S]*?>([\s\S]*?)<\/style>/gi, (match, css) => {
    if (/javascript:|expression\(|behavior:/gi.test(css)) {
      threatsFound.push('Dangerous CSS expression in <style> stripped');
      return '';
    }
    return match;
  });

  return { sanitizedSvg: cleaned.trim(), threatsFound };
}

function decodeDataUriToSvg(input) {
  if (!input || typeof input !== 'string') return null;
  let text = input.trim();

  const dataUriRegex = /data:image\/svg\+xml(?:;base64|;utf8|;charset=[^,;]+)?,[\s\S]+/i;
  const match = text.match(dataUriRegex);
  if (match) {
    text = match[0].replace(/["'\);]+$/g, '').trim();
  }

  text = text.replace(/\\(['"])/g, '$1');

  const base64Match = text.match(/^data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)$/i);
  if (base64Match) {
    try {
      return Buffer.from(base64Match[1], 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  const urlEncodedMatch = text.match(/^data:image\/svg\+xml;?(?:utf8|charset=[^,;]+)?,([\s\S]+)$/i);
  if (urlEncodedMatch) {
    try {
      return decodeURIComponent(urlEncodedMatch[1].replace(/%20/g, ' '));
    } catch {
      return urlEncodedMatch[1]
        .replace(/%3C/gi, '<')
        .replace(/%3E/gi, '>')
        .replace(/%23/gi, '#')
        .replace(/%22/gi, '"')
        .replace(/%27/gi, "'")
        .replace(/%25/gi, '%');
    }
  }

  return null;
}

function parseAndNormalizeSvg(rawInput) {
  if (!rawInput || typeof rawInput !== 'string' || !rawInput.trim()) {
    return { valid: false, svg: '', error: 'Input is empty. Provide SVG markup, a Data URI, or a .svg file path.' };
  }

  let trimmed = rawInput.trim();
  const decoded = decodeDataUriToSvg(trimmed);
  if (decoded) trimmed = decoded.trim();

  if (!/<svg[\s>]/i.test(trimmed)) {
    if (/<(path|g|rect|circle|polygon|line|polyline|ellipse)[\s>]/i.test(trimmed)) {
      trimmed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  ${trimmed}\n</svg>`;
    } else {
      return { valid: false, svg: '', error: 'Input does not contain valid SVG markup (missing <svg> root element).' };
    }
  }

  if (!/<\/svg\s*>/i.test(trimmed) && !/<svg\b[^>]*\/>/i.test(trimmed)) {
    return { valid: false, svg: '', error: 'Malformed SVG: Missing closing </svg> tag or unclosed markup.' };
  }

  const sanitizeResult = sanitizeSvg(trimmed);
  let svg = sanitizeResult.sanitizedSvg;

  const svgTagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (!svgTagMatch) {
    return { valid: false, svg: '', error: 'Malformed SVG: unable to locate <svg> root tag.' };
  }

  const svgAttributes = svgTagMatch[1];
  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svgAttributes)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const embeddedImages = [];
  svg = svg.replace(/<(?:svg:)?image\b([^>]*)>/gi, (match, attrs) => {
    const hrefMatch = attrs.match(/(?:^|\s)(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (hrefMatch) {
      const rawHref = (hrefMatch[1] !== undefined ? hrefMatch[1] : hrefMatch[2]).trim();
      if (/^data:image\//i.test(rawHref)) {
        const cleanedDataUri = rawHref.replace(/^(data:image\/[^;]+;base64,)([\s\S]*)$/i, (_, p, b) => p + b.replace(/\s+/g, ''));
        embeddedImages.push(cleanedDataUri);
        const cleanAttrs = attrs
          .replace(/(?:^|\s)href\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
          .replace(/(?:^|\s)xlink:href\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
          .replace(/(?:^|\s)sodipodi:absref\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
          .replace(/\/$/g, '')
          .trim();
        return `<image href="${cleanedDataUri}" xlink:href="${cleanedDataUri}"${cleanAttrs ? ' ' + cleanAttrs : ''} />`;
      }
    }
    return match;
  });

  if ((embeddedImages.length > 0 || /xlink:[a-zA-Z]/i.test(svg) || /<(?:svg:)?image\b/i.test(svg)) && !/xmlns:xlink\s*=\s*["']http:\/\/www\.w3\.org\/1999\/xlink["']/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  return {
    valid: true,
    svg,
    error: null,
    threatsFound: sanitizeResult.threatsFound
  };
}

function optimizeSvg(svgString) {
  if (!svgString || typeof svgString !== 'string') return '';
  let opt = svgString
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/gi, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<metadata[\s\S]*?\/>/gi, '')
    .replace(/<(?:x:xmpmeta|rdf:RDF)[\s\S]*?<\/(?:x:xmpmeta|rdf:RDF)>/gi, '')
    .replace(/<sodipodi:namedview[\s\S]*?<\/sodipodi:namedview>/gi, '')
    .replace(/<(i:pgf|sodipodi:namedview|inkscape:grid|adobe-illustrator:[\s\S]*?)[\s\S]*?\/>/gi, '')
    .replace(/<\/?(i:pgf|sodipodi:[a-zA-Z0-9_-]+|inkscape:[a-zA-Z0-9_-]+|adobe-illustrator:[\s\S]*?)[\s\S]*?>/gi, '');

  const editorAttrs = [
    'sketch:type', 'inkscape:[a-zA-Z0-9_-]+', 'sodipodi:[a-zA-Z0-9_-]+',
    'adobe:[a-zA-Z0-9_-]+', 'i:[a-zA-Z0-9_-]+', 'xmlns:vector-effect', 'enable-background', 'xml:space'
  ];
  for (const attr of editorAttrs) {
    opt = opt.replace(new RegExp('\\s+' + attr + '=(?:"[^"]*"|\'[^\']*\')', 'gi'), '');
  }

  const xmlnsDecls = [
    { prefix: 'inkscape', name: 'xmlns:inkscape' },
    { prefix: 'sodipodi', name: 'xmlns:sodipodi' },
    { prefix: 'rdf', name: 'xmlns:rdf' },
    { prefix: 'cc', name: 'xmlns:cc' },
    { prefix: 'dc', name: 'xmlns:dc' },
    { prefix: 'sketch', name: 'xmlns:sketch' },
    { prefix: 'adobe', name: 'xmlns:adobe' },
    { prefix: 'i', name: 'xmlns:i' }
  ];
  for (const decl of xmlnsDecls) {
    if (!new RegExp(decl.prefix + ':[a-zA-Z0-9_-]+', 'i').test(opt)) {
      opt = opt.replace(new RegExp('\\s+' + decl.name + '=(?:"[^"]*"|\'[^\']*\')', 'gi'), '');
    }
  }

  if (!/xlink:[a-zA-Z]/i.test(opt) && !/<(?:svg:)?image\b/i.test(opt)) {
    opt = opt.replace(/\s+xmlns:xlink=(?:"[^"]*"|'[^']*')/gi, '');
  }

  opt = opt
    .replace(/\s+version=["']1\.[01]["']/gi, '')
    .replace(/\s+(id|class|style)=["']\s*["']/gi, '')
    .replace(/(\d+\.\d{3,})/g, (match) => {
      const num = parseFloat(match);
      if (Number.isNaN(num)) return match;
      if (Math.abs(num) < 0.01 && num !== 0) return match;
      return Number(num.toFixed(3)).toString();
    })
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+>/g, '>')
    .replace(/\s+\/>/g, '/>');

  return opt.trim();
}

function toUrlEncodedDataUri(svgString) {
  if (!svgString) return '';
  const formatted = svgString
    .replace(/"/g, "'")
    .replace(/\r?\n|\r/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const encoded = formatted
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D')
    .replace(/\|/g, '%7C')
    .replace(/\^/g, '%5E')
    .replace(/`/g, '%60')
    .replace(/\\/g, '%5C')
    .replace(/\+/g, '%2B');

  return 'data:image/svg+xml,' + encoded;
}

function toBase64DataUri(svgString) {
  if (!svgString) return '';
  return 'data:image/svg+xml;base64,' + Buffer.from(svgString, 'utf8').toString('base64');
}

function sanitizeSelector(selector, defaultSelector = '.icon') {
  if (!selector || typeof selector !== 'string') return defaultSelector;
  const clean = selector.trim().replace(/\{[\s\S]*?\}/g, '').replace(/[{}\r\n;]/g, '').trim();
  return clean || defaultSelector;
}

function toCssBackground(dataUri, asRule = false, selector = '.icon') {
  const declaration = `background-image: url("${dataUri}");`;
  if (!asRule) return declaration;
  const cleanSel = sanitizeSelector(selector, '.icon');
  return `${cleanSel} {\n  display: inline-block;\n  width: 24px;\n  height: 24px;\n  ${declaration}\n  background-repeat: no-repeat;\n  background-size: contain;\n  background-position: center;\n}`;
}

function toCssMask(dataUri, asRule = false, selector = '.icon') {
  const snippet = `-webkit-mask-image: url("${dataUri}");\nmask-image: url("${dataUri}");\n-webkit-mask-size: contain;\nmask-size: contain;\n-webkit-mask-repeat: no-repeat;\nmask-repeat: no-repeat;\n-webkit-mask-position: center;\nmask-position: center;\nbackground-color: currentColor;`;
  if (!asRule) return snippet;
  const cleanSel = sanitizeSelector(selector, '.icon');
  return `${cleanSel} {\n  display: inline-block;\n  width: 24px;\n  height: 24px;\n${snippet.split('\n').map((l) => '  ' + l).join('\n')}\n}`;
}

function toTailwind(dataUri) {
  const sanitizedUri = dataUri
    .replace(/\s+/g, '_')
    .replace(/'/g, '%27')
    .replace(/"/g, '%22');
  return {
    backgroundClass: `bg-[url('${sanitizedUri}')] bg-no-repeat bg-contain bg-center`,
    maskClass: `[mask-image:url('${sanitizedUri}')] [-webkit-mask-image:url('${sanitizedUri}')] [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] bg-current`
  };
}

function printHelp() {
  console.log(`Usage: node svg2css.mjs <input.svg | "<svg>...</svg>" | -> [options]

Options:
  --format, -f   Output format: background | mask | tailwind | tailwind-mask | data-uri | base64 | decode | all (default: background)
  --selector, -s CSS selector when using --rule (default: .icon)
  --rule, -r     Wrap CSS declaration in a full selector rule block
  --no-opt       Skip SVGO-style optimization/minification
  --json         Print full structured JSON output
  --help, -h     Show help
`);
}

function parseArgs(argv) {
  const opts = {
    input: null,
    format: 'background',
    selector: '.icon',
    asRule: false,
    optimize: true,
    json: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--rule' || arg === '-r') opts.asRule = true;
    else if (arg === '--no-opt') opts.optimize = false;
    else if (arg === '--json') opts.json = true;
    else if ((arg === '--format' || arg === '-f') && argv[i + 1]) opts.format = argv[++i];
    else if ((arg === '--selector' || arg === '-s') && argv[i + 1]) opts.selector = argv[++i];
    else if (!arg.startsWith('-') && opts.input === null) opts.input = arg;
    else if (arg === '-' && opts.input === null) opts.input = '-';
  }
  return opts;
}

function readRawInput(inputArg) {
  if (inputArg === '-' || (inputArg === null && !process.stdin.isTTY)) {
    return fs.readFileSync(0, 'utf8');
  }
  if (!inputArg) return null;
  const resolved = path.resolve(inputArg);
  if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
    return fs.readFileSync(resolved, 'utf8');
  }
  return inputArg;
}

const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  printHelp();
  process.exit(0);
}

const rawInput = readRawInput(opts.input);
if (rawInput === null) {
  printHelp();
  process.exit(1);
}

const parsed = parseAndNormalizeSvg(rawInput);
if (!parsed.valid) {
  console.error(`Error: ${parsed.error}`);
  process.exit(1);
}

const finalSvg = opts.optimize ? optimizeSvg(parsed.svg) : parsed.svg;
const urlDataUri = toUrlEncodedDataUri(finalSvg);
const base64DataUri = toBase64DataUri(finalSvg);
const tailwind = toTailwind(urlDataUri);

const results = {
  dataUri: urlDataUri,
  background: toCssBackground(urlDataUri, opts.asRule, opts.selector),
  mask: toCssMask(urlDataUri, opts.asRule, opts.selector),
  tailwind: tailwind.backgroundClass,
  tailwindMask: tailwind.maskClass,
  base64: base64DataUri,
  decode: finalSvg,
  rawBytes: Buffer.byteLength(rawInput, 'utf8'),
  optimizedBytes: Buffer.byteLength(finalSvg, 'utf8'),
  threatsStripped: parsed.threatsFound
};

if (opts.json) {
  console.log(JSON.stringify(results, null, 2));
  process.exit(0);
}

const formatMap = {
  'background': results.background,
  'mask': results.mask,
  'tailwind': results.tailwind,
  'tailwind-mask': results.tailwindMask,
  'data-uri': results.dataUri,
  'base64': results.base64,
  'decode': results.decode
};

if (opts.format === 'all') {
  console.log(JSON.stringify(results, null, 2));
} else if (opts.format in formatMap) {
  console.log(formatMap[opts.format]);
} else {
  console.error(`Error: Unknown format "${opts.format}". Valid options: background, mask, tailwind, tailwind-mask, data-uri, base64, decode, all.`);
  process.exit(1);
}
