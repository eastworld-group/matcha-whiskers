const PREFIX = 'MW1.';
const LIMIT = 200_000;
const CHECK_LENGTH = 8;

/** A small FNV-1a checksum of the letters, including the very last one. */
function check(letters: string): string {
  let sum = 0x811c9dc5;
  for (let i = 0; i < letters.length; i++) sum = Math.imul(sum ^ letters.charCodeAt(i), 0x01000193);
  return (sum >>> 0).toString(16).padStart(CHECK_LENGTH, '0');
}

/** A saved game as text, to copy to another phone. The day that is running stays behind: it starts over there. */
export function toCode(kept: object): string {
  const { now: _, saves: __, by: ___, ...game } = kept as Record<string, unknown>;
  const bytes = new TextEncoder().encode(JSON.stringify(game));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const letters = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return PREFIX + letters + check(letters);
}

/** The saved game in this text, or null when something is missing or was changed. */
export function fromCode(text: string): object | null {
  try {
    if (text.length > LIMIT || new TextEncoder().encode(text).length > LIMIT) return null;
    const code = text.replace(/[\s"'‘’“”]/g, '');
    if (!code.startsWith(PREFIX)) return null;
    const letters = code.slice(PREFIX.length, -CHECK_LENGTH);
    if (!/^[A-Za-z0-9_-]+$/.test(letters) || check(letters) !== code.slice(-CHECK_LENGTH)) return null;
    const binary = atob(letters.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (letter) => letter.charCodeAt(0));
    const game: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!game || typeof game !== 'object' || Array.isArray(game) || !('day' in game) || !Number.isFinite(game.day)) return null;
    return game;
  } catch {
    return null;
  }
}
