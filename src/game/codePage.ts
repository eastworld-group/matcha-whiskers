/** The page with a text field for save codes. It is plain HTML, because only that opens the keyboard and the clipboard. */

/** Shows a code to copy. */
export function showCode(_code: string): void {}

/** Asks for a code. Null when the player goes back. `read` tells whether a text is a whole code. */
export function askCode(_read: (text: string) => object | null): Promise<object | null> {
  return Promise.resolve(null);
}
