import net from 'node:net';

const BLOCKED_DOCKER_HOSTS = new Set([
  'shared-db',
  'second-app',
  'notespace',
  'campus-shared-db',
  'campus-internet-portal',
  'campus-study-vault',
  'localhost',
]);

function parseIpv4Number(host: string): number[] | null {
  // Handle pure integer IPv4 (e.g. 2130706433) or hex integer (0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    const num = host.toLowerCase().startsWith('0x') ? parseInt(host, 16) : Number(host);
    if (!Number.isFinite(num) || num < 0 || num > 0xffffffff) return null;
    return [
      (num >>> 24) & 0xff,
      (num >>> 16) & 0xff,
      (num >>> 8) & 0xff,
      num & 0xff,
    ];
  }

  // Handle dotted IPv4 including octal/hex parts or shorthand (e.g. 127.1, 0177.0.0.1)
  const parts = host.split('.');
  if (parts.length < 2 || parts.length > 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    if (!p) return null;
    let val: number;
    if (/^0x[0-9a-f]+$/i.test(p)) val = parseInt(p, 16);
    else if (/^0[0-7]+$/.test(p)) val = parseInt(p, 8);
    else if (/^\d+$/.test(p)) val = Number(p);
    else return null;
    if (!Number.isFinite(val) || val < 0) return null;
    nums.push(val);
  }

  // Expand shorthand IPv4 like 127.1 -> 127.0.0.1
  if (nums.length === 2) {
    if (nums[0] > 255 || nums[1] > 0xffffff) return null;
    return [nums[0], (nums[1] >>> 16) & 0xff, (nums[1] >>> 8) & 0xff, nums[1] & 0xff];
  }
  if (nums.length === 3) {
    if (nums[0] > 255 || nums[1] > 255 || nums[2] > 0xffff) return null;
    return [nums[0], nums[1], (nums[2] >>> 8) & 0xff, nums[2] & 0xff];
  }
  if (nums.some((n) => n > 255)) return null;
  return nums;
}

function isPrivateIpv4Octets([a, b]: number[]): boolean {
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIpv6(rawHost: string): boolean {
  const clean = rawHost.replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  if (!net.isIPv6(clean)) return false;

  if (clean === '::' || clean === '::1') return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fe90:') || clean.startsWith('fea0:') || clean.startsWith('feb0:')) {
    return true; // Link-local fe80::/10
  }
  if (clean.startsWith('fc') || clean.startsWith('fd')) {
    return true; // Unique local fc00::/7
  }
  // IPv4-mapped IPv6 ::ffff:a.b.c.d or ::ffff:xxxx:yyyy
  const mappedDot = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDot) {
    const octets = parseIpv4Number(mappedDot[1]);
    return octets ? isPrivateIpv4Octets(octets) : true;
  }
  const mappedHex = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    return isPrivateIpv4Octets([(hi >>> 8) & 0xff, hi & 0xff, (lo >>> 8) & 0xff, lo & 0xff]);
  }
  if (clean.startsWith('::ffff:')) return true;
  return false;
}

export function isSafePublicUrl(rawUrl: string): { valid: boolean; error?: string; cleanUrl?: string } {
  try {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      return { valid: false, error: 'Website URL is required.' };
    }
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(candidate);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return { valid: false, error: 'Security Policy: Only HTTP and HTTPS protocols are permitted.' };
    }
    if (u.username || u.password) {
      return { valid: false, error: 'Security Policy: Embedded URL credentials are not permitted.' };
    }

    const host = u.hostname.toLowerCase().replace(/\.$/, '');
    if (
      !host ||
      BLOCKED_DOCKER_HOSTS.has(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return { valid: false, error: 'Security Policy: Internal, loopback, or private hostnames cannot be added as campus links.' };
    }

    if (host.startsWith('[') || host.includes(':')) {
      if (isPrivateIpv6(host) || !net.isIPv6(host.replace(/^\[|\]$/g, ''))) {
        return { valid: false, error: 'Security Policy: Private or invalid IPv6 targets are blocked.' };
      }
      return { valid: true, cleanUrl: u.toString() };
    }

    const ipv4Octets = parseIpv4Number(host);
    if (ipv4Octets) {
      if (isPrivateIpv4Octets(ipv4Octets)) {
        return { valid: false, error: 'Security Policy: Private, loopback, or link-local IP addresses are blocked.' };
      }
      return { valid: true, cleanUrl: u.toString() };
    }

    if (!host.includes('.')) {
      return { valid: false, error: 'Security Policy: Unqualified single-label internal hostnames are not allowed.' };
    }

    return { valid: true, cleanUrl: u.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL syntax.' };
  }
}

export function safeEvaluateArithmetic(rawExpr: string): number | null {
  const expr = String(rawExpr || '').trim();
  if (!expr || expr.length > 128 || !/^[\d\s+\-*/().]+$/.test(expr) || !/[+\-*/]/.test(expr)) {
    return null;
  }

  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    const numMatch = expr.slice(i).match(/^\d+(?:\.\d+)?/);
    if (!numMatch) return null;
    tokens.push(numMatch[0]);
    i += numMatch[0].length;
  }

  let pos = 0;
  let depth = 0;

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    if (++depth > 64) return null;
    try {
      if (pos >= tokens.length) return null;
      const tok = tokens[pos];
      if (tok === '+' || tok === '-') {
        pos++;
        const inner = parseFactor();
        return inner === null ? null : tok === '-' ? -inner : inner;
      }
      if (tok === '(') {
        pos++;
        const val = parseExpression();
        if (val === null || tokens[pos] !== ')') return null;
        pos++;
        return val;
      }
      if (/^\d+(?:\.\d+)?$/.test(tok)) {
        pos++;
        const num = Number(tok);
        return Number.isFinite(num) ? num : null;
      }
      return null;
    } finally {
      depth--;
    }
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export { DANGEROUS_UPLOAD_EXTENSIONS } from './pinValidation';

export function sanitizeFilename(rawName: string): string {
  const normalized = String(rawName || '').replace(/\0/g, '').trim();
  const baseOnly = normalized.split(/[\\/]+/).pop() || normalized;
  const cleaned = baseOnly
    .replace(/[\x00-\x1f\x7f/\\<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 180);
  return cleaned || 'vault_file';
}

export function containsEmbeddedMarkupOrScript(buffer: Buffer): string | null {
  const sample = buffer.subarray(0, Math.min(65536, buffer.length)).toString('utf-8');
  if (/^\s*<\?php/i.test(sample) || /^#!\s*\/(?:usr\/)?bin/i.test(sample)) {
    return 'Server/Shell script header detected';
  }
  if (/<script[\s>]/i.test(sample) || /<!doctype\s+html/i.test(sample) || /<html[\s>]/i.test(sample) || /<svg[\s>]/i.test(sample)) {
    return 'Embedded HTML/SVG/Script markup detected';
  }
  return null;
}
