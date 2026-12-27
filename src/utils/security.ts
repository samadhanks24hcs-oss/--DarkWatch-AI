/**
 * Security utilities for DarkWatch AI.
 * Handles email masking, secret redaction, Web Crypto demo password hashing
 * (with non-secure HTTP fallback), CSV formula-injection neutralization, and safe downloads.
 */

const SENSITIVE_KEY_PATTERN =
  /^(password|passwd|pwd|secret|token|auth_?token|api_?key|access_?token|refresh_?token|private_?key|hash|salt|credential|ssn|credit_?card)$/i;

/**
 * Masks an email address so sensitive local-part characters are never displayed.
 * Example: "sarah.connor@example.com" -> "s******@example.com"
 */
export function maskEmail(rawEmail: string): string {
  const cleaned = rawEmail.trim();
  const atIndex = cleaned.indexOf('@');
  if (atIndex <= 0 || atIndex === cleaned.length - 1) {
    return '***@unknown.example';
  }
  const localPart = cleaned.slice(0, atIndex);
  const domainPart = cleaned.slice(atIndex + 1).toLowerCase();
  if (localPart.includes('***')) {
    return `${localPart}@${domainPart}`;
  }
  const firstChar = localPart.charAt(0);
  const maskLength = Math.max(4, Math.min(8, localPart.length - 1));
  return `${firstChar}${'*'.repeat(maskLength)}@${domainPart}`;
}

/**
 * Redacts potential passwords, bearer tokens, or raw API key strings inside free text.
 */
export function redactSensitiveText(text: string): string {
  return text
    .replace(/\b(password|passwd|pwd|token|secret|api_key)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .replace(/\bBearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})\b/g, '[REDACTED_SECRET]');
}

/**
 * Removes sensitive credential keys from imported JSON/CSV objects.
 * Optionally returns the list of stripped key names for user transparency.
 */
export function stripSensitiveFields(
  obj: Record<string, unknown>,
  onStripped?: (key: string) => void
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEY_PATTERN.test(key.trim())) {
      onStripped?.(key.trim());
      continue;
    }
    if (typeof value === 'string') {
      sanitized[key] = redactSensitiveText(value);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

/**
 * Generates a random salt string (hex). Uses CSPRNG when available.
 */
export function generateSalt(byteLength = 16): string {
  const buffer = new Uint8Array(byteLength);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buffer);
  } else {
    for (let i = 0; i < byteLength; i++) {
      buffer[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(buffer)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Compact fallback hash strictly for non-HTTPS LAN preview contexts where crypto.subtle is unavailable.
 */
function fallbackHashHex(input: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Hashes a password with a salt using Web Crypto SHA-256 (for local demo auth only).
 * Falls back safely if opened over insecure plain HTTP where crypto.subtle is undefined.
 * Never stores plaintext passwords in LocalStorage.
 */
export async function hashPasswordDemo(password: string, salt: string): Promise<string> {
  const combined = `${salt}::${password}::darkwatch-local-demo`;
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const encoder = new TextEncoder();
    const data = encoder.encode(combined);
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHashHex(combined);
}

/**
 * Constant-time-like string comparison for demo hash verification.
 */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * Neutralizes CSV formula injection (cells starting with optional whitespace + =, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: unknown): string {
  let str = value == null ? '' : String(value);
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a CSV string from headers and rows.
 */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

/**
 * Triggers a safe browser file download from in-memory content.
 */
export function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates a unique prefixed ID (e.g., "THR-A1B2C3D4").
 */
export function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${random}`;
}

/**
 * Validates and extracts a clean domain string.
 */
export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .trim();
}

/**
 * Validates YYYY-MM-DD date string or returns null.
 */
export function normalizeIsoDate(input: string): string | null {
  const trimmed = input.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : trimmed;
}

/**
 * Formats an ISO date or timestamp into a concise readable string.
 */
export function formatDate(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}
