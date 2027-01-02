/**
 * The contract between gameplay and everything that shows or plays it.
 * Gameplay writes this state. Art, effects and sound only read it.
 * Only the lead changes this file.
 */

/** milk: the jug is in the hand and the player draws on the tea with it. */
export type Phase = 'sift' | 'pour' | 'whisk' | 'milk' | 'served';

/** 0 flat, 1 big bubbles, 2 fine foam, 3 silky foam. */
export type FoamStage = 0 | 1 | 2 | 3;

export type StrokeQuality = 'idle' | 'slow' | 'good' | 'wild';

export type Paws = 1 | 2 | 3;

/** Bowl space: (0,0) is the centre of the tea, -1 and 1 are the rim. */
export interface BowlPoint {
  readonly x: number;
  readonly y: number;
}

export interface GameSnapshot {
  readonly phase: Phase;
  /** Matcha sifted, 0 to 1. */
  readonly powder: number;
  /** Water level, 0 to 1. The fill line is TUNING.pour.fillLine. */
  readonly water: number;
  /** Foam built, 0 to 1. Never goes down during a bowl. */
  readonly foam: number;
  readonly foamStage: FoamStage;
  /** Which whisk is in the paw, from 0. Art, effects and sound give each one a character of its own. */
  readonly whiskLevel: number;
  /** Device preference. The same orders, wishes and rewards apply with either control scheme. */
  readonly easyToppings: boolean;
  /** The foam this bowl would have with the whisk from before. Only in the first bowl with a new one, otherwise null. */
  readonly oldFoam: number | null;
  /** Follows the finger while whisking. */
  readonly whisk: BowlPoint;
  readonly whisking: boolean;
  /** Smoothed stroke speed in bowl widths per second. */
  readonly strokeSpeed: number;
  readonly strokeQuality: StrokeQuality;
  /** How even the recent strokes are, 0 to 1. */
  readonly steadiness: number;
  /** Milk poured on the tea, 0 to 1. The jug follows `whisk` while `pouringMilk`. */
  readonly milk: number;
  readonly pouringMilk: boolean;
  /** Ice cubes in the bowl. */
  readonly ice: number;
  /** Soda and a scoop of ice cream are in. */
  readonly fizz: boolean;
  /** Strawberry halves in the bowl. */
  readonly berries: number;
  /** A spoon of honey is in. */
  readonly honey: boolean;
  /** The powder chosen for this bowl is roasted tea from Kyoto. */
  readonly roast: boolean;
  /** Sweet purple yam is in. */
  readonly ube: boolean;
  /** Brown sugar from Okinawa runs down in stripes. */
  readonly sugar: boolean;
  /** Ground black sesame from Kyushu is in. */
  readonly sesame: boolean;
  /** Which sesame seeds are cracked so far, one bit for each of `TUNING.mix.sesame.seeds`. */
  readonly cracked: number;
  /** Juice of a lemon from the island is in. */
  readonly lemon: boolean;
  /** Chestnut cream lies on the foam. Where, is told by `cream` events, one for each dab. */
  readonly chestnut: boolean;
  /** A roof of cream cheese on warm matcha. */
  readonly cheese: boolean;
  /**
   * The apple while it is peeled, else null. `turn`: how far the paw has gone around it, in turns, with its direction (positive is clockwise).
   * `ribbon`: length of the peel that hangs now, 0 to 1 of a whole one. `cut`: ribbons that have already fallen.
   */
  readonly peel: { readonly turn: number; readonly ribbon: number; readonly cut: number } | null;
  /** The first leaves of the year lie on the foam. */
  readonly spring: boolean;
  /** Another cat put the taste in, and not the player. */
  readonly helped: boolean;
  /** How well the water was poured: 0 not yet or far from the line, 1 near it, 2 just right. */
  readonly pour: Pour;
  /** Water levels this far from the fill line are just right. A better kettle makes it wider. */
  readonly band: number;
  /** A hand move over the bowl, including peeling while the tea rests. The finger is at `whisk`. */
  readonly mix: { readonly what: MixId; readonly progress: number; readonly held: boolean; readonly origin?: BowlPoint } | null;
}

/** Each of these has a hand move of its own, see `TUNING.mix`. */
export type MixId = 'honey' | 'ube' | 'soda' | 'berry' | 'sugar' | 'sesame' | 'lemon' | 'chestnut' | 'spring' | 'cheese' | 'apple';
export type Pour = 0 | 1 | 2;
/** What a guest would love to see in chestnut cream: three dots or more, three stripes or more, or one line that comes back to its beginning. */
export type DrawWish = 'dots' | 'stripes' | 'ring';

export interface GameEvents {
  /** First touch of the session. Audio may start from here. */
  firstTouch: undefined;
  sift: { readonly powder: number };
  pourStart: undefined;
  pourEnd: { readonly water: number; readonly nearLine: boolean; /** By a helping cat. */ readonly helped: boolean; readonly pour: Pour };
  /** One change of direction in the zigzag. */
  stroke: { readonly at: BowlPoint; readonly speed: number; readonly quality: StrokeQuality };
  splash: { readonly at: BowlPoint; readonly strength: number };
  foamStage: { readonly stage: FoamStage };
  served: { readonly paws: Paws; readonly foamStage: FoamStage };
  /** The bowl is empty and clean again. */
  replay: undefined;

  /** One dab of milk landed on the tea, in bowl space. */
  milk: { readonly at: BowlPoint };
  /** One dab of chestnut cream landed on the foam, in bowl space. */
  cream: { readonly at: BowlPoint };
  clearCream: undefined;
  /** A cube fell into the bowl. */
  ice: { readonly count: number };
  fizz: undefined;
  /** A strawberry fell into the bowl. */
  berry: { readonly count: number };
  /** One step of a hand move: 0 when it starts, then a few times until 1. */
  mix: { readonly what: MixId; readonly progress: number };
  honey: undefined;
  roast: undefined;
  ube: undefined;
  sugar: undefined;
  sesame: undefined;
  lemon: undefined;
  /** All three shoots are picked. Each one before that is a step of `mix`. */
  spring: undefined;
  /** The piping bag is empty: the drawing is done. */
  chestnut: undefined;
  cheese: undefined;
  /** Pon has brought somebody a glass of lemon water. */
  water: { readonly table: number };
  /** Two guests begin a round of Haru's little game, or it is over. */
  play: { readonly tables: readonly [number, number]; readonly on: boolean };
  /** The first of a couple has a bowl and keeps it closed until the other one has tea, too. */
  holds: { readonly table: number };

  /** A group of friends comes in together, or every one of them has had their tea. */
  rush: { readonly on: boolean; readonly count: number; readonly coins: number };
  /** A ribbon of apple peel came off. `whole`: all of it, in one go. */
  peeled: { readonly whole: boolean };
  /** A strip of paper with a wish that came true hangs on the branch. */
  wish: { readonly table: number; readonly count: number };
  /** A little task in the story: it opens (0), one step further, or done (1). */
  act: { readonly what: ActId; readonly progress: number; readonly piece: number };
  /** Grandma drinks the very first bowl. */
  tasted: undefined;

  /** Another shot of the film at the end is on show. */
  film: { readonly shot: number };
  /** Chasen pressed his paw beside the two old prints on the truck. */
  pawPrint: undefined;
  /** A taste was hung on the menu board, or taken off. */
  stamped: { readonly day: number };
  board: { readonly station: StationId; readonly on: boolean };

  /** The game moved to another screen. */
  screen: { readonly screen: Screen };
  /** Another line of the story is on show. */
  storyLine: { readonly line: number; readonly who: Speaker | null };
  guestArrived: { readonly id: number; readonly guest: GuestId };
  /** A guest left the line and pads to a table. */
  seated: { readonly id: number; readonly table: number };
  /** The guest sits and shows the order. */
  ordered: { readonly id: number; readonly table: number };
  /** A drink was put on a tray for later. */
  parked: { readonly tray: number; readonly item: ItemId };
  /** A drink nobody wants went to the little plant: from the bowl, or from this tray. */
  pouredOut: { readonly tray: number; readonly item: DrinkId };
  /** Something finished is on its way to a guest. `last` when it completes the order. */
  sent: { readonly parcel: Parcel; readonly from: Source; readonly last: boolean };
  /** Chasen took parcels in his paws. */
  pickedUp: { readonly count: number };
  /** Something reached the guest. */
  guestServed: { readonly id: number; readonly table: number; readonly item: ItemId; readonly paws: Paws };
  /** The guest is happy and leaves coins and dishes on the table. */
  guestDone: { readonly id: number; readonly table: number; readonly paws: Paws; readonly coins: number };
  /** A guest's habit was met: a heart in the guest book. */
  heart: { readonly guest: GuestId; readonly table: number; readonly hearts: number };
  /** The player stroked a guest at this table, or a friend in the garden (-1). */
  pet: { readonly table: number };
  /** Something new stands in the tea garden. */
  planted: { readonly piece: GardenId };
  /** Table cleared, coins taken. The next cat in line sits down by itself. */
  collected: { readonly table: number; readonly coins: number };
  /** An extra good thing happened: it lights a lantern. */
  spark: { readonly why: Feat; readonly table: number };
  /** Orders finished quickly after one another, 2 or more. */
  flow: { readonly count: number };
  grill: { readonly stage: GrillStage; readonly slot: number; readonly on: CookerId };
  /** A fresh batch of sweets is on the stand. */
  cake: { readonly slices: number };
  kitten: { readonly stage: KittenStage };
  party: { readonly on: boolean };
  /** The player tried something that has to wait. Show a friendly wiggle, never a scolding. `wrong`: the guest at table `index` ordered another drink. */
  notYet: { readonly what: 'station' | 'paw' | 'tray' | CookerId | 'cake' | 'table' | 'upgrade' | 'out' | 'wrong' | 'mix'; readonly index?: number };
  /** The page that shows how something is made opened or closed. */
  recipe: { readonly item: ItemId | null };
  upgraded: { readonly upgrade: UpgradeId; readonly level: number };
  /** The home page opened, or the day goes on. */
  home: { readonly open: boolean };
  /** The day or the story was stopped for a moment, or goes on. */
  paused: { readonly on: boolean };
  /** The coins of a task were collected. */
  rewarded: { readonly task: string; readonly coins: number };
}

/** board: the player chooses the tastes of the day, after the morning story. film: the end of the whole road. */
export type Screen = 'story' | 'board' | 'service' | 'dayEnd' | 'film';
export type GuestId = 'kasa' | 'mochi' | 'kuri' | 'goma' | 'postie' | 'yuzu' | 'anko' | 'kabocha' | 'ohagi' | 'yuki' | 'kumo' | 'sakura' | 'tako' | 'umi' | 'goya' | 'nami' | 'tsuyu' | 'shika' | 'gen' | 'fuku' | 'minato' | 'kaede' | 'yone' | 'haru' | 'natsu' | 'yama' | 'ringo' | 'sasa' | 'chiyo' | 'mugi'
  | 'momo' | 'tora' | 'sora' | 'ume' | 'nori' | 'suzu' | 'rin' | 'mikan' | 'kai' | 'aoi' | 'fumi' | 'hoshi' | 'tama' | 'kinako' | 'ame' | 'maru' | 'kiri' | 'shio' | 'botan' | 'koi';
export type DrinkId = 'usucha' | 'latte' | 'iced' | 'float' | 'strawberry' | 'honey' | 'hojicha' | 'ube' | 'sugar' | 'sesame' | 'lemon' | 'honeylemon' | 'chestnut' | 'snowcheese' | 'spring';
export type SpecialId = 'ricecake' | 'takoyaki' | 'maplecake' | 'pie' | 'zunda' | 'teadumpling';
export type SweetId = 'dango' | 'cake' | 'taiyaki' | SpecialId;
export type ItemId = DrinkId | SweetId;
export type StationId = 'sifter' | 'kettle' | 'milk' | 'ice' | 'soda' | 'berry' | 'honey' | 'roast' | 'ube' | 'sugar' | 'sesame' | 'lemon' | 'chestnut' | 'cheese' | 'apple' | 'spring';
/** Something hot that toasts sweets: the grill for dango, the iron for taiyaki. */
export type CookerId = 'grill' | 'iron';
/** Where something for a guest comes from. */
export type Source = 'bowl' | 'tray' | CookerId | 'cake';
/** Things done well. The day's third star asks for some of one kind. */
export type Feat = 'heart' | 'silky' | 'flow' | 'golden' | 'art' | 'ice' | 'fizz' | 'berry' | 'honey' | 'roast' | 'ube' | 'sugar' | 'sesame' | 'lemon' | 'chestnut' | 'spring' | 'cheese' | 'special' | 'peel' | 'drawing' | 'pour' | 'pair' | 'kitten' | 'cake' | 'paws';
/** What a guest is like. Each one asks for a slightly different way of serving. */
export type HabitId = 'patient' | 'hurry' | 'nap' | 'twins' | 'encore' | 'sweet' | 'hum' | 'chat' | 'chilly' | 'dreamy' | 'gourmet' | 'cheer' | 'giving' | 'grumpy' | 'impatient' | 'rain' | 'bow' | 'exact' | 'two' | 'first' | 'byHand' | 'late' | 'couple' | 'room' | 'atOnce' | 'other' | 'same';
/** Pieces of the tea house at home, bought in any order. */
export type HouseId = 'porch' | 'noren' | 'eaves' | 'counter' | 'hearth' | 'cherry' | 'sign';
/** Pieces of the tea garden at home, bought in any order, and those of the house in it. */
export type GardenId = HouseId | 'stones' | 'cushion' | 'tea' | 'chime' | 'lantern' | 'fountain' | 'bench' | 'swing' | 'pond' | 'maple' | 'bath' | 'lights';
/** Bought in this order. Each one changes the truck or its crew, and the next day. */
export type PartId = 'tyres' | 'grill' | 'soba' | 'cake' | 'icebox' | 'soda' | 'sumi' | 'yoke' | 'iron' | 'longTruck' | 'stove' | 'berry' | 'teaJar' | 'honey' | 'kiku' | 'drum' | 'ube' | 'sugar' | 'sail' | 'mill' | 'lemons' | 'pon' | 'chestnuts' | 'lamps' | 'couple' | 'bigLight' | 'branch' | 'board';
/** Improvements in any order, with several levels. */
export type ToolId =
  | 'whisk' | 'kettle' | 'sieve' | 'oven' | 'brush' | 'trays' | 'grillUp' | 'ironUp' | 'cakeUp'
  | 'bowls' | 'dangoTaste' | 'cakeTaste' | 'taiyakiTaste'
  | 'cushions' | 'tables' | 'lights' | 'flowers' | 'chime' | 'footbath' | 'street'
  | 'basket' | 'doorbell' | 'ladder' | 'post' | 'glow'
  | 'shoes' | 'sobaSkill' | 'sumiSkill' | 'kikuSkill' | 'ponSkill' | 'gameSkill' | 'kitty';
export type UpgradeId = PartId | ToolId;
export type StopId = 'hills' | 'tokyo' | 'hokkaido' | 'fuji' | 'kyoto' | 'nara' | 'osaka' | 'okinawa' | 'yame' | 'hiroshima' | 'miyajima' | 'nagano' | 'aomori' | 'sendai' | 'uji' | 'hilltop' | 'teahouse' | 'quay' | 'yard';

/**
 * line: at the gate. walking: on the way to the table. waiting: sits and shows the order.
 * eating: has everything and is happy. leaving: pads away, the table stays to be cleared.
 */
export type GuestStage = 'line' | 'walking' | 'waiting' | 'eating' | 'leaving';

/** A place on the terrace, as shares of the view through the window: (0,0) top left, (1,1) the sill at the right. */
export interface Spot {
  readonly u: number;
  readonly v: number;
}

export interface OrderPart {
  readonly item: ItemId;
  /** The guest would love to see this drawn on it. Any other drawing is welcome, too. */
  readonly draw?: DrawWish;
  /** On its way or served. */
  readonly sent: boolean;
  readonly served: boolean;
  /** Where the chestnut cream lies on this foam: x, y, x, y ... in bowl space. Missing in older saves, then the usual picture is shown. */
  readonly cream?: readonly number[];
  /** A whole ribbon of apple peel made a flower for this pie. */
  readonly whole?: true;
}

export interface GuestSnapshot {
  /** Different for every visit. */
  readonly id: number;
  readonly guest: GuestId;
  readonly stage: GuestStage;
  /** How far through a timed stage (walking, eating, leaving), 0 to 1. */
  readonly progress: number;
  /** Place in the line, 0 is the front. -1 when seated. */
  readonly place: number;
  /** Table number, or -1 while in line. */
  readonly table: number;
  /** Steam left above the order, 1 to 0. At 0 the guest still waits, just with a smaller tip. */
  readonly warmth: number;
  readonly order: readonly OrderPart[];
  /** Paws for the drink. 0 until it is sent. */
  readonly paws: 0 | Paws;
  /** Null as long as the player has not met this habit. */
  readonly habit: HabitId | null;
  /** Nodded off. The tea stays as warm as it is. */
  readonly asleep: boolean;
  /** Still choosing, so nobody knows the order yet. */
  readonly thinking: boolean;
  /** The habit was met on this visit. */
  readonly glad: boolean;
  /** Came with a group of friends. */
  readonly friend: boolean;
  /** Has a bowl, and holds it until the other one of the couple has tea, too. Nothing cools meanwhile. */
  readonly holds: boolean;
  /** Will order the same drink once more. */
  readonly more: boolean;
}

export interface TableSnapshot {
  readonly state: 'free' | 'taken' | 'dirty';
  /** Coins lying on a dirty table. They already belong to the player. */
  readonly coins: number;
}

export interface Parcel {
  /** Different for every parcel, so a view can follow it. */
  readonly id: number;
  readonly item: ItemId;
  readonly paws: Paws;
  readonly table: number;
  /** Where the chestnut cream lies on this foam: x, y, x, y ... in bowl space. Missing in older saves, then the usual picture is shown. */
  readonly cream?: readonly number[];
  /** A whole ribbon of apple peel made a flower for this pie. */
  readonly whole?: true;
}

export interface TrayItem {
  readonly id: number;
  readonly item: DrinkId;
  readonly paws: Paws;
  readonly pour: Pour;
  /** Another cat put the taste in. */
  readonly helped?: boolean;
  /** Where the chestnut cream lies on this foam: x, y, x, y ... in bowl space. Missing in older saves, then the usual picture is shown. */
  readonly cream?: readonly number[];
}

export interface WaiterSnapshot extends Spot {
  /** 1 looks right, -1 looks left. */
  readonly facing: 1 | -1;
  readonly walking: boolean;
  readonly carrying: readonly Parcel[];
}

export type GrillStage = 'empty' | 'raw' | 'golden';

/** One place on the grill or in the iron. `progress` runs to golden, `fresh` from 1 to 0 while a quick send earns a spark. */
export interface CookSlot {
  readonly stage: GrillStage;
  readonly progress: number;
  readonly fresh: number;
}

/** sneak: reaching for the grill. caught: the player tapped in time. run: off with a crumb, nobody loses anything. */
export type KittenStage = 'sneak' | 'caught' | 'run';

export type Speaker = 'grandma' | 'chasen' | 'tetsu' | 'take' | 'soba' | 'sumi' | 'kiku' | 'pon' | 'kisha' | GuestId;
export type Mood = 'idle' | 'happy' | 'sad';
/** What the story shows. The first ones play around the truck, the others are painted scenes. */
export type Shot =
  | 'title' | 'cloth' | 'gust' | 'asleep' | 'awake' | 'home' | 'open'
  | 'photo' | 'rain' | 'spill' | 'promise' | 'goodbye' | 'tokyo' | 'stall' | 'letter' | 'reunion' | 'bowls'
  | 'map' | 'snow' | 'snowcheese' | 'lodge' | 'carver' | 'whisk' | 'festival' | 'together' | 'note' | 'ferry'
  | 'storm' | 'warm' | 'friends' | 'song' | 'newphoto'
  | 'ceiling' | 'crossedout' | 'kitchendance' | 'wave'
  | 'fog' | 'sunrise' | 'teahouse' | 'dance'
  | 'river' | 'under' | 'sparkler'
  | 'aboard' | 'over' | 'along' | 'shopping' | 'shelter' | 'wheel' | 'mend' | 'plank' | 'button'
  | 'winter' | 'nighttrain' | 'coin' | 'tin' | 'gold' | 'maples' | 'nara' | 'pillar' | 'goldcup'
  | 'shade' | 'drizzle' | 'towelback' | 'sheet' | 'alone' | 'lend' | 'contest' | 'swap' | 'ribbon' | 'farewell'
  | 'harbour' | 'bag' | 'lemonface' | 'ferrygate' | 'workshop' | 'paddles' | 'mrrp' | 'pier' | 'late' | 'lantern' | 'stand' | 'kept'
  | 'inn' | 'footbath' | 'slippers' | 'stove' | 'basket' | 'guestbook' | 'coldpaws' | 'woodgame' | 'deepsnow' | 'carried' | 'forty' | 'nightstop' | 'wetslippers' | 'blank'
  | 'shed' | 'bones' | 'peel' | 'shoulders' | 'paste' | 'eleven' | 'colours' | 'torn' | 'walk' | 'covered' | 'calling' | 'streamers' | 'wishes' | 'draw' | 'lit'
  | 'rows' | 'basket10' | 'bush' | 'night88' | 'hilltop' | 'rolling' | 'clothagain' | 'shed10' | 'wetagain' | 'gate10' | 'porch10'
  | 'sea' | 'beach' | 'gate' | 'boat' | 'paw' | 'cross' | 'sail' | 'towel';

export interface StoryLine {
  readonly shot: Shot;
  readonly text: string;
  /** Left out: the storyteller. */
  readonly who?: Speaker;
  readonly mood?: Mood;
  /** Only on a chapter page. */
  readonly title?: string;
  /** The player's answer, on a button. */
  readonly answer?: string;
  /** After this line the player makes a bowl for the one who asked. Then the story goes on. */
  readonly bowl?: true;
  /** Before this line goes on, the player does something small with their own paws, right in the picture. Works in the evening, too. */
  readonly act?: ActId;
}

/** `wash` two bowls, `warm` two cups, `whisk` a bowl. No coins, no stars, and nothing can go wrong. */
export type ActId = 'wash' | 'warm' | 'whisk';

/** The little task inside a story line, while it is open. */
export interface ActSnapshot {
  readonly what: ActId;
  /** 0 to 1 over the whole task. */
  readonly progress: number;
  /** Which of the bowls or cups the paw works on, from 0. */
  readonly piece: number;
  readonly held: boolean;
  /** Where the paw is, in bowl space, like `GameSnapshot.whisk`. */
  readonly at: BowlPoint;
  /** Finished: a warm moment, then the story goes on by itself. */
  readonly done: boolean;
}

/** A wish on the board at home. `have` never goes above what is asked for. */
export interface TaskSnapshot {
  readonly id: string;
  readonly have: number;
  readonly count: number;
  /** The coins were collected. */
  readonly got: boolean;
}

/** Everything about the day around the bowl. */
export interface DaySnapshot {
  /** The home page lies over everything, and the day stands still. */
  readonly home: boolean;
  /** The pause page lies over the day or the story, and everything stands still. */
  readonly paused: boolean;
  /** Nobody has played yet: the big button says Start. */
  readonly fresh: boolean;
  /** Most stars of every finished day, by its number. */
  readonly stamps: readonly number[];
  readonly record: Readonly<Partial<Record<number, number>>>;
  /** The board at home: what can be worked on now, in the order of the road. Counted again whenever home opens. */
  readonly tasks: readonly TaskSnapshot[];
  readonly screen: Screen;
  /** From 1. */
  readonly day: number;
  readonly stop: StopId;
  /** The menu board, only on the screen of that name. `chosen` in the order in which they were hung up, at most `most`. `goal` is the third star with this choice. */
  readonly board: { readonly bonus: 'foam' | 'hearts'; readonly choices: readonly StationId[]; readonly chosen: readonly StationId[]; readonly most: number; readonly goal: { readonly feat: Feat; readonly count: number } } | null;
  /** The film at the end, only on the screen of that name. `again`: it is watched once more, from the map. */
  readonly film: { readonly shot: number; readonly again: boolean; readonly pressed?: boolean } | null;
  /** The film was seen or skipped once. From then on the truck wears its new paint, with three paw prints. */
  readonly painted: boolean;
  readonly paint: 0 | 1 | 2;
  /** Line of the story on show, from 0. */
  readonly storyLine: number;
  /** Hana still has to catch up with a player who left home without her. */
  readonly joins: boolean;
  /** The story after the day, not the one before it. */
  readonly ending: boolean;
  readonly bowl: GameSnapshot;
  readonly stations: readonly StationId[];
  readonly tables: readonly TableSnapshot[];
  /** Everybody on the terrace. */
  readonly guests: readonly GuestSnapshot[];
  readonly waiter: WaiterSnapshot;
  /** Parcels on the sill, waiting for Chasen, in order. */
  readonly rail: readonly Parcel[];
  /** Drinks kept for later. Null is a free tray. */
  readonly trays: readonly (TrayItem | null)[];
  /**
   * On a day that asks for two cups in one go: the bowl and this tray fit two different guests, and Chasen has room for both.
   * One tap on the outline sends them together (`DayRun.sendPair`). `tables` is first for the bowl, then for the tray.
   */
  readonly pair: { readonly tray: number; readonly tables: readonly [number, number] } | null;
  /** Null until the truck has a grill, or an iron for taiyaki. */
  readonly grill: readonly CookSlot[] | null;
  readonly iron: readonly CookSlot[] | null;
  /** The sweet on today's stand. Progress runs from 0 to 1 while baking.
   * Flowers count only pieces on the stand, served first. */
  readonly cake: { readonly item: 'cake' | SpecialId; readonly slices: number; readonly most: number; readonly progress: number; readonly flowers: number } | null;
  readonly kitten: { readonly stage: KittenStage; readonly progress: number } | null;
  /** The page that shows how something is made. Time stands still while it is open. `more`: others can be looked at, too. */
  readonly recipe: { readonly item: ItemId; readonly fresh: boolean; readonly more: boolean } | null;
  /** New things of today that were never made before. Whoever orders one waits without the tea getting cold. */
  readonly practice: readonly ItemId[];
  /** The kitten that collects coins, while it is on its way: the table it goes to and how far it got, 0 to 1. */
  readonly helper: { readonly table: number; readonly progress: number } | null;
  /** Pon, while he brings lemon water to somebody who has waited long: the table, and how far he got, 0 to 1. */
  readonly water: { readonly table: number; readonly progress: number } | null;
  /** Haru and Natsu's little game, while it is out: the two tables that play, and how far the round is, 0 to 1. The time at both tables stands still. */
  readonly game: { readonly tables: readonly [number, number]; readonly progress: number } | null;
  /** Strips of paper on the wishing branch today, one for each wish that was met. Null before the truck has one. */
  readonly wishes: { readonly count: number; readonly most: number } | null;
  /** How often the little tea plant got water. It grows with it. */
  readonly plant: number;
  /** Seconds left to confirm pouring a good bowl away. */
  readonly confirmPour: number;
  /** The table the paw button would serve now, or -1. */
  readonly target: number;
  readonly served: number;
  readonly totalGuests: number;
  /** Coins the player owns, coins on the tables included. */
  readonly coins: number;
  /** Coins earned today. */
  readonly earned: number;
  /** The day's little challenge, for the third star. */
  readonly goal: { readonly feat: Feat; readonly count: number; readonly have: number };
  /** For the second star: drinks sent with silky foam. */
  readonly foam: { readonly count: number; readonly have: number };
  /** Hearts of the day. With all three stars, `count` of them turn the stars gold. */
  readonly hearts: { readonly count: number; readonly have: number };
  readonly gold: boolean;
  /** This day was golden before. */
  readonly bestGold: boolean;
  /** Hearts ever earned from each guest. A guest who was never met is missing. */
  readonly friends: Readonly<Partial<Record<GuestId, number>>>;
  readonly garden: Readonly<Partial<Record<GardenId, true>>>;
  readonly gardenOpen: boolean;
  /** Something new to see in the guest book or in the garden. */
  readonly news: { readonly book: boolean; readonly garden: boolean };
  /** Stars of the day so far: everybody fed, enough good foam, the challenge. */
  readonly stars: 0 | Paws;
  /** Most stars earned on this day before, 0 when there is no earlier try. */
  readonly best: 0 | Paws;
  /** Orders finished quickly after one another. */
  readonly flow: number;
  /** Time left to keep the flow, 1 to 0. */
  readonly flowLeft: number;
  /** Lanterns lit, 0 to 5. The fifth starts the party. Null before lanterns are part of the day. */
  readonly lanterns: number | null;
  /** Time left of the party, 1 to 0. */
  readonly party: number;
  /** Friends who came together: how many, and how many of them have had their tea. */
  readonly rush: { readonly count: number; readonly have: number } | null;
  /** The first bowl, in the middle of the story: it is made, and then Grandma drinks it. */
  readonly tasting: 'make' | 'sip' | null;
  /** The player pointed at the table of `target` with a finger, so nobody else gets the bowl. */
  readonly picked: boolean;
  /** What the player does in the story right now. The screen stays `story`. */
  readonly act: ActSnapshot | null;
  /** Is there a next day to open? */
  readonly nextDay: boolean;
  /** The part to buy next, or null when all are fitted or the next one still waits for its story. */
  readonly nextPart: PartId | null;
  /** The part that comes to the shop later, and the evening on which it does. Null while there is one to buy, and after the last. */
  readonly laterPart: { readonly id: PartId; readonly day: number } | null;
  readonly upgrades: Readonly<Record<UpgradeId, number>>;
}

/** Anything drawn or heard. The scene calls update once per frame. */
export interface Presenter<Snapshot = GameSnapshot> {
  update(snapshot: Snapshot, dtMs: number): void;
  destroy(): void;
}
