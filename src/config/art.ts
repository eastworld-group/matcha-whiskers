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
  lantern: { x: 0.5, y: 0 },
  'yuzu-wait': { x: 0.5, y: 1 },
  'yuzu-happy': { x: 0.5, y: 1 },
  'anko-wait': { x: 0.5, y: 1 },
  'anko-happy': { x: 0.5, y: 1 },
  'kabocha-wait': { x: 0.5, y: 1 },
  'kabocha-happy': { x: 0.5, y: 1 },
  'ohagi-wait': { x: 0.5, y: 1 },
  'ohagi-happy': { x: 0.5, y: 1 },
  // Guests on their feet, on their way to a table or home.
  'kasa-walk': { x: 0.5, y: 0.985 },
  'mochi-walk': { x: 0.5, y: 0.985 },
  'kuri-walk': { x: 0.5, y: 0.985 },
  'goma-walk': { x: 0.5, y: 0.985 },
  'postie-walk': { x: 0.5, y: 0.985 },
  'yuzu-walk': { x: 0.5, y: 0.985 },
  'anko-walk': { x: 0.5, y: 0.985 },
  'kabocha-walk': { x: 0.5, y: 0.985 },
  'ohagi-walk': { x: 0.5, y: 0.985 },
  // Chasen at work. The tray is always in the same place, so cups can ride on it.
  'chasen-stand': { x: 0.5, y: 1 },
  'chasen-walk-1': { x: 0.5, y: 1 },
  'chasen-walk-2': { x: 0.5, y: 1 },
  /** Turning round, the steps in between, and what he does when it is quiet. */
  'chasen-turn': { x: 0.5, y: 1 },
  'chasen-front': { x: 0.5, y: 1 },
  'chasen-walk-3': { x: 0.5, y: 1 },
  'chasen-walk-4': { x: 0.5, y: 1 },
  'chasen-give': { x: 0.5, y: 1 },
  'chasen-cheer': { x: 0.5, y: 1 },
  'chasen-wash': { x: 0.5, y: 1 },
  'chasen-yawn': { x: 0.5, y: 1 },
  /** His tail, behind all the pictures above. The anchor is its root. */
  'chasen-tail-up': { x: 0.889, y: 0.86 },
  // The kitten peeks over an edge: the bottom of the picture is that edge.
  'kitten-sneak': { x: 0.5, y: 1 },
  'kitten-caught': { x: 0.5, y: 1 },
  'kitten-run': { x: 0.5, y: 1 },
  // The terrace. A table's anchor is the middle of its feet.
  table: { x: 0.5, y: 1 },
  'cushion-flat': { x: 0.5, y: 0.5 },
  dishes: { x: 0.5, y: 1 },
  // Food and kitchen.
  grill: { x: 0.5, y: 0.5 },
  'dango-raw': { x: 0.5, y: 0.5 },
  'dango-golden': { x: 0.5, y: 0.5 },
  milk: { x: 0.5, y: 0.5 },
  ice: { x: 0.5, y: 0.5 },
  'ice-cube': { x: 0.5, y: 0.5 },
  soda: { x: 0.5, y: 0.5 },
  latte: { x: 0.5, y: 1 },
  iced: { x: 0.5, y: 1 },
  float: { x: 0.5, y: 1 },
  'cake-slice': { x: 0.5, y: 1 },
  /** The cake stand with 3, 2, 1 and no slices left. */
  'cake-3': { x: 0.5, y: 1 },
  'cake-2': { x: 0.5, y: 1 },
  'cake-1': { x: 0.5, y: 1 },
  'cake-0': { x: 0.5, y: 1 },
  tray: { x: 0.5, y: 0.5 },
  'paw-button': { x: 0.5, y: 0.5 },
  // Truck parts in the shop.
  tyres: { x: 0.5, y: 0.5 },
  chimney: { x: 0.5, y: 0.5 },
  icebox: { x: 0.5, y: 0.5 },
  yoke: { x: 0.5, y: 0.5 },
  /** The truck as it grows. All stand on the same ground line. */
  'rig-1': { x: 0.5, y: 1 },
  'rig-2': { x: 0.5, y: 1 },
  'rig-3': { x: 0.5, y: 1 },
  'rig-4': { x: 0.5, y: 1 },
  /** What the truck looks out on, and the open hatch around it. */
  'bg-hills': { x: 0.5, y: 0 },
  'bg-tokyo': { x: 0.5, y: 0 },
  hatch: { x: 0.5, y: 0 },
  /** The curtain in three loose pieces. The anchor is the rod it hangs from. */
  'curtain-1': { x: 0.5, y: 0.16 },
  'curtain-2': { x: 0.5, y: 0.16 },
  'curtain-3': { x: 0.5, y: 0.16 },
  // Eyes closed, exactly on top of the open ones.
  'kasa-wait-blink': { x: 0.5, y: 1 },
  'kuri-wait-blink': { x: 0.5, y: 1 },
  'goma-wait-blink': { x: 0.5, y: 1 },
  'yuzu-wait-blink': { x: 0.5, y: 1 },
  'kabocha-wait-blink': { x: 0.5, y: 1 },
  'ohagi-wait-blink': { x: 0.5, y: 1 },
  'soba-wait-blink': { x: 0.5, y: 1 },
  'anko-wait-blink': { x: 0.5, y: 1 },
  'sumi-wait-blink': { x: 0.5, y: 1 },
  'chasen-stand-blink': { x: 0.5, y: 1 },
  /** Full portrait picture for the opening story. */
  'story-truck': { x: 0.5, y: 0.5 },
} as const;

export type ArtName = keyof typeof ART;
