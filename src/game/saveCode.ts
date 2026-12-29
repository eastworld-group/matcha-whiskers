const PREFIX = 'MW2.';
export const CODE_LIMIT = 200_000;
// The most JSON that could fit in an MW1 code.
const OUTPUT_LIMIT = 150_000;
const CHECK_LENGTH = 8;

/** A small FNV-1a checksum of the letters, including the very last one. */
function check(letters: string): string {
  let sum = 0x811c9dc5;
  for (let i = 0; i < letters.length; i++) sum = Math.imul(sum ^ letters.charCodeAt(i), 0x01000193);
  return (sum >>> 0).toString(16).padStart(CHECK_LENGTH, '0');
}

// This order belongs to MW2 forever, independent of changes to the road and menu.
// Each common piece of JSON takes one byte. Other names travel as written.
const pieces = [
  ...(`day road tale evening told coins tonight earned seals have foam hearts foamOf heartsOf best upgrades gold friends
    garden plant learned made feats guests rewards unread line retell untold joins silky
    tyres grill soba cake icebox soda sumi yoke iron longTruck stove berry teaJar honey kiku drum ube sugar sail mill
    lemons pon chestnuts lamps couple whisk kettle sieve trays grillUp ironUp cakeUp bowls dangoTaste cakeTaste
    taiyakiTaste cushions tables lights flowers chime shoes sobaSkill sumiSkill kikuSkill ponSkill kitty footbath gameSkill`)
    .split(/\s+/).map((key) => `"${key}":`),
  ...Array.from({ length: 56 }, (_, i) => `"${i + 1}":`),
  ...'usucha latte iced float strawberry honey hojicha ube sugar sesame lemon chestnut honeylemon dango cake taiyaki'
    .split(' ').map((item) => `"${item}"`),
  '0,', '1,', '2,', '3,',
];
// JSON.stringify never emits raw control bytes. Reserve zero for escaping non-ASCII UTF-8 bytes.
const tokens = new Map(pieces.map((piece, i) => [piece, String.fromCharCode(i < 31 ? i + 1 : i - 31 + 128)]));

function pack(json: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(json)) binary += String.fromCharCode(byte);
  return binary.replace(/"[\w-]+":?|[0-3],|[\x80-\xff]/g, (part) =>
    part.length === 1 ? '\0' + part : tokens.get(part) ?? part);
}

function unpack(binary: string): string | null {
  let out = '';
  for (let i = 0; i < binary.length; i++) {
    const byte = binary.charCodeAt(i);
    if (byte === 0) {
      if (++i === binary.length || binary.charCodeAt(i) < 128) return null;
      out += binary[i];
    } else if (byte < 32 || byte >= 128) {
      const piece = pieces[byte < 32 ? byte - 1 : byte - 128 + 31];
      if (!piece) return null;
      out += piece;
    } else out += binary[i];
    if (out.length > OUTPUT_LIMIT) return null;
  }
  return out;
}

/** A running day starts again in the copy. The game on this phone stays where it is. */
export function toCode(kept: object): string {
  const { now: _, saves: __, by: ___, ...game } = kept as Record<string, unknown>;
  const letters = btoa(pack(JSON.stringify(game))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const code = PREFIX + letters;
  return code + check(code);
}

/** The saved game in this text, or null when something is missing or was changed. */
export function fromCode(text: string): object | null {
  try {
    if (text.length > CODE_LIMIT || new TextEncoder().encode(text).length > CODE_LIMIT) return null;
    const code = text.replace(/[\s"'‘’“”]/g, '');
    const legacy = code.startsWith('MW1.');
    if (!legacy && !code.startsWith(PREFIX)) return null;
    const letters = code.slice(PREFIX.length, -CHECK_LENGTH);
    if (!/^[A-Za-z0-9_-]+$/.test(letters) || check(legacy ? letters : PREFIX + letters) !== code.slice(-CHECK_LENGTH)) return null;
    const data = atob(letters.replace(/-/g, '+').replace(/_/g, '/'));
    const binary = legacy ? data : unpack(data);
    if (!binary) return null;
    const bytes = Uint8Array.from(binary, (letter) => letter.charCodeAt(0));
    const game = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!game || !Number.isSafeInteger(game.day) || game.day < 1 || 'now' in game) return null;
    for (const key of ['coins', 'told', 'road', 'tale']) if (key in game && !Number.isFinite(game[key])) return null;
    for (const key of ['gold', 'garden', 'learned', 'rewards']) if (key in game && !Array.isArray(game[key])) return null;
    for (const key of ['best', 'upgrades', 'friends', 'made', 'feats']) {
      const values = game[key];
      if (key in game && (!values || typeof values !== 'object' || Array.isArray(values) || !Object.values(values).every(Number.isFinite))) return null;
    }
    return game;
  } catch {
    return null;
  }
}
