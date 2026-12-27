/**
 * Every painted picture in the game. Files are `assets/game/<name>.png`, transparent and trimmed.
 * `x` and `y` say which point of the picture is its anchor, as shares of width and height.
 */
export const ART = {
  // Guests behind the counter: head, chest and two paws. The bottom edge is the counter top.
  'kasa-wait': { x: 0.5, y: 1 },
  'kasa-happy': { x: 0.5, y: 1 },
  'mochi-wait': { x: 0.5, y: 1 },
  'mochi-happy': { x: 0.5, y: 1 },
  // Kuri and Goma are ginger tabby twins.
  'kuri-wait': { x: 0.5, y: 1 },
  'kuri-happy': { x: 0.5, y: 1 },
  'goma-wait': { x: 0.5, y: 1 },
  'goma-happy': { x: 0.5, y: 1 },
  'postie-wait': { x: 0.5, y: 1 },
  'postie-happy': { x: 0.5, y: 1 },
  // Cats for hire, framed like the guests.
  'soba-wait': { x: 0.5, y: 1 },
  'soba-happy': { x: 0.5, y: 1 },
  'sumi-wait': { x: 0.5, y: 1 },
  'sumi-happy': { x: 0.5, y: 1 },
  // Chasen sitting, full body without a tail. All four line up exactly when drawn on top of each other.
  'chasen-idle': { x: 0.5, y: 1 },
  'chasen-blink': { x: 0.5, y: 1 },
  'chasen-happy': { x: 0.5, y: 1 },
  'chasen-sleep': { x: 0.5, y: 1 },
  /** Curls up to the left. The anchor is where it joins the body. */
  'chasen-tail': { x: 0.92, y: 0.9 },
  // Tools, used in the hand and on the buttons.
  sifter: { x: 0.5, y: 0.5 },
  kettle: { x: 0.5, y: 0.5 },
  /** Upright. The anchor is the middle of the tine tips. */
  whisk: { x: 0.5, y: 1 },
  cushion: { x: 0.5, y: 0.5 },
  /** A small bowl of finished matcha. */
  usucha: { x: 0.5, y: 1 },
  coin: { x: 0.5, y: 0.5 },
  /** Hangs from the middle of its top edge. */
  noren: { x: 0.5, y: 0 },
  lantern: { x: 0.5, y: 0 },
  // Grandmother's truck, from found to finished. All three line up.
  'truck-1': { x: 0.5, y: 0.5 },
  'truck-2': { x: 0.5, y: 0.5 },
  'truck-3': { x: 0.5, y: 0.5 },
  /** Full portrait picture for the opening story. */
  'story-wake': { x: 0.5, y: 0.5 },
} as const;

export type ArtName = keyof typeof ART;
