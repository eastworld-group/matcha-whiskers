import { afterEach, describe, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { DAYS, recipeFor } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { fits } from '../src/logic/drawWish';
import { GOOD, Player } from './helpers';
import { MENU, Robot } from './robot';

afterEach(() => vi.unstubAllGlobals());

function bowl() {
  const p = new Player().toWhisk().whisk(GOOD, 5);
  p.session.easyToppings = true;
  return p;
}

const extras = ['sugar', 'sesame', 'lemon', 'spring', 'chestnut', 'soda', 'berry'] as const;
describe.each(extras)('easy %s', what => {
  it.each([1, 4, 30])('takes one diagonal swipe with %i movement samples', samples => {
    const p = bowl();
    const foam = p.now.foam;
    expect(p.session.startMix(what, p.ms)).toBe(true);
    p.session.press({x: 0.45, y: -0.3}, p.ms);
    for (let j = 1; j <= samples; j++) {
      p.session.move({x: 0.45 - 1.1 * j / samples, y: -0.3 + 0.6 * j / samples}, p.ms += 5);
    }
    p.session.release(p.ms);
    expect(p.now).toMatchObject({ mix: null, foam, helped: false, whisking: false });
    if (what === 'berry') expect(p.now.berries).toBe(TUNING.berries.most);
    else expect(p.now[what === 'soda' ? 'fizz' : what]).toBe(true);
  });

  it('preserves a short movement after interruption and a save', () => {
    const p = bowl();
    p.session.startMix(what,p.ms);
    p.session.press({x:0,y:0},p.ms);
    p.session.move({x:0.38,y:0},p.ms += 100);
    p.session.cancel(p.ms);
    const progress = p.now.mix!.progress;
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThan(1);
    const next = new Player();
    next.session.easyToppings = true;
    next.session.bringBack(JSON.parse(JSON.stringify(p.session.kept)));
    expect(next.now.mix).toMatchObject({what, progress, held:false});
    next.session.press({x:0,y:0},next.ms);
    next.session.move({x:0,y:-0.5},next.ms += 100);
    expect(next.now.mix).toBeNull();
  });

  it('can be finished with a second tap on the same station', () => {
    const p = bowl();
    p.session.startMix(what,p.ms);
    p.session.startMix(what,p.ms += 500);
    expect(p.now.mix).toBeNull();
    expect(p.now.helped).toBe(false);
  });
});

it.each(['ring','dots','stripes'] as const)('stamps the requested %s even after a partial stroke', wish => {
  const p = bowl();
  p.session.startMix('chestnut', p.ms);
  p.session.press({ x:0, y:0 },p.ms);
  p.session.move({ x:0.23,y:0 },p.ms += 60);
  p.session.release(p.ms);
  p.session.wish = wish;
  p.session.startMix('chestnut',p.ms += 100);
  const { cream, starts } = p.session.drawing(true);
  expect(fits(cream!,starts!,wish)).toBe(true);
  expect(p.now.helped).toBe(false);
});

it('shortens swipes a little at each whisk level', () => {
  let last = 0;
  for (let i = 0; i < TUNING.upgrades.whisk.power.length; i++) {
    const p = bowl();
    p.session.equipWhisk(i);
    p.session.startMix('sugar',p.ms);
    p.session.press({x:0,y:0},p.ms);
    p.session.move({x:0.32,y:0},p.ms += 100);
    expect(p.now.mix!.progress).toBeGreaterThan(last);
    last = p.now.mix!.progress;
  }
});

it.each(['honey','cheese','ube','apple'] as const)('keeps the original %s motion', what => {
  const p = bowl();
  p.session.startMix(what,p.ms);
  expect(p.session.finishSwipe()).toBe(false);
  expect(p.now.mix?.what).toBe(what);
});

it('defaults to easy toppings and remembers a switch to classic separately from progress', () => {
  const values = new Map();
  vi.stubGlobal('localStorage', {getItem: (k:string) => values.get(k),setItem:(k:string,v:string)=>values.set(k,v)});
  const settings = new MuteSwitch();
  expect(settings.swipe).toBe(true);
  settings.turn('swipe');
  expect(new MuteSwitch().swipe).toBe(false);
  expect([...values.keys()]).toEqual(['matcha-whiskers.swipe']);
  expect(recipeFor('sugar','okinawa',true).steps[2]!.text).toContain('Swipe');
  expect(recipeFor('sugar','okinawa',false).steps[2]!.text).toContain('stripes');
  expect(recipeFor('sesame','yame',true).steps[2]!.text).toContain('Swipe');
});

it.each([[30,'sugar'],[38,'sesame'],[74,'chestnut']] as const)('lets day %i accept a drag from the station straight to tea', (day, what) => {
  const upgrades = Object.fromEntries(DAYS.slice(0,day).filter(d=>d.needs).map(d=>[d.needs!,1]));
  const r = new Robot({day, upgrades, evening:false, best:{}, coins:0, learned:MENU,told:day,painted:day>70},0.9);
  r.run.easyToppings = true;
  r.playDay(()=>r.now.bowl.foamStage >= TUNING.serve.done);
  r.run.release(r.ms);
  expect(r.run.pressStation(what,r.ms)).toBe(true);
  expect(r.run.dropTopping(what,{x:1.5,y:0},r.ms)).toBe(false);
  expect(r.run.dropTopping(what,{x:0.8,y:0.3},r.ms += 120)).toBe(true);
  expect(r.run.dropTopping(what,{x:0,y:0},r.ms)).toBe(false);
  expect(r.now.bowl[what]).toBe(true);
  expect(r.now.bowl.helped).toBe(false);
  if (day === 74) {
    const {cream,starts} = r.run.progress.now!.bowl!;
    expect(fits(cream!,starts!,'dots')).toBe(true);
  }
});

it('selects the chestnut design before the swipe, even when two other guests are waiting', () => {
  const upgrades = Object.fromEntries(DAYS.slice(0,61).filter(d=>d.needs).map(d=>[d.needs!,1]));
  const r = new Robot({day:61, upgrades, evening:false, best:{}, coins:0, learned:MENU,told:61},0.9);
  r.run.easyToppings = true;
  r.playDay(()=>r.now.bowl.foamStage >= TUNING.serve.done);
  r.run.release(r.ms);
  r.wait(12);
  const table = r.now.guests.find(g=>g.guest==='kasa')!.table;
  expect(r.now.target).not.toBe(table);
  expect(r.run.pressStation('chestnut',r.ms)).toBe(true);
  expect(r.now.target).toBe(table);
  expect(r.run.dropTopping('chestnut',{x:0,y:0},r.ms += 120)).toBe(true);
  expect(r.run.send(r.ms += 50)).toBe(true);
  expect(r.run.progress.feats?.drawing).toBe(1);
});

it('leaves a real seed for the last part of a swipe when switching to classic', () => {
  const p = bowl();
  p.session.startMix('sesame',p.ms);
  p.session.press({x:0,y:0},p.ms);
  p.session.move({x:0.78,y:0},p.ms += 100);
  p.session.release(p.ms);
  expect(p.now.cracked).toBe(127);
  p.session.easyToppings = false;
  p.session.press(TUNING.mix.sesame.seeds.at(-1)!,p.ms += 200);
  expect(p.now.sesame).toBe(true);
});

it('can resume the last leaf in classic mode even with a rounded progress value', () => {
  const p = bowl();
  p.session.startMix('spring',p.ms);
  const saved = JSON.parse(JSON.stringify(p.session.kept));
  saved.mixing.progress = 0.99999995;
  p.session.easyToppings = false;
  p.session.bringBack(saved);
  expect(p.now.mix?.progress).toBe(2/3);
  const { foot,tip } = TUNING.mix.spring.shoots[2];
  p.session.press(foot,p.ms += 100);
  p.session.move(tip,p.ms += 100);
  expect(p.now.spring).toBe(true);
});

it('still accepts three individual taps for dots or strawberries', () => {
  for (const what of ['chestnut','berry'] as const) {
    const p = bowl();
    p.session.wish = 'dots';
    p.session.startMix(what,p.ms);
    p.tap();
    p.tap();
    expect(p.now.mix?.what).toBe(what);
    p.tap();
    expect(p.now.mix).toBeNull();
  }
});

it.each([30,38,60,61,74,76,78])('plays all of day %i with Easy toppings', day => {
  const upgrades = Object.fromEntries(DAYS.slice(0,day).filter(d=>d.needs).map(d=>[d.needs!,1]));
  const r = new Robot({day, upgrades, evening:false, best:{}, coins:0, learned:MENU,told:day,painted:day>70},0.9);
  r.run.easyToppings = true;
  r.playDay();
  expect(r.now.served).toBe(r.now.totalGuests);
  expect(r.now.screen).toBe('dayEnd');
});
