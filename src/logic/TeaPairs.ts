import { TUNING } from '../config/tuning';

export const PAIRS = 6;

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/** A tea break never spends coins or advances the day. The board stays here when the page closes. */
export class TeaPairs<T> {
  cards: readonly T[] = [];
  readonly found = new Set<T>();
  first = -1;
  second = -1;
  turns = 0;
  peeks = 0;
  private wait = 0;

  deal(choices: readonly T[], random = Math.random): void {
    const unique = [...new Set(choices)];
    if (unique.length < PAIRS) throw new Error('Six pictures needed');
    const faces = shuffle(unique, random).slice(0, PAIRS);
    this.cards = shuffle([...faces, ...faces], random);
    this.first = this.second = -1;
    this.wait = this.turns = this.peeks = 0;
    this.found.clear();
  }

  get complete(): boolean { return this.found.size === PAIRS; }
  get busy(): boolean { return this.wait > 0; }
  get peeking(): boolean { return this.busy && this.second < 0; }

  up(i: number): boolean {
    return this.peeking || this.first === i || this.second === i || this.found.has(this.cards[i]!);
  }

  canTurn(i: number): boolean {
    return !this.busy && Number.isInteger(i) && i >= 0 && i < this.cards.length && !this.up(i);
  }

  turn(i: number): 'first' | 'miss' | 'match' | 'win' | null {
    if (!this.canTurn(i)) return null;
    if (this.first < 0) {
      this.first = i;
      return 'first';
    }
    this.turns++;
    if (this.cards[i] !== this.cards[this.first]) {
      this.second = i;
      this.wait = TUNING.pairs.miss;
      return 'miss';
    }
    this.found.add(this.cards[i]!);
    this.first = -1;
    this.wait = TUNING.pairs.match;
    return this.complete ? 'win' : 'match';
  }

  peek(): boolean {
    if (this.busy || this.complete || !this.cards.length) return false;
    this.peeks++;
    this.wait = TUNING.pairs.peek;
    return true;
  }

  step(dt: number): void {
    if (!this.busy) return;
    this.wait = Math.max(0, this.wait - dt);
    if (!this.busy && this.second >= 0) this.first = this.second = -1;
  }
}
