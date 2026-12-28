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
  // The other step, and a sip from the bowl.
  'kasa-step': { x: 0.5, y: 0.985 },
  'kasa-sip': { x: 0.5, y: 1 },
  'mochi-step': { x: 0.5, y: 0.985 },
  'mochi-sip': { x: 0.5, y: 1 },
  'kuri-step': { x: 0.5, y: 0.985 },
  'kuri-sip': { x: 0.5, y: 1 },
  'goma-step': { x: 0.5, y: 0.985 },
  'goma-sip': { x: 0.5, y: 1 },
  'postie-step': { x: 0.5, y: 0.985 },
  'postie-sip': { x: 0.5, y: 1 },
  'yuzu-step': { x: 0.5, y: 0.985 },
  'yuzu-sip': { x: 0.5, y: 1 },
  'anko-step': { x: 0.5, y: 0.985 },
  'anko-sip': { x: 0.5, y: 1 },
  'kabocha-step': { x: 0.5, y: 0.985 },
  'kabocha-sip': { x: 0.5, y: 1 },
  'ohagi-step': { x: 0.5, y: 0.985 },
  'ohagi-sip': { x: 0.5, y: 1 },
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
  berry: { x: 0.5, y: 0.5 },
  'berry-one': { x: 0.5, y: 0.5 },
  latte: { x: 0.5, y: 1 },
  iced: { x: 0.5, y: 1 },
  float: { x: 0.5, y: 1 },
  strawberry: { x: 0.5, y: 1 },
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
  'rig-5': { x: 0.5, y: 1 },
  'rig-6': { x: 0.5, y: 1 },
  'rig-7': { x: 0.5, y: 1 },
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
  /** The opening: layers on one canvas, and loose pieces. */
  'intro-back': { x: 0.5, y: 0.5 },
  'intro-truck': { x: 0.5, y: 0.5 },
  'intro-two-asleep': { x: 0.5, y: 0.5 },
  'intro-two-awake': { x: 0.5, y: 0.5 },
  'intro-cloth': { x: 0.5, y: 0.5 },
  'intro-cloth-fly': { x: 0.5, y: 0.5 },
  'intro-inside': { x: 0.5, y: 0.5 },
  'intro-shutter': { x: 0.5, y: 0.5 },
  'intro-nose': { x: 0.5, y: 0.5 },
  /** One painting for each moment of the story. */
  'story-photo': { x: 0.5, y: 0.5 },
  'story-rain': { x: 0.5, y: 0.5 },
  'story-spill': { x: 0.5, y: 0.5 },
  'story-promise': { x: 0.5, y: 0.5 },
  'story-goodbye': { x: 0.5, y: 0.5 },
  'story-tokyo': { x: 0.5, y: 0.5 },
  'story-stall': { x: 0.5, y: 0.5 },
  'story-letter': { x: 0.5, y: 0.5 },
  'story-reunion': { x: 0.5, y: 0.5 },
  'story-bowls': { x: 0.5, y: 0.5 },
  // Cats who only speak in the story, framed like the guests.
  'chasen-chat-idle': { x: 0.5, y: 1 },
  'chasen-chat-idle-blink': { x: 0.5, y: 1 },
  'chasen-chat-happy': { x: 0.5, y: 1 },
  'chasen-chat-sad': { x: 0.5, y: 1 },
  'grandma-idle': { x: 0.5, y: 1 },
  'grandma-idle-blink': { x: 0.5, y: 1 },
  'grandma-happy': { x: 0.5, y: 1 },
  'grandma-sad': { x: 0.5, y: 1 },
  'tetsu-idle': { x: 0.5, y: 1 },
  'tetsu-idle-blink': { x: 0.5, y: 1 },
  'tetsu-happy': { x: 0.5, y: 1 },
  // Guests of the tour through Japan.
  'yuki-wait': { x: 0.5, y: 1 },
  'yuki-wait-blink': { x: 0.5, y: 1 },
  'yuki-happy': { x: 0.5, y: 1 },
  'yuki-sip': { x: 0.5, y: 1 },
  'yuki-walk': { x: 0.5, y: 0.985 },
  'yuki-step': { x: 0.5, y: 0.985 },
  'kumo-wait': { x: 0.5, y: 1 },
  'kumo-wait-blink': { x: 0.5, y: 1 },
  'kumo-happy': { x: 0.5, y: 1 },
  'kumo-sip': { x: 0.5, y: 1 },
  'kumo-walk': { x: 0.5, y: 0.985 },
  'kumo-step': { x: 0.5, y: 0.985 },
  'sakura-wait': { x: 0.5, y: 1 },
  'sakura-wait-blink': { x: 0.5, y: 1 },
  'sakura-happy': { x: 0.5, y: 1 },
  'sakura-sip': { x: 0.5, y: 1 },
  'sakura-walk': { x: 0.5, y: 0.985 },
  'sakura-step': { x: 0.5, y: 0.985 },
  'tako-wait': { x: 0.5, y: 1 },
  'tako-wait-blink': { x: 0.5, y: 1 },
  'tako-happy': { x: 0.5, y: 1 },
  'tako-sip': { x: 0.5, y: 1 },
  'tako-walk': { x: 0.5, y: 0.985 },
  'tako-step': { x: 0.5, y: 0.985 },
  'bg-hokkaido': { x: 0.5, y: 0 },
  'bg-fuji': { x: 0.5, y: 0 },
  'bg-fuji-fog': { x: 0.5, y: 0 },
  'bg-kyoto': { x: 0.5, y: 0 },
  'bg-osaka': { x: 0.5, y: 0 },
  stove: { x: 0.5, y: 0.5 },
  'tea-jar': { x: 0.5, y: 0.5 },
  drum: { x: 0.5, y: 0.5 },
  'take-idle': { x: 0.5, y: 1 },
  'take-idle-blink': { x: 0.5, y: 1 },
  'take-happy': { x: 0.5, y: 1 },
  'story-map': { x: 0.5, y: 0.5 },
  'story-snow': { x: 0.5, y: 0.5 },
  'story-lodge': { x: 0.5, y: 0.5 },
  'story-carver': { x: 0.5, y: 0.5 },
  'story-whisk': { x: 0.5, y: 0.5 },
  'story-festival': { x: 0.5, y: 0.5 },
  'story-together': { x: 0.5, y: 0.5 },
  'story-note': { x: 0.5, y: 0.5 },
  'story-ferry': { x: 0.5, y: 0.5 },
  'story-storm': { x: 0.5, y: 0.5 },
  'story-warm': { x: 0.5, y: 0.5 },
  'story-friends': { x: 0.5, y: 0.5 },
  'story-song': { x: 0.5, y: 0.5 },
  'story-newphoto': { x: 0.5, y: 0.5 },
  'story-fog': { x: 0.5, y: 0.5 },
  'story-sunrise': { x: 0.5, y: 0.5 },
  'story-teahouse': { x: 0.5, y: 0.5 },
  'story-dance': { x: 0.5, y: 0.5 },
} as const;

export type ArtName = keyof typeof ART;

/**
 * How wide the heads are painted, in pixels without whiskers: sitting, and on their feet.
 * Everybody is sized by the head, so a cat painted with less body is not a bigger cat. See `evenHead`.
 */
export const HEADS: Readonly<Partial<Record<string, readonly [number, number]>>> = {
  kasa: [447, 336], mochi: [552, 322], kuri: [468, 325], goma: [467, 322], postie: [504, 341], yuzu: [526, 353], anko: [439, 322],
  kabocha: [473, 351], ohagi: [542, 320], yuki: [441, 336], kumo: [445, 321], sakura: [449, 340], tako: [447, 339],
};
/** The head everybody is brought to, for the same two poses. */
const EVEN = [447, 335] as const;

/** How tall a cat stands whose head is as big as when it sits with height 1. The pictures are 560 and 520 high. */
export const STANDS = EVEN[0] / 560 / (EVEN[1] / 520);

/** How much bigger or smaller a guest has to be drawn so that all heads are alike. */
export function evenHead(guest: string, standing = false): number {
  const pose = standing ? 1 : 0;
  const head = HEADS[guest]?.[pose];
  return head ? EVEN[pose] / head : 1;
}
