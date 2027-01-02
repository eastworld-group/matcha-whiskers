import type { GardenId, GuestId, HabitId } from '../shared/types';

/** What a cat says, in a small bubble: when it orders, when it waits for long, when its wish was met, and otherwise. */
export interface Lines {
  readonly hello: readonly string[];
  readonly waits: readonly string[];
  readonly glad: readonly string[];
  readonly fine: readonly string[];
}

const DAY_OFF: Lines = {
  hello: ['I saved us a seat.'], waits: ['Listen to the bell…'],
  glad: ['Warm to my toes!'], fine: ['A little longer…'],
};

export function tableTalk(guest: GuestId, day: number): Lines {
  return guest === 'postie' && day === 78 ? DAY_OFF : GUESTS[guest].says;
}

export interface Regular {
  readonly name: string;
  /** Its character, in a word or two. */
  readonly trait: string;
  readonly says: Lines;
  readonly habit: HabitId;
  /** The habit shows from this day on, so the player meets one new habit at a time. */
  readonly from: number;
  /** The garden piece this cat comes to sit beside once it is a friend. */
  readonly likes: GardenId;
  /** The page in the guest book: what the cat is like, and what earns its heart. */
  readonly about: string;
  readonly wish: string;
  /** Something high on the head: how much further up the order slip hangs, as a share of the cat's height. */
  readonly tall?: number;
  /** Height relative to an ordinary guest. */
  readonly size?: number;
}

/** Who the guests are. A new guest is new data here. What a habit does is decided in `src/logic/DayRun.ts`. */
export const GUESTS: Readonly<Record<GuestId, Regular>> = {
  kasa: {
    name: 'Kasa', habit: 'patient', from: 1, likes: 'tea', about: 'Has all the time in the world', wish: 'Happy with every bowl',
    trait: 'Patient', says: { hello: ['No hurry at all.', 'I like it here.'], waits: ['The clouds are nice.'], glad: ['Worth every minute.'], fine: ['Thank you kindly.'] },
  },
  postie: {
    name: 'Postie', habit: 'hurry', from: 4, likes: 'stones', about: 'Has one more letter to bring', wish: 'Serve while it steams',
    trait: 'Restless', says: { hello: ['One quick tea, please!', 'Three letters to go!'], waits: ['Tick, tock…'], glad: ['Just in time! Thank you!'], fine: ['Off I go!'] },
  },
  mochi: {
    name: 'Mochi', habit: 'nap', from: 3, likes: 'cushion', about: 'Nods off when it takes long', wish: 'Before the nap, or silky foam to wake up to',
    trait: 'Sleepy', says: { hello: ['Mmh… tea, please.', 'Is it morning yet?'], waits: ['Zz… hm? I am awake.'], glad: ['Now I am wide awake!'], fine: ['So cozy… yawn.'] },
  },
  kuri: {
    name: 'Kuri', habit: 'twins', from: 2, likes: 'swing', about: 'Never without Goma', wish: 'Serve the twins together',
    trait: 'Bossy', says: { hello: ['We were first!', 'I order for both.'], waits: ['Goma is hungry!'], glad: ['Ha! Told you, Goma!'], fine: ['Mine was bigger.'] },
  },
  goma: {
    name: 'Goma', habit: 'twins', from: 2, likes: 'swing', about: 'Never without Kuri', wish: 'Serve the twins together',
    trait: 'Shy', says: { hello: ['The same… if I may.', 'Um… hello.'], waits: ['It is all right…'], glad: ['Oh! Together!'], fine: ['Th-thank you.'] },
  },
  ohagi: {
    name: 'Ohagi', habit: 'encore', from: 5, likes: 'chime', about: 'One bowl is never enough', wish: 'Bring the second one warm',
    trait: 'Always hungry', says: { hello: ['Two bowls, please!', 'Something smells good!'], waits: ['My tummy is singing.'], glad: ['Again! Again!'], fine: ['Is there more?'] },
  },
  anko: {
    name: 'Anko', habit: 'sweet', from: 6, likes: 'bench', about: 'Treats first, please', wish: 'Send the treat before the tea',
    trait: 'Playful', says: { hello: ['Treats first!', 'Life is short!'], waits: ['Psst. The treat?'], glad: ['Treat, then tea. Yes!'], fine: ['Hihi, yummy!'] },
  },
  yuzu: {
    name: 'Yuzu', habit: 'hum', from: 7, likes: 'fountain', about: 'Hums, and foam grows faster', wish: 'Silky foam for a song',
    trait: 'Cheerful', says: { hello: ['La la, good day!', 'I have a new song.'], waits: ['Hm-hm-hmm…'], glad: ['That one is a song!'], fine: ['La la la!'] },
  },
  kabocha: {
    name: 'Kabocha', habit: 'chat', from: 8, likes: 'lantern', about: 'Tells stories, so others wait gladly', wish: 'Never serve while alone',
    trait: 'Chatty', says: { hello: ['Have you heard?', 'So, last Tuesday…'], waits: ['Where was I? Ah!'], glad: ['What a crowd! Lovely.'], fine: ['That reminds me…'] },
  },
  yuki: {
    name: 'Yuki', habit: 'chilly', from: 13, likes: 'bath', about: 'Loves snow cheese. Sweets warm her up', wish: 'Serve while it steams',
    trait: 'Gentle', says: { hello: ['Are your paws warm?', 'Brr. Hello, dear.'], waits: ['A bit chilly…'], glad: ['Warm to the tail.'], fine: ['You are kind.'] },
  },
  kumo: {
    name: 'Kumo', habit: 'dreamy', from: 15, likes: 'pond', about: 'Needs a while to choose', wish: 'Serve while it steams',
    trait: 'Dreamy', says: { hello: ['Hm… let me see…', 'Is that a cloud?'], waits: ['…oh. I was away.'], glad: ['Like a warm cloud.'], fine: ['How soft.'] },
  },
  sakura: {
    name: 'Sakura', habit: 'gourmet', from: 17, likes: 'maple', about: 'Knows tea very well', wish: 'Only silky foam',
    trait: 'Picky', says: { hello: ['Only the finest foam.', 'I taste everything.'], waits: ['I can wait for good.'], glad: ['Perfect. Truly.'], fine: ['Hm. Almost.'] },
  },
  tako: {
    name: 'Tako', habit: 'cheer', from: 26, likes: 'lights', about: 'Cheers, and a lantern lights up', wish: 'Cheers for silky foam',
    trait: 'Loud', says: { hello: ['HELLO, everybody!', 'Best tea in town!'], waits: ['I am STILL here!'], glad: ['HOORAY!'], fine: ['Good stuff!'] },
  },
  umi: {
    name: 'Umi', habit: 'giving', from: 29, likes: 'stones', about: 'Gives everything away, also her turn', wish: 'Serve somebody else first',
    trait: 'Generous', says: { hello: ['Serve the others first.', 'I brought you a shell.'], waits: ['No, no, them first.'], glad: ['Now it tastes best.'], fine: ['Have a mango, dear.'] },
  },
  goya: {
    name: 'Goya', habit: 'grumpy', from: 30, likes: 'tea', about: 'Grumbles at everything', wish: 'Water poured just right, to the line',
    trait: 'Grumpy', says: { hello: ['Hmph. Tea. If I must.', 'Too bright here.'], waits: ['Slow. Hmph.'], glad: ['…Hmph. Not bad.'], fine: ['Too wet. Hmph.'] },
  },
  nami: {
    name: 'Nami', habit: 'impatient', from: 31, likes: 'pond', about: 'Everything has to be now', wish: 'Serve while it steams, or stroke her',
    trait: 'Impatient', says: { hello: ['Now? Is it ready now?', 'Me! Me! Me!'], waits: ['How about now?'], glad: ['Yes! Yes! Yes!'], fine: ['Finally! Bye!'] },
  },
  tsuyu: {
    name: 'Tsuyu', habit: 'rain', from: 17, likes: 'chime', about: 'Comes only when it rains', wish: 'Silky foam, in no hurry at all',
    trait: 'Quiet', says: { hello: ['It is always the same rain.', 'I was passing. Slowly.'], waits: ['I like waiting.'], glad: ['It tastes like a Sunday.'], fine: ['The rain says thank you.'] },
  },
  shika: {
    name: 'Shika', habit: 'bow', from: 23, tall: 0.14, likes: 'maple', about: 'Bows first, then orders', wish: 'Bow back: one stroke before the tea',
    trait: 'Polite', says: { hello: ['After you. No, after you!', 'I bow, you bow.'], waits: ['I can bow again.'], glad: ['What lovely manners!'], fine: ['Thank you!'] },
  },
  fuku: {
    name: 'Fuku', habit: 'two', from: 36, likes: 'tea', about: 'Always orders two bowls', wish: 'Both bowls, one soon after the other',
    trait: 'Merry', says: { hello: ['Two, please! Always two.', 'What? Oh. Yes, tea!'], waits: ['Shade makes it sweet.'], glad: ['One for whoever comes next!'], fine: ['Good leaves, good day.'] },
  },
  gen: {
    name: 'Gen', habit: 'exact', from: 37, likes: 'stones', about: 'Silent, but he sees it all', wish: 'To the line, and silky foam',
    trait: 'Silent', says: { hello: ['…', '…Tea.'], waits: ['…'], glad: ['…Good.'], fine: ['…'] },
  },
  minato: {
    name: 'Minato', habit: 'first', from: 43, likes: 'fountain', about: 'Captain of the ferry, never late', wish: 'Serve him in his turn',
    trait: 'Stubborn', says: { hello: ['Ahoy! Tea at four, tea always!', 'Lemon goes in FIRST!'], waits: ['I was here before them.'], glad: ['Right on time!'], fine: ['Ha! Good.'] },
  },
  kaede: {
    name: 'Kaede', habit: 'byHand', from: 45, likes: 'tea', about: 'Carves rice paddles, and opinions', wish: 'Add the flavour with your own paws',
    trait: 'Also stubborn', says: { hello: ['Lemon goes in last.', 'No hurry. I am carving.'], waits: ['Good things take time.'], glad: ['One can feel the paw in it.'], fine: ['Hm. Not bad.'] },
  },
  yone: {
    name: 'Yone', habit: 'late', from: 50, likes: 'bath', about: 'Keeps an inn, and one light on', wish: 'No hurry. Late is just right',
    trait: 'Unhurried', says: { hello: ['You are late. How nice.', 'Take your time, dear.'], waits: ['Lovely, this waiting.'], glad: ['Late. Just right.'], fine: ['So soon already?'] },
  },
  haru: {
    name: 'Haru', habit: 'couple', from: 51, likes: 'bench', about: 'Carves little games for Natsu', wish: 'A bowl for Natsu, too',
    trait: 'Tinkerer', says: { hello: ['Tea for two, please!', 'Do you like games?'], waits: ['Ladies first. No, you. No, you.'], glad: ['Now we can drink!'], fine: ['Shall we play a round?'] },
  },
  natsu: {
    name: 'Natsu', habit: 'couple', from: 51, likes: 'bench', about: 'Says so when a game is boring', wish: 'A bowl for Haru, too',
    trait: 'Honest', says: { hello: ['We are lost. It is nice.', 'He forgot the map.'], waits: ['I wait for him. As always.'], glad: ['Together. Good.'], fine: ['Better than his last game.'] },
  },
  yama: {
    name: 'Yama', habit: 'room', from: 57, size: 4 / 3, likes: 'lantern', about: 'Builds the biggest lantern', wish: 'Clear tables beside him',
    trait: 'Soft-hearted', says: { hello: ['Is there room?', 'Such little cups.'], waits: ['I can wait.'], glad: ['Room for my paws!'], fine: ['Oh, how beautiful.'] },
  },
  ringo: {
    name: 'Ringo', habit: 'atOnce', from: 58, likes: 'lights', about: 'Plays drum, flute and bells', wish: 'Everything at the same time',
    trait: 'Unstoppable', says: { hello: ['A whole crate!', 'Tea and a sweet!'], waits: ['One, two, three!'], glad: ['All at once!'], fine: ['The best in the world!'] },
  },
  sasa: {
    name: 'Sasa', habit: 'other', from: 62, likes: 'chime', about: 'Makes paper from old wishes', wish: 'Not the same as the last one',
    trait: 'Curious', says: { hello: ['And your wish?', 'And yours?'], waits: ['What did they get?'], glad: ['Oh, a new one!'], fine: ['One for me, too!'] },
  },
  chiyo: {
    name: 'Chiyo', habit: 'exact', from: 64, size: 0.9, likes: 'tea', about: 'Counts the nights in song', wish: 'To the line, and silky foam',
    trait: 'Musical', says: { hello: ['Two leaves and a bud!', 'Eighty-six, eighty…'], waits: ['Was that eighty-seven?'], glad: ['Eighty-eight! Just right!'], fine: ['Let us count again.'] },
  },
  mugi: {
    name: 'Mugi', habit: 'same', from: 65, likes: 'bench', about: 'Has eyes only for the grill', wish: 'The same as the last one',
    trait: 'Smitten', says: { hello: ['The same, please!', 'Is Kiku here?'], waits: ['That is my basket!'], glad: ['Just like hers!'], fine: ['Mm. Very… good.'] },
  },
  momo: {
    name: 'Momo', habit: 'patient', from: 9, likes: 'tea', about: 'Makes cups with thumbprints', wish: 'Happy with every bowl',
    trait: 'Potter', says: { hello: ['Is this one of mine?'], waits: ['The glaze has tiny stars.'], glad: ['It fits my paws!'], fine: ['I know that clay.'] },
  },
  tora: {
    name: 'Tora', habit: 'nap', from: 11, likes: 'cushion', about: 'Finishes work at sunrise', wish: 'Before the nap, or silky foam to wake up to',
    trait: 'Night guard', says: { hello: ['My shift just ended.'], waits: ['Just resting one eye.'], glad: ['The sun is up!'], fine: ['Five more minutes…'] },
  },
  sora: {
    name: 'Sora', habit: 'chat', from: 12, likes: 'swing', about: 'Flies kites from the bridge', wish: 'Never serve while alone',
    trait: 'Kite maker', says: { hello: ['Look up! The blue one!'], waits: ['The wind is turning.'], glad: ['We all saw it fly!'], fine: ['Home before rain.'] },
  },
  ume: {
    name: 'Ume', habit: 'hum', from: 17, likes: 'chime', about: 'Tunes the station bells', wish: 'Silky foam for a song',
    trait: 'Whistler', says: { hello: ['Do you hear an A?'], waits: ['Ding, dong, ding…'], glad: ['Perfect pitch!'], fine: ['One note higher.'] },
  },
  nori: {
    name: 'Nori', habit: 'sweet', from: 18, likes: 'bench', about: 'Saves the first bite for luck', wish: 'Send the treat before the tea',
    trait: 'Baker', says: { hello: ['Something sweet first?'], waits: ['Smells like my oven.'], glad: ['A lucky first bite!'], fine: ['Crumbs for later.'] },
  },
  suzu: {
    name: 'Suzuha', habit: 'chilly', from: 20, likes: 'bath', about: 'Knits mittens on cold trains', wish: 'Serve while it steams',
    trait: 'Knitter', says: { hello: ['What size are your paws?'], waits: ['Knit one, purl two.'], glad: ['Warm all the way!'], fine: ['A stitch for you.'] },
  },
  rin: {
    name: 'Rin', habit: 'dreamy', from: 21, likes: 'pond', about: 'Writes one line each morning', wish: 'Serve while it steams',
    trait: 'Poet', says: { hello: ['A word for green…'], waits: ['Moss? Fern? Jade?'], glad: ['A poem in a cup!'], fine: ['One more line.'] },
  },
  mikan: {
    name: 'Mikan', habit: 'gourmet', from: 23, likes: 'maple', about: 'Tastes tea like ripe fruit', wish: 'Only silky foam',
    trait: 'Orchardist', says: { hello: ['A hint of orange?'], waits: ['I smell a blossom.'], glad: ['Just ripe!'], fine: ['A little tart.'] },
  },
  kai: {
    name: 'Kai', habit: 'hurry', from: 24, likes: 'stones', about: 'Races the last train home', wish: 'Serve while it steams',
    trait: 'Cyclist', says: { hello: ['My bike is outside!'], waits: ['Still on time…'], glad: ['I can beat the train!'], fine: ['Time to pedal.'] },
  },
  aoi: {
    name: 'Aoi', habit: 'cheer', from: 27, likes: 'lights', about: 'Puts on shows at dusk', wish: 'Cheers for silky foam',
    trait: 'Puppeteer', says: { hello: ['Front row for you!'], waits: ['Ready, little fox?'], glad: ['A standing ovation!'], fine: ['Curtain down!'] },
  },
  fumi: {
    name: 'Fumi', habit: 'giving', from: 31, likes: 'lantern', about: 'Leaves notes in borrowed books', wish: 'Serve somebody else first',
    trait: 'Bookbinder', says: { hello: ['You go ahead.'], waits: ['One more page.'], glad: ['We can share a story.'], fine: ['A lovely ending.'] },
  },
  hoshi: {
    name: 'Hoshi', habit: 'impatient', from: 32, likes: 'fountain', about: 'Hates to miss a shooting star', wish: 'Serve while it steams, or stroke her',
    trait: 'Stargazer', says: { hello: ['The sky is clear!'], waits: ['Any minute now…'], glad: ['I made a wish!'], fine: ['There it goes!'] },
  },
  tama: {
    name: 'Tama', habit: 'grumpy', from: 37, likes: 'tea', about: 'Measures everything twice', wish: 'Water poured just right, to the line',
    trait: 'Clockmaker', says: { hello: ['Right to the mark.'], waits: ['Tick. Tock.'], glad: ['Exactly right.'], fine: ['Off by a whisker.'] },
  },
  kinako: {
    name: 'Kinako', habit: 'encore', from: 35, likes: 'bench', about: 'Designs a hat with every cup', wish: 'Bring the second one warm',
    trait: 'Milliner', says: { hello: ['Two ideas today!'], waits: ['A brim or a bow?'], glad: ['Two hats it is!'], fine: ['A tiny beret.'] },
  },
  ame: {
    name: 'Ame', habit: 'chat', from: 38, likes: 'pond', about: 'Records the sound of rain', wish: 'Never serve while alone',
    trait: 'Rain watcher', says: { hello: ['Hear that roof?'], waits: ['It was louder in May.'], glad: ['We sound like rain!'], fine: ['A drop on my nose.'] },
  },
  maru: {
    name: 'Maru', habit: 'nap', from: 44, likes: 'swing', about: 'Sleeps through every stop', wish: 'Before the nap, or silky foam to wake up to',
    trait: 'Dreamer', says: { hello: ['Wake me at the pier.'], waits: ['This is my stop… zzz.'], glad: ['I made it!'], fine: ['The next stop, then.'] },
  },
  kiri: {
    name: 'Kiri', habit: 'gourmet', from: 47, likes: 'maple', about: 'Picks leaves before the mist lifts', wish: 'Only silky foam',
    trait: 'Tea grower', says: { hello: ['Just the tender tips.'], waits: ['The dew is drying.'], glad: ['Soft as morning mist.'], fine: ['I taste the hills.'] },
  },
  shio: {
    name: 'Shio', habit: 'patient', from: 50, likes: 'stones', about: 'Collects sea glass at low tide', wish: 'Happy with every bowl',
    trait: 'Beachcomber', says: { hello: ['I found a blue one.'], waits: ['Plenty of time.'], glad: ['Smooth as sea glass!'], fine: ['A shell for you.'] },
  },
  botan: {
    name: 'Botan', habit: 'chilly', from: 51, likes: 'bath', about: 'Brings petals in her pockets', wish: 'Serve while it steams',
    trait: 'Florist', says: { hello: ['Peonies for the truck!'], waits: ['Cold paws, warm heart.'], glad: ['Spring in a bowl!'], fine: ['A petal fell in!'] },
  },
  koi: {
    name: 'Koi', habit: 'hum', from: 57, likes: 'fountain', about: 'Plays for the fish at dusk', wish: 'Silky foam for a song',
    trait: 'Flutist', says: { hello: ['A tune for the pond?'], waits: ['They like the low notes.'], glad: ['Even the fish danced!'], fine: ['A quiet encore.'] },
  },
};

/** The original book followed by neighbours from return trips. */
export const REGULARS = Object.keys(GUESTS) as readonly GuestId[];

/** A friend's little greeting once settled. Direction is in the sign of the strength.
 * Sip delay is in seconds of the meal, so even a quick drink ends on time. */
export interface Manner {
  readonly move: 'blink' | 'peek' | 'doze' | 'nod' | 'sway' | 'spring' | 'tilt';
  readonly strength: number;
  readonly beats: number;
  readonly seconds: number;
  readonly sip: number;
}

export const MANNERS: Readonly<Record<GuestId, Manner>> = {
  kasa:    { move: 'blink',  strength: 0.5,  beats: 2, seconds: 1.55, sip: 0.36 },
  postie:  { move: 'peek',   strength: -1,   beats: 1, seconds: 0.86, sip: 0.04 },
  mochi:   { move: 'doze',   strength: 0.65, beats: 1, seconds: 1.65, sip: 0.55 },
  kuri:    { move: 'nod',    strength: 1,    beats: 2, seconds: 0.96, sip: 0.18 },
  goma:    { move: 'peek',   strength: 0.55, beats: 1, seconds: 1.35, sip: 0.18 },
  ohagi:   { move: 'spring', strength: 0.76, beats: 2, seconds: 0.95, sip: 0.08 },
  anko:    { move: 'tilt',   strength: -1,   beats: 2, seconds: 1.12, sip: 0.42 },
  yuzu:    { move: 'sway',   strength: 0.9,  beats: 2, seconds: 1.64, sip: 0.21 },
  kabocha: { move: 'tilt',   strength: 0.86, beats: 3, seconds: 1.5,  sip: 0.31 },
  yuki:    { move: 'sway',   strength: 0.35, beats: 3, seconds: 0.86, sip: 0.13 },
  kumo:    { move: 'tilt',   strength: -0.8, beats: 1, seconds: 1.92, sip: 0.52 },
  sakura:  { move: 'peek',   strength: 0.9,  beats: 1, seconds: 1.6,  sip: 0.43 },
  tako:    { move: 'spring', strength: 1,    beats: 1, seconds: 0.72, sip: 0.1 },
  umi:     { move: 'sway',   strength: -0.8, beats: 1, seconds: 1.55, sip: 0.45 },
  goya:    { move: 'nod',    strength: -0.8, beats: 1, seconds: 0.72, sip: 0.29 },
  nami:    { move: 'spring', strength: 0.58, beats: 3, seconds: 1.02, sip: 0 },
  tsuyu:   { move: 'sway',   strength: 0.52, beats: 1, seconds: 2,    sip: 0.5 },
  shika:   { move: 'nod',    strength: 1.2,  beats: 1, seconds: 1.42, sip: 0.33 },
  fuku:    { move: 'sway',   strength: -1,   beats: 2, seconds: 1.28, sip: 0.16 },
  gen:     { move: 'nod',    strength: 0.45, beats: 1, seconds: 1.08, sip: 0.4 },
  minato:  { move: 'nod',    strength: -1,   beats: 2, seconds: 1.21, sip: 0.1 },
  kaede:   { move: 'peek',   strength: -0.7, beats: 2, seconds: 1.8,  sip: 0.44 },
  yone:    { move: 'nod',    strength: 0.78, beats: 1, seconds: 1.86, sip: 0.56 },
  haru:    { move: 'tilt',   strength: 1,    beats: 2, seconds: 1.38, sip: 0.28 },
  yama:    { move: 'nod',    strength: 0.38, beats: 1, seconds: 1.95, sip: 0.54 },
  ringo:   { move: 'spring', strength: 0.88, beats: 3, seconds: 1.14, sip: 0.05 },
  sasa:    { move: 'peek',   strength: 0.84, beats: 2, seconds: 1.26, sip: 0.19 },
  chiyo:   { move: 'sway',   strength: 0.46, beats: 3, seconds: 1.85, sip: 0.38 },
  mugi:    { move: 'peek',   strength: -0.95, beats: 2, seconds: 1.25, sip: 0.24 },
  natsu:   { move: 'tilt',   strength: 0.92, beats: 1, seconds: 1.06, sip: 0.28 },
  momo: { move: 'nod', strength: 0.51, beats: 1, seconds: 0.97, sip: 0.08 },
  tora: { move: 'doze', strength: -0.53, beats: 2, seconds: 1.01, sip: 0.12 },
  sora: { move: 'spring', strength: 0.55, beats: 3, seconds: 1.05, sip: 0.16 },
  ume: { move: 'sway', strength: -0.57, beats: 1, seconds: 1.09, sip: 0.20 },
  nori: { move: 'peek', strength: 0.59, beats: 2, seconds: 1.13, sip: 0.24 },
  suzu: { move: 'blink', strength: -0.61, beats: 3, seconds: 1.17, sip: 0.28 },
  rin: { move: 'tilt', strength: 0.63, beats: 1, seconds: 1.21, sip: 0.32 },
  mikan: { move: 'nod', strength: -0.65, beats: 2, seconds: 1.25, sip: 0.36 },
  kai: { move: 'doze', strength: 0.67, beats: 3, seconds: 1.29, sip: 0.40 },
  aoi: { move: 'spring', strength: -0.69, beats: 1, seconds: 1.33, sip: 0.44 },
  fumi: { move: 'sway', strength: 0.71, beats: 2, seconds: 1.37, sip: 0.48 },
  hoshi: { move: 'peek', strength: -0.73, beats: 3, seconds: 1.41, sip: 0.08 },
  tama: { move: 'blink', strength: 0.75, beats: 1, seconds: 1.45, sip: 0.12 },
  kinako: { move: 'tilt', strength: -0.77, beats: 2, seconds: 1.49, sip: 0.16 },
  ame: { move: 'nod', strength: 0.79, beats: 3, seconds: 1.53, sip: 0.20 },
  maru: { move: 'doze', strength: -0.81, beats: 1, seconds: 1.57, sip: 0.24 },
  kiri: { move: 'spring', strength: 0.83, beats: 2, seconds: 1.61, sip: 0.28 },
  shio: { move: 'sway', strength: -0.85, beats: 3, seconds: 1.65, sip: 0.32 },
  botan: { move: 'peek', strength: 0.87, beats: 1, seconds: 1.69, sip: 0.36 },
  koi: { move: 'blink', strength: -0.89, beats: 2, seconds: 1.73, sip: 0.40 },
};
