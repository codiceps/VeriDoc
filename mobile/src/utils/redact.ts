const JWT_PATTERN = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;

/** Masker untuk nilai token tunggal, mis. `eyJhbGciOi...` -> `eyJhbG...abcd (len 240)`. */
export function redactToken(value?: string | null): string {
  if (!value) return '(kosong)';
  if (value.length <= 12) return `*** (len ${value.length})`;
  return `${value.slice(0, 6)}...${value.slice(-4)} (len ${value.length})`;
}

/** Ganti semua JWT yang muncul di teks bebas (mis. body respons) dengan placeholder. */
export function redactTokensInText(text: string): string {
  return text.replace(JWT_PATTERN, '<JWT_REDACTED>');
}
