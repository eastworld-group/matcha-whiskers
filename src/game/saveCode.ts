/** A saved game as text, to copy to another phone. The day that is running stays behind: it starts over there. */
export function toCode(_kept: object): string {
  return '';
}

/** The saved game in this text, or null when something is missing or was changed. */
export function fromCode(_text: string): object | null {
  return null;
}
