import type * as Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { filmNotes } from '../src/audio/MusicPlayer';
import { isFilm, NAMES } from '../src/config/cast';
import { FILM, FINALE, PARADE, SIZES, type Painting } from '../src/config/finale';
import { type Box, computeLayout } from '../src/config/layout';
import { FILM_SCORE } from '../src/config/music';
import { TUNING } from '../src/config/tuning';
import { FilmWindow } from '../src/view/FinaleView';
import { tie, cuffOffset, FilmClock, framing, look, offsetX, offsetY, project, value } from '../src/view/finaleLayout';
import { PictureQueue } from '../src/view/pictures';
import type { ArtName } from '../src/config/art';

const screens = [[568,320],[852,393],[1133,744]] as const;
const apart = (a: Box,b: Box) => Math.abs(a.x-b.x)*2 >= a.w+b.w || Math.abs(a.y-b.y)*2 >= a.h+b.h;
const opaque = new Set(['end-sky','end-garden-night','end-seam','end-table','end-low-sky','end-paint',
  'end-lawn','end-three','end-three-smile','end-seven-1','end-seven-2','end-land','end-sign']);

describe.each(screens)('%i × %i', (width,height) => {
  const layout = computeLayout(width,height,{ top:0,left:0,right:0,bottom:0 },2);
  const frame = framing(layout);
  for (const [i,shot] of FINALE.entries()) it(`shot ${i+1} covers the frame and protects focal details`, () => {
    const c = { x:0,y:0,zoom:0,tilt:0 };
    const times = new Set(shot.camera.map(k => k[0]));
    for (const layer of shot.layers) for (const track of Object.values(layer.keys ?? {})) {
      for (const [at] of track) times.add(at);
    }
    for (let step=0;step<=shot.seconds*60;step++) times.add(step/60);
    for (const t of times) {
      look(c,shot,t);
      const angle = Math.abs(c.tilt*Math.PI/180), z = frame.scale*c.zoom;
      // Inverse rotation of all four corners, not the bounding box of a tilted painting.
      const rx = (width*Math.cos(angle)+height*Math.sin(angle))/(2*z);
      const ry = (height*Math.cos(angle)+width*Math.sin(angle))/(2*z);
      let covered = false;
      let right = -Infinity;
      for (const layer of shot.layers) {
        const p = layer.picture;
        if (!opaque.has(p) && !p.startsWith('end-way-')) continue;
        const size = value(layer.keys?.scale,t,layer.scale);
        const [w,h] = SIZES[p as Painting];
        const x = offsetX(layer,c,t), y = offsetY(layer,c,t);
        if (p.startsWith('end-way-')) {
          if (x-size*w/2 > Math.max(right,-rx) || Math.abs(y)+ry > h*size/2) throw Error('Gap in the scroll');
          right = x+size*w/2;
          covered = right >= rx;
        } else if (value(layer.keys?.opacity,t,1)===1 && Math.abs(x)+rx <= w*size/2 && Math.abs(y)+ry <= h*size/2) covered=true;
      }
      if (!covered) throw Error(`Empty edge at ${t}s`);
      for (const [from,to,x,y,w,h] of shot.focus) {
        if (t<from || t>to) continue;
        const b = project(frame,c,x,y,w,h);
        const detail = () => JSON.stringify({t,b,skip:frame.skip,words:frame.words});
        if (Math.abs(b.x-width/2)+b.w/2>740*frame.scale || Math.abs(b.y-height/2)+b.h/2>440*frame.scale)
          throw Error('Outside safe stage '+detail());
        if (![frame.skip,layout.mute,layout.pause].every(a=>apart(a,b))) throw Error('Under controls '+detail());
        if (shot.words && t>=shot.words.at && !apart(frame.words,b)) throw Error('Under caption '+detail());
      }
    }
  });
});

it('has all the pictures, ten groups, ordered keys and time to read each line twice', () => {
  expect(FINALE.length).toBe(TUNING.film.shots);
  expect(PARADE).toHaveLength(10);
  expect(new Set(NAMES.filter(isFilm))).toEqual(new Set(Object.keys(SIZES)));
  for (const shot of FINALE) {
    expect(shot.still).toBeLessThanOrEqual(shot.seconds);
    for (const track of [shot.camera,...shot.layers.flatMap(layer=>Object.values(layer.keys??{}))]) {
      let before = -1;
      for (const key of track) {
        expect(key[0]).toBeGreaterThan(before);
        expect(key[0]).toBeLessThanOrEqual(shot.seconds);
        before = key[0];
      }
    }
    if (!shot.words) continue;
    const { at,text } = shot.words;
    expect(text.length).toBeLessThanOrEqual(112);
    expect(at+FILM.wordsFade).toBeLessThan(shot.still);
    expect((shot.seconds-at-FILM.wordsFade)*FILM.lettersPerSecond,text).toBeGreaterThanOrEqual(text.length*2);
  }
});

it('holds the last note across the silence, then plays it once with the sun', () => {
  expect(FILM_SCORE).toHaveLength(10);
  const cues = FINALE.map((_,i) => filmNotes(i));
  for (const i of [0,7,9]) expect(new Set(cues[i].map(n=>n.sound))).toEqual(new Set(['koto']));
  for (const i of [2,4]) expect(new Set(cues[i].map(n=>n.sound)).size).toBe(10);
  expect(cues[7].at(-1)?.midi).toBe(69);
  expect(cues[8]).toHaveLength(0);
  expect(cues[9]).toHaveLength(1);
  expect(cues[9][0].midi).toBe(72);
  expect(cues[9][0].at*FILM.beat/2).toBe(FILM.sun);
});

const director = () => ({ nextShot:vi.fn(),pressPaw:vi.fn(),skipFilm:vi.fn(),watchFilm:vi.fn() });
it.each([false,true])('advances once even if the director lags, CALM=%s', calm => {
  const run = director(), clock = new FilmClock(run,calm);
  FINALE.forEach((shot,i) => {
    clock.start(i);
    for (let j=0;j<shot.seconds*60+10;j++) clock.tick(1/60);
    if (calm) {
      expect(clock.time).toBe(shot.still);
      expect(run.nextShot).toHaveBeenCalledTimes(i);
      if (i===TUNING.film.paw) {
        expect(run.pressPaw).not.toHaveBeenCalled();
        clock.tap();
        expect(run.nextShot).toHaveBeenCalledTimes(i);
      }
      clock.tap();
    }
    if (i===9) {
      expect(clock.closing).toBe(true);
      expect(run.nextShot).toHaveBeenCalledTimes(9);
      clock.tap();
    }
    clock.tap(); clock.tick(2);
    expect(run.nextShot).toHaveBeenCalledTimes(i+1);
  });
  expect(run.pressPaw).toHaveBeenCalledTimes(1);
});

it('accepts an early paw only once and presses by itself at nine seconds', () => {
  const run = director(), clock = new FilmClock(run,false);
  clock.start(5); clock.tick(2); clock.tap(); clock.tick(8);
  expect(run.pressPaw).toHaveBeenCalledTimes(1);
  expect(clock.pressed).toBe(2);
  clock.start(5); clock.tick(8.999);
  expect(run.pressPaw).toHaveBeenCalledTimes(1);
  clock.tick(.002);
  expect(run.pressPaw).toHaveBeenCalledTimes(2);
});

it.each([.02,1])('keeps only the visible pair through taps every %ss and a skip at any point', dt => {
  for (let last=0;last<=10;last++) {
    const memory = new Set<ArtName>();
    const scene = { textures: {
      exists: (name:ArtName) => !isFilm(name) || memory.has(name),
      remove: (name:ArtName) => memory.delete(name),
    } } as unknown as Phaser.Scene;
    const queue = new PictureQueue(scene, () => undefined);
    const original = queue.film.bind(queue);
    const window = new FilmWindow(queue,FILM.dissolve,()=>{},()=>{});
    vi.spyOn(queue,'film').mockImplementation(names=> {
      original(names);
      for (const name of names) if (isFilm(name)) memory.add(name);
    });
    for (let i=0;i<=last;i++) {
      const old = window.shown;
      window.update(i,dt);
      const pair = [i,window.fade ? old : i+1];
      const expected = new Set(pair.flatMap(j=>FINALE[j]?.layers.flatMap(l=>[l.picture,...(l.changes??[]).map(change=>change[1])])??[])
        .filter(p=>p.startsWith('end-')));
      queue.keep(new Set());
      expect(memory).toEqual(expected);
    }
    window.clear();
    expect(memory.size).toBe(0);
  }
});

it('keeps the previous shot during a slow load and bounds the wait', () => {
  const show = vi.fn(), detach = vi.fn();
  const pictures = { film:vi.fn(),filmReady:vi.fn().mockReturnValueOnce(true).mockReturnValue(false) };
  const window = new FilmWindow(pictures as unknown as PictureQueue,1,show,detach);
  window.update(0,.01); window.update(1,FILM.timeout-.1);
  expect(window.shown).toBe(0);
  window.update(1,.11);
  expect(window.shown).toBe(1);
  expect(show).toHaveBeenCalledTimes(2);
});

it('drops an already dispatched load after Skip, including when a replay asks for the same picture', () => {
  const resident = new Set<ArtName>();
  const scene = { textures: {
    exists: (name: ArtName) => resident.has(name),
    addImage: (name: ArtName) => resident.add(name),
    remove: (name: ArtName) => resident.delete(name),
  } } as unknown as Phaser.Scene;
  const arrivals: (() => void)[] = [];
  class Pending {
    onload!: () => void;
    set src(_url: string) { arrivals.push(this.onload); }
    removeAttribute() {}
  }
  vi.stubGlobal('Image',Pending);
  try {
    const pictures = new PictureQueue(scene, key=>key);
    const sky = new Set<ArtName>(['end-sky']);
    pictures.film(sky);
    expect(pictures.filmReady(sky)).toBe(false);
    pictures.film(new Set());
    pictures.film(sky);
    arrivals[0]();
    expect(resident.size).toBe(0);
    arrivals[1]();
    expect(pictures.filmReady(sky)).toBe(true);
    pictures.keep(new Set());
    expect(resident.has('end-sky')).toBe(true);
    pictures.film(new Set(['end-door']));
    pictures.stop();
    arrivals[2]();
    expect(resident.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});


it.each([true,false])('restores the visible print without asking again, calm %s', calm => {
  const run = director(), clock = new FilmClock(run, calm);
  clock.start(TUNING.film.paw, true);
  expect(clock.time-clock.pressed).toBeGreaterThanOrEqual(FILM.contact);
  clock.tap();
  expect(run.nextShot).toHaveBeenCalledOnce();
  expect(run.pressPaw).not.toHaveBeenCalled();
});

it('aligns the pressed mitten, hides the truck through both tugs, and rotates the tie with the roof', () => {
  const at = (index: number, name: string) => FINALE[index].layers.find(l=>l.picture===name)!;
  const paw = at(5,'end-press-1'), print = at(5,'end-print');
  expect(value(paw.keys?.x,FILM.contact,paw.x)+(139-450)*paw.scale).toBeCloseTo(print.x);
  expect(paw.y+(315-450)*paw.scale).toBeCloseTo(print.y);
  expect([print.x,print.y]).toEqual([1280,409]);
  expect(value(at(4,'end-low-truck').keys?.opacity,4,1)).toBe(0);
  const knot = { x:0,y:0 };
  tie(knot,0,1);
  expect(knot).toEqual({x:243-160,y:52-130});
  tie(knot,90,.5);
  expect(knot.x).toBeCloseTo(39);
  expect(knot.y).toBeCloseTo(41.5);
});

it.each(screens)('keeps both rows and the open ends of the cuffs on the correct sides of the edges at %i × %i', (w,h) => {
  const frame = framing(computeLayout(w,h,{top:0,left:0,right:0,bottom:0},2));
  const camera = { x:0,y:0,zoom:0,tilt:0 };
  for (const index of [3,6]) {
    const shot = FINALE[index];
    look(camera,shot,shot.seconds);
    for (const l of shot.layers) {
      const x = offsetX(l,camera,shot.seconds);
      const edge = w/(2*frame.scale*camera.zoom);
      if (l.picture.startsWith('end-crowd')) expect((Math.abs(x)+900*l.scale)*frame.photo).toBeLessThan(edge);
      if (l.picture==='end-paw-5'||l.picture==='end-paw-6') {
        const center = Math.abs(cuffOffset(frame,x));
        expect(center+210*l.scale).toBeGreaterThan(edge);
        expect(center-190*l.scale).toBeLessThan(edge);
      }
    }
  }
});

it('continues through every shot with a failed download and releases all surviving layers', () => {
  const memory = new Set<ArtName>();
  const scene = { textures: {
    exists: (name: ArtName) => !isFilm(name) || memory.has(name),
    remove: (name: ArtName) => memory.delete(name),
    addImage: (name: ArtName) => memory.add(name),
  } } as unknown as Phaser.Scene;
  class Download {
    onload!: () => void;
    onerror!: () => void;
    set src(url: string) { if (url === 'end-paint') this.onerror(); else this.onload(); }
  }
  vi.stubGlobal('Image', Download);
  try {
    const queue = new PictureQueue(scene, name => name);
    const window = new FilmWindow(queue, FILM.dissolve, () => {}, () => {});
    for (let shot=0;shot<=FINALE.length;shot++) {
      window.update(shot,FILM.dissolve);
      expect(window.shown).toBe(shot);
      expect(memory.has('end-paint')).toBe(false);
    }
    window.clear();
    expect(memory.size).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
