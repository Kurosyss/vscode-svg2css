/**
 * SVG2CSS Studio — Core Vector Converter Engine
 * Zero external dependencies. Designed for Node.js / VS Code extension runtime.
 */

export interface ConversionResult {
  success: boolean;
  output: string;
  error?: string;
  originalBytes: number;
  optimizedBytes: number;
  savingsPercent: number;
}

/**
 * Remove dangerous XSS vectors, scripts, foreign objects, and event handlers.
 */
export function sanitizeSvg(svgString: string): { sanitizedSvg: string; threatsFound: string[] } {
  if (!svgString || typeof svgString !== 'string') {
    return { sanitizedSvg: '', threatsFound: [] };
  }

  const threatsFound: string[] = [];
  let cleaned = svgString;

  // 1. Remove XML Entity Expansion & DOCTYPE headers
  if (/<!DOCTYPE[\s\S]*?>/gi.test(cleaned)) {
    threatsFound.push('DOCTYPE declaration stripped');
    cleaned = cleaned.replace(/<!DOCTYPE[\s\S]*?>/gi, '');
  }
  if (/<!ENTITY[\s\S]*?>/gi.test(cleaned)) {
    threatsFound.push('XML Entity expansion stripped');
    cleaned = cleaned.replace(/<!ENTITY[\s\S]*?>/gi, '');
  }

  // 2. Remove <script> tags and contents
  if (/<script\b[\s\S]*?>[\s\S]*?<\/script>/gi.test(cleaned) || /<script\b[\s\S]*?\/>/gi.test(cleaned)) {
    threatsFound.push('<script> tag removed');
    cleaned = cleaned.replace(/<script\b[\s\S]*?>[\s\S]*?<\/script>/gi, '');
    cleaned = cleaned.replace(/<script\b[\s\S]*?\/>/gi, '');
  }

  // 3. Remove <foreignObject> tags
  if (/<foreignObject\b[\s\S]*?>[\s\S]*?<\/foreignObject>/gi.test(cleaned) || /<foreignObject\b[\s\S]*?\/>/gi.test(cleaned)) {
    threatsFound.push('<foreignObject> tag removed');
    cleaned = cleaned.replace(/<foreignObject\b[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '');
    cleaned = cleaned.replace(/<foreignObject\b[\s\S]*?\/>/gi, '');
  }

  // 4. Remove dangerous tags
  const dangerousTags = ['iframe', 'object', 'embed', 'applet', 'meta', 'link'];
  dangerousTags.forEach((tag) => {
    const regex = new RegExp('<' + tag + '\\b[\\s\\S]*?>[\\s\\S]*?<\\/' + tag + '>|<' + tag + '\\b[\\s\\S]*?\\/>', 'gi');
    if (regex.test(cleaned)) {
      threatsFound.push('<' + tag + '> tag removed');
      cleaned = cleaned.replace(regex, '');
    }
  });

  // 5. Remove inline event handlers (on* attributes)
  const eventHandlerRegex = /\s+on[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
  if (eventHandlerRegex.test(cleaned)) {
    threatsFound.push('Inline event handlers stripped (on* attributes)');
    cleaned = cleaned.replace(eventHandlerRegex, '');
  }

  // 6. Remove javascript: pseudo-protocol
  const jsHrefRegex = /\s+(?:xlink:)?href\s*=\s*["']\s*(?:javascript:|data:text\/html)[^"']*["']/gi;
  if (jsHrefRegex.test(cleaned)) {
    threatsFound.push('javascript: pseudo-protocol stripped');
    cleaned = cleaned.replace(jsHrefRegex, '');
  }

  return {
    sanitizedSvg: cleaned.trim(),
    threatsFound
  };
}

/**
 * Decode existing Data URIs or CSS declarations back into raw SVG.
 */
export function decodeDataUriToSvg(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  let text = input.trim();

  const dataUriRegex = /data:image\/svg\+xml(?:;base64|;utf8|;charset=[^,;]+)?,[\s\S]+/i;
  const match = text.match(dataUriRegex);
  if (match) {
    text = match[0].replace(/["'\);]+$/g, '').trim();
  }

  text = text.replace(/\\(['"])/g, '$1');

  // Base64 Data URI
  const base64Match = text.match(/^data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)$/i);
  if (base64Match) {
    try {
      return Buffer.from(base64Match[1], 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  // URL-Encoded Data URI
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

/**
 * Normalize and wrap SVG markup.
 */
export function parseAndNormalizeSvg(rawInput: string): { valid: boolean; svg: string; error?: string } {
  if (!rawInput || typeof rawInput !== 'string' || !rawInput.trim()) {
    return { valid: false, svg: '', error: 'Input is empty. Please provide SVG code.' };
  }

  let trimmed = rawInput.trim();

  // Decode if it's already a Data URI
  const decoded = decodeDataUriToSvg(trimmed);
  if (decoded) {
    trimmed = decoded.trim();
  }

  // Auto-wrap naked elements (<path>, <g>, etc.)
  if (!/<svg[\s>]/i.test(trimmed)) {
    if (/<(path|g|rect|circle|polygon|line|polyline|ellipse)[\s>]/i.test(trimmed)) {
      trimmed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  ${trimmed}\n</svg>`;
    } else {
      return { valid: false, svg: '', error: 'Input does not contain valid SVG markup.' };
    }
  }

  // Check closure
  if (!/<\/svg\s*>/i.test(trimmed) && !/<svg\b[^>]*\/>/i.test(trimmed)) {
    return { valid: false, svg: '', error: 'Malformed SVG: Missing closing </svg> tag.' };
  }

  // Sanitize
  const sanitizeResult = sanitizeSvg(trimmed);
  let svg = sanitizeResult.sanitizedSvg;

  // Ensure xmlns is present
  const svgTagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (!svgTagMatch) {
    return { valid: false, svg: '', error: 'Malformed SVG: Unable to locate <svg> root element.' };
  }

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svgTagMatch[1])) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return { valid: true, svg };
}

/**
 * Optimize SVG by stripping XML headers, comments, editor bloat, and collapsing whitespace.
 */
export function optimizeSvg(svgString: string): string {
  if (!svgString) return '';

  let opt = svgString;

  // 1. Remove XML declaration & DOCTYPE
  opt = opt.replace(/<\?xml[\s\S]*?\?>/gi, '');
  opt = opt.replace(/<!DOCTYPE[\s\S]*?>/gi, '');

  // 2. Remove comments & metadata
  opt = opt.replace(/<!--[\s\S]*?-->/gi, '');
  opt = opt.replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
  opt = opt.replace(/<metadata[\s\S]*?\/>/gi, '');
  opt = opt.replace(/<(?:x:xmpmeta|rdf:RDF)[\s\S]*?<\/(?:x:xmpmeta|rdf:RDF)>/gi, '');

  // 3. Remove editor blocks (sodipodi, inkscape, illustrator)
  opt = opt.replace(/<sodipodi:namedview[\s\S]*?<\/sodipodi:namedview>/gi, '');
  opt = opt.replace(/<(i:pgf|sodipodi:namedview|inkscape:grid|adobe-illustrator:[\s\S]*?)[\s\S]*?\/>/gi, '');
  opt = opt.replace(/<\/?(i:pgf|sodipodi:[a-zA-Z0-9_-]+|inkscape:[a-zA-Z0-9_-]+|adobe-illustrator:[\s\S]*?)[\s\S]*?>/gi, '');

  // 4. Strip editor content attributes
  const editorAttrs = [
    'sketch:type', 'inkscape:[a-zA-Z0-9_-]+', 'sodipodi:[a-zA-Z0-9_-]+',
    'adobe:[a-zA-Z0-9_-]+', 'i:[a-zA-Z0-9_-]+', 'xmlns:vector-effect', 'enable-background',
    'xml:space'
  ];
  editorAttrs.forEach((attr) => {
    opt = opt.replace(new RegExp('\\s+' + attr + '=(?:"[^"]*"|\'[^\']*\')', 'gi'), '');
  });

  // 5. Strip unused xmlns declarations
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
  xmlnsDecls.forEach((decl) => {
    if (!new RegExp(decl.prefix + ':[a-zA-Z0-9_-]+', 'i').test(opt)) {
      opt = opt.replace(new RegExp('\\s+' + decl.name + '=(?:"[^"]*"|\'[^\']*\')', 'gi'), '');
    }
  });

  // 6. Strip version="1.1" / empty attributes
  opt = opt.replace(/\s+version=["']1\.[01]["']/gi, '');
  opt = opt.replace(/\s+(id|class|style)=["']\s*["']/gi, '');

  // 7. Float precision cleanup
  opt = opt.replace(/(\d+\.\d{3,})/g, (match) => {
    const num = parseFloat(match);
    if (isNaN(num)) return match;
    if (Math.abs(num) < 0.01 && num !== 0) return match;
    return Number(num.toFixed(3)).toString();
  });

  // 8. Collapse whitespace
  opt = opt.replace(/>\s+</g, '><');
  opt = opt.replace(/\s{2,}/g, ' ');
  opt = opt.replace(/\s+>/g, '>');
  opt = opt.replace(/\s+\/>/g, '/>');

  return opt.trim();
}

/**
 * URL-encode SVG according to CSS Data URI rules.
 */
export function toUrlEncodedDataUri(svgString: string): string {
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

/**
 * Base64 encode SVG.
 */
export function toBase64DataUri(svgString: string): string {
  if (!svgString) return '';
  return 'data:image/svg+xml;base64,' + Buffer.from(svgString, 'utf8').toString('base64');
}

/**
 * High-level converter for all target formats.
 */
export function convertSvg(
  rawInput: string,
  targetFormat: 'background' | 'mask' | 'tailwind' | 'data-uri' | 'base64'
): ConversionResult {
  const originalBytes = Buffer.byteLength(rawInput || '', 'utf8');

  const normalized = parseAndNormalizeSvg(rawInput);
  if (!normalized.valid) {
    return {
      success: false,
      output: '',
      error: normalized.error || 'Failed to parse SVG.',
      originalBytes,
      optimizedBytes: 0,
      savingsPercent: 0
    };
  }

  const optimized = optimizeSvg(normalized.svg);
  const optimizedBytes = Buffer.byteLength(optimized, 'utf8');
  const savingsPercent = originalBytes > 0 && originalBytes > optimizedBytes
    ? Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100)
    : 0;

  const urlDataUri = toUrlEncodedDataUri(optimized);

  let output = '';
  switch (targetFormat) {
    case 'background':
      output = `background-image: url("${urlDataUri}");`;
      break;

    case 'mask':
      output = `-webkit-mask-image: url("${urlDataUri}");\nmask-image: url("${urlDataUri}");\n-webkit-mask-size: contain;\nmask-size: contain;\n-webkit-mask-repeat: no-repeat;\nmask-repeat: no-repeat;\n-webkit-mask-position: center;\nmask-position: center;\nbackground-color: currentColor;`;
      break;

    case 'tailwind': {
      const sanitizedUri = urlDataUri
        .replace(/\s+/g, '_')
        .replace(/'/g, '%27')
        .replace(/"/g, '%22');
      output = `bg-[url('${sanitizedUri}')] bg-no-repeat bg-contain bg-center`;
      break;
    }

    case 'data-uri':
      output = urlDataUri;
      break;

    case 'base64':
      output = toBase64DataUri(optimized);
      break;

    default:
      output = `background-image: url("${urlDataUri}");`;
  }

  return {
    success: true,
    output,
    originalBytes,
    optimizedBytes,
    savingsPercent
  };
}
