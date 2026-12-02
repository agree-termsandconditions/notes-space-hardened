// Strict allowlist-based SVG & theme CSS sanitizer (prevents Stored XSS via theme decorations)

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'text',
  'tspan',
  'clippath',
  'mask',
]);

const STRIP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'noscript',
]);

const ALLOWED_SVG_ATTRS = new Set([
  'viewbox',
  'preserveaspectratio',
  'd',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'width',
  'height',
  'points',
  'transform',
  'opacity',
  'offset',
  'stop-color',
  'stop-opacity',
  'id',
  'class',
  'font-size',
  'font-weight',
  'font-family',
  'text-anchor',
  'dominant-baseline',
  'dx',
  'dy',
  'gradientunits',
  'gradienttransform',
  'clip-path',
  'mask',
  'style',
  'xmlns',
  'aria-hidden',
]);

const CANONICAL_ATTR_NAMES: Record<string, string> = {
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
};

const ALLOWED_CSS_PROPS = new Set([
  'width',
  'height',
  'max-width',
  'max-height',
  'display',
  'overflow',
  'pointer-events',
  'animation',
  'opacity',
  'transform',
  'color',
  'fill',
  'stroke',
]);

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function hasDangerousCssOrUrl(val: string): boolean {
  const normalized = val.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (
    normalized.includes('url(') ||
    normalized.includes('expression(') ||
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:') ||
    normalized.includes('@import') ||
    normalized.includes('-moz-binding') ||
    normalized.includes('behavior:')
  ) {
    return true;
  }
  return false;
}

function sanitizeInlineStyle(rawStyle: string): string {
  if (!rawStyle || hasDangerousCssOrUrl(rawStyle) || /[{}<>]/.test(rawStyle)) {
    return '';
  }
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_CSS_PROPS.has(prop) || !val || hasDangerousCssOrUrl(val)) continue;
    if (!/^[a-zA-Z0-9\s.,()%#\-_]+$/.test(val)) continue;
    safeParts.push(`${prop}:${val}`);
  }
  return safeParts.join(';');
}

function parseTagAttributes(attrSlice: string): string {
  const safeAttrs: string[] = [];
  const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(attrSlice)) !== null) {
    const rawName = match[1];
    const lowerName = rawName.toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? '';

    if (lowerName.startsWith('on')) continue;
    if (lowerName === 'href' || lowerName === 'xlink:href' || lowerName === 'src' || lowerName === 'formaction' || lowerName === 'action') {
      continue;
    }
    if (!ALLOWED_SVG_ATTRS.has(lowerName)) continue;

    if (lowerName === 'xmlns') {
      if (rawVal !== 'http://www.w3.org/2000/svg') continue;
      safeAttrs.push('xmlns="http://www.w3.org/2000/svg"');
      continue;
    }

    if (lowerName === 'style') {
      const cleanStyle = sanitizeInlineStyle(rawVal);
      if (cleanStyle) safeAttrs.push(`style="${escapeHtmlAttr(cleanStyle)}"`);
      continue;
    }

    if (lowerName === 'id' || lowerName === 'class') {
      if (!/^[a-zA-Z0-9_\-\s]+$/.test(rawVal)) continue;
      safeAttrs.push(`${lowerName}="${escapeHtmlAttr(rawVal)}"`);
      continue;
    }

    if (hasDangerousCssOrUrl(rawVal)) continue;
    const outName = CANONICAL_ATTR_NAMES[lowerName] || lowerName;
    safeAttrs.push(`${outName}="${escapeHtmlAttr(rawVal)}"`);
  }

  return safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
}

export function sanitizeSvgMarkup(svg: string): string {
  if (typeof svg !== 'string' || !svg.trim()) return '';

  const out: string[] = [];
  const stack: string[] = [];
  let skipUntilCloseTag: string | null = null;
  let i = 0;

  while (i < svg.length) {
    const lt = svg.indexOf('<', i);
    if (lt === -1) {
      if (!skipUntilCloseTag && (stack.includes('text') || stack.includes('tspan'))) {
        out.push(escapeHtmlText(svg.slice(i)));
      }
      break;
    }

    if (lt > i && !skipUntilCloseTag && (stack.includes('text') || stack.includes('tspan'))) {
      out.push(escapeHtmlText(svg.slice(i, lt)));
    }

    // Skip comments, doctypes, declarations, processing instructions, CDATA
    if (svg.startsWith('<!--', lt)) {
      const end = svg.indexOf('-->', lt + 4);
      i = end === -1 ? svg.length : end + 3;
      continue;
    }
    if (svg.startsWith('<![CDATA[', lt)) {
      const end = svg.indexOf(']]>', lt + 9);
      i = end === -1 ? svg.length : end + 3;
      continue;
    }
    if (svg.startsWith('<?', lt) || svg.startsWith('<!', lt)) {
      const end = svg.indexOf('>', lt + 2);
      i = end === -1 ? svg.length : end + 1;
      continue;
    }

    const gt = svg.indexOf('>', lt + 1);
    if (gt === -1) break;

    const rawInside = svg.slice(lt + 1, gt).trim();
    i = gt + 1;

    if (!rawInside) continue;

    if (rawInside.startsWith('/')) {
      const closeTag = rawInside.slice(1).trim().toLowerCase().split(/[\s/]/)[0];
      if (skipUntilCloseTag) {
        if (closeTag === skipUntilCloseTag) {
          skipUntilCloseTag = null;
        }
        continue;
      }
      const lastIdx = stack.lastIndexOf(closeTag);
      if (lastIdx !== -1) {
        while (stack.length > lastIdx) {
          const popped = stack.pop()!;
          out.push(`</${popped}>`);
        }
      }
      continue;
    }

    if (skipUntilCloseTag) {
      continue;
    }

    const tagMatch = rawInside.match(/^([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*)$/);
    if (!tagMatch) continue;

    const tagName = tagMatch[1].toLowerCase();
    let attrPart = tagMatch[2] || '';
    const isSelfClosing = attrPart.trimEnd().endsWith('/');
    if (isSelfClosing) {
      attrPart = attrPart.trimEnd().slice(0, -1);
    }

    if (STRIP_CONTENT_TAGS.has(tagName)) {
      if (!isSelfClosing) {
        skipUntilCloseTag = tagName;
      }
      continue;
    }

    if (!ALLOWED_SVG_TAGS.has(tagName)) {
      continue;
    }

    const safeAttrs = parseTagAttributes(attrPart);
    if (isSelfClosing) {
      out.push(`<${tagName}${safeAttrs} />`);
    } else {
      out.push(`<${tagName}${safeAttrs}>`);
      stack.push(tagName);
    }
  }

  while (stack.length > 0) {
    out.push(`</${stack.pop()!}>`);
  }

  const result = out.join('');
  return /<svg[\s>]/i.test(result) ? result : '';
}

export function sanitizeCssColorValue(value: unknown, fallback: string = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 160 || hasDangerousCssOrUrl(trimmed) || /[;{}<>]/.test(trimmed)) {
    return fallback;
  }
  if (/^[#a-zA-Z0-9(),.\s%-]+$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeMascotAssetPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes('..') || !/^\/[a-zA-Z0-9_./-]+\.(png|webp|jpg|jpeg)$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function sanitizeThemeSvgs(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeThemeSvgs);
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (typeof val === 'string') {
      if (key.toLowerCase().endsWith('svg') || val.trim().toLowerCase().includes('<svg')) {
        result[key] = sanitizeSvgMarkup(val);
      } else if (key === 'mascotOverride') {
        result[key] = sanitizeMascotAssetPath(val);
      } else if (key === 'bannerBg' || key === 'bannerTextColor' || key === 'bgColor' || key === 'borderColor' || key === 'textColor' || key === 'particleColor') {
        result[key] = sanitizeCssColorValue(val, '');
      } else {
        result[key] = val;
      }
    } else if (typeof val === 'object' && val !== null) {
      result[key] = sanitizeThemeSvgs(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}
