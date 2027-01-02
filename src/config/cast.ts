import type { DaySnapshot, ItemId, StationId, StopId, UpgradeId } from '../shared/types';
import { ART, isTalking, type ArtName } from './art';
import { CHAPTERS, COMING, CONTEST, DAYS, EXTRAS, FEATS, menuOf, PARTS, RAIN, recipeFor, RIGS, isOnStand, STAND_ART, type DayPlan } from './content';
import { GUESTS, REGULARS } from './guests';
import { hanaOn } from './hana';
import { DRINKS, resolveBoard } from '../logic/board';
import { TASKS } from './tasks';
import { TUNING } from './tuning';

export const NAMES = Object.keys(ART) as ArtName[];
export const isScene = (name: ArtName): boolean =>
  /^(story|intro|bg|wide)-/.test(name) || (isTalking(name) && !/^(grandma|chasen)-/.test(name));

/** Layers of the film at the end. They come and go shot by shot. */
export const isFilm = (name: ArtName): boolean => name.startsWith('end-');

/** Two house pieces also appear on the task board, before a first garden visit. */
const icons = new Set(TASKS.map(({ icon }) => icon));
export const isGarden = (name: ArtName): boolean => !icons.has(name) && /^(garden|house|rest)-/.test(name);

export const SWEETS: Readonly<Partial<Record<ItemId, readonly ArtName[]>>> = {
  ricecake: [STAND_ART.ricecake.piece], takoyaki: [STAND_ART.takoyaki.piece], maplecake: [STAND_ART.maplecake.piece],
  teadumpling: [STAND_ART.teadumpling.piece], pie: [STAND_ART.pie.piece], zunda: [STAND_ART.zunda.piece],
  dango: ['dango-golden', 'dango-2', 'dango-3'],
  cake: ['cake-slice', 'cake-slice-2', 'cake-slice-3'],
  taiyaki: ['taiyaki-golden', 'taiyaki-2', 'taiyaki-3'],
};

/** A drink can be made, parked or poured away even if nobody ordered it. */
const drinks: Record<Exclude<StationId, 'sifter' | 'kettle' | 'apple'>, ItemId> = {
  ...DRINKS, cheese: 'snowcheese',
};
/** Things in the paw or bowl in addition to the recipe illustrations. */
const props: Partial<Record<StationId, readonly ArtName[]>> = {
  spring: ['spring-leaf', 'spring-branch', 'spring-shoot'],
  apple: ['peeler-1', 'apple-crate', 'apple-peel', 'apple', 'apple-whole', 'apple-bare', 'apple-flower'], ice: ['ice-cube'], berry: ['masher'], roast: ['hojicha-open', 'hojicha-sifter-1', 'hojicha-sifter-2', 'hojicha-sifter-3'], ube: ['ube-jug'], lemon: ['lemon-half'],
};

/** Local keepsakes that have no recipe or upgrade of their own. */
const local: Partial<Record<StopId, readonly ArtName[]>> = {
  kyoto: ['cup-pieces'], nara: ['cracker'], yame: ['straw-mat', 'entry-sheet', 'ribbon-last'],
  hiroshima: ['message-bag'], miyajima: ['paddle', 'paddle-sorry'], nagano: ['blank-lantern', 'slippers', 'snow-lantern'],
};

const drawingIcons = new Set<ArtName>(['icon-dots', 'icon-stripes', 'icon-ring']);
const common = new Set<ArtName>([
  ...NAMES.filter((name) => !drawingIcons.has(name) && /^(chasen|grandma|icon|star|plant)-/.test(name)),
  'friends', 'star', 'coin', 'map-japan', 'lantern', 'postie-happy', 'kasa-wait', 'hana-sit', 'hana-sit-blink', 'hana-happy', 'hana-knit',
  'table', 'dishes', 'tray', 'valance', 'family-photo', 'cushion', 'cushion-flat', 'up-kettle',
]);
const poses = new Map<string, ArtName[]>();
for (const name of NAMES) {
  if (!/-(wait|wait-blink|sad|nap|happy|sip|walk|step|sit)$/.test(name) || isTalking(name)) continue;
  const cat = name.split('-')[0]!;
  if (!poses.has(cat)) poses.set(cat, []);
  poses.get(cat)!.push(name);
}

type Levels = Partial<DaySnapshot['upgrades']>;
const firstUse = new Map(DAYS.map(({ needs, day }) => [needs, day]));

/** Permanent art for service and the evening, including what can be bought before leaving.
 * On a replay the shelves still follow the furthest day. The story paintings are evicted separately. */
export function castFor(plan: DayPlan, upgrades: Levels = {}, friends: DaySnapshot['friends'] = {}, reached = plan.day, chosen?: readonly StationId[]): Set<ArtName> {
  if (plan.board && chosen) plan = resolveBoard(plan, chosen);
  const { day, stop, stations } = plan;
  const cast = new Set(common);
  if (reached >= 74) cast.add('message-bag');
  if (reached >= 78) cast.add('up-lights');
  if (reached >= 70) for (const rig of ['rig-new', 'rig-new-blue', 'rig-new-cherry'] as const) cast.add(rig);
  for (const { icon, from } of TASKS) if (from <= reached + 1) cast.add(icon);
  const add = (names?: readonly ArtName[]) => { if (names) for (const name of names) cast.add(name); };
  const cat = (name: string) => add(poses.get(name));
  for (const { guest, draw, prior } of plan.guests) {
    cat(guest);
    if (prior) cat(prior);
    if (draw) cast.add(`icon-${draw}`);
  }
  for (const guest of REGULARS) if (friends[guest] !== undefined) cast.add(`${guest}-happy`);
  if (CONTEST.has(day)) cat('gen');
  if (hanaOn(day) === 'here') cast.add('hana-nap');
  if (hanaOn(day) === 'out') cast.add('hana-away');
  if (plan.kitten) add(['kitten-sneak', 'kitten-caught', 'kitten-run']);
  if (RAIN.has(day)) add(['umbrella', 'puddle']);
  add(local[stop]);
  if (day >= TUNING.keepsake.from) cast.add('small-whisk');
  cast.add(CHAPTERS.find(({ stops }) => stops.includes(stop))!.sign);
  if (day === DAYS.at(-1)?.day) for (const { sign } of COMING) cast.add(sign);
  cast.add(FEATS[plan.goal.feat].icon);

  const menu = new Set(menuOf(plan));
  menu.add('usucha');
  for (const station of stations) {
    if (station !== 'sifter' && station !== 'kettle' && station !== 'apple') menu.add(drinks[station]);
    add(props[station]);
  }
  if (stations.includes('honey') && stations.includes('lemon')) menu.add('honeylemon');
  for (const item of menu) {
    const recipe = recipeFor(item, stop);
    cast.add(recipe.picture);
    for (const { icon } of recipe.steps) cast.add(icon);
    add(SWEETS[item]);
    if (isOnStand(item)) {
      add(STAND_ART[item].stand);
      if (item !== 'cake') cast.add('oven-glow');
    }
  }

  const fitted = new Set<UpgradeId>();
  let preview = false;
  for (const { id, icon } of PARTS) {
    // A purchase also reveals the following part, even if it is still locked.
    if (!upgrades[id] && (firstUse.get(id) ?? Infinity) > reached + 1) {
      if (!preview) {
        cast.add(icon);
        if (id === 'couple') cast.add('natsu-happy');
        preview = true;
      }
      continue;
    }
    fitted.add(id);
    cast.add(icon);
    cat(id);
  }
  if (fitted.has('couple')) for (const guest of REGULARS) if (GUESTS[guest].habit === 'couple') cat(guest);
  if (fitted.has('pon')) cast.add('lemon-water');
  if (fitted.has('lamps')) add(['snow-lantern', 'path-lamp']);
  if (upgrades.bigLight || day >= firstUse.get('bigLight')!) cast.add('big-light-on');
  if (upgrades.branch || day >= firstUse.get('branch')!) add(['wish-1', 'wish-2', 'wish-3', 'wish-4', 'wish-5']);
  for (const { part, picture } of RIGS) if (!part || fitted.has(part)) cast.add(picture);

  for (const { id, from, with: part, icon, steps } of EXTRAS) {
    if (!upgrades[id] && (from > reached || (part && !fitted.has(part)))) {
      // Plain tools are in use before their first shop evening.
      if (steps && !part && (from === 1 || id === 'kettle' || id === 'sieve')) cast.add(steps[0]!.icon);
      continue;
    }
    cast.add(icon);
    if (steps) for (const step of steps) cast.add(step.icon);
    if (id === 'brush') add(['icon-dots', 'icon-stripes', 'icon-ring']);
    if (id === 'street') add(['street-lamp', 'street-fish', 'street-drum']);
    if (id === 'kitty') cat('helper');
    if (id === 'lights' || id === 'flowers' || id === 'chime') cast.add(`decor-${id}`);
  }
  return cast;
}
