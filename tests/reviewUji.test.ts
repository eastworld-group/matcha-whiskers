import { afterEach, expect, it, vi } from 'vitest';
import { DAYS } from '../src/config/content';
import { FILM, FINALE } from '../src/config/finale';
import { REGULARS } from '../src/config/guests';
import { cancelPlace, computeLayout, stationPlace } from '../src/config/layout';
import { DayScene } from '../src/game/DayScene';
import { PointerInput } from '../src/game/PointerInput';
import { DayRun } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import { DayEndView } from '../src/view/DayEndView';
import { Reel } from '../src/view/FinaleView';
import { framing } from '../src/view/finaleLayout';
import { CHASEN, HANA, SIGN, COINS, STARS, VERSION_AT, homeButtons, homePlace } from '../src/view/homeLayout';
import { MapView } from '../src/view/MapView';
import { fileOf, offlinePictures } from '../src/view/pictures';
import { StationsView } from '../src/view/StationsView';
import { picturesFor } from '../src/view/StoryView';

vi.mock('phaser', () => ({ Scene: class {} }));
afterEach(() => vi.unstubAllGlobals());

const layout = (w:number,h:number) => computeLayout(w,h,{top:0,left:0,right:0,bottom:0},2);
const phone = framing(layout(568,320));

// Just the chainable display methods the presenters exercise.
function image(key = '') {
  return {
    visible:true, texture:{key}, width:900, height:620, alpha:1, scale:1, text:'',
    setVisible(v:boolean){this.visible=v;return this;},
    setTexture(k:string){this.texture.key=k;return this;},
    setAlpha(a:number){this.alpha=a;return this;},
    setScale(a:number){this.scale=a;return this;},
    setText(t:string){this.text=t;return this;},
    setAngle(){return this;}, setPosition(){return this;}, setOrigin(){return this;}, setX(){return this;},
  };
}

it('the initial cache contains every required picture through Sendai', () => {
  const files = new Set(offlinePictures(1).files);
  const {snapshot} = new DayRun(new EventBus(),DAYS);
  const missing = new Set<string>();
  for (const {day} of DAYS.slice(0,63)) for (const name of picturesFor(day,snapshot)) {
    if (!files.has(fileOf(name)!)) missing.add(day+' '+name);
  }
  expect([...missing]).toEqual([]);
});

it('fades in a late layer at the current camera time in its reserved slot', () => {
  const loaded = new Set<string>();
  const sprites: ReturnType<typeof image>[] = [];
  const reel = Object.assign(Object.create(Reel.prototype),{
    page:0, layers:[], camera:{}, world:Object.assign(image(),{add:(s:ReturnType<typeof image>)=>sprites.push(s)}),
    scene:{textures:{exists:(name:string)=>loaded.has(name)},add:{image:(_x:number,_y:number,key:string)=>image(key)}},
  });
  reel.add(FINALE[0].layers[0],{});
  reel.draw(phone,6,-1,.1);
  expect(sprites[0].visible).toBe(false);
  loaded.add('end-sky');
  reel.draw(phone,6.1,-1,.1);
  expect(sprites[0].texture.key).toBe('end-sky');
  expect(sprites[0].alpha).toBeGreaterThan(0);
  expect(sprites[0].alpha).toBeLessThan(1);
  const y = reel.camera.y;
  reel.draw(phone,7,-1,FILM.dissolve);
  expect(reel.camera.y).toBeGreaterThan(y);
  expect(sprites[0].alpha).toBe(1);
  expect(sprites).toHaveLength(1);
});

it('retains a held Skip across automatic cuts but drops ordinary taps', () => {
  vi.stubGlobal('window',new EventTarget());
  vi.stubGlobal('document',new EventTarget());
  const target = new EventTarget(), buttonTapped = vi.fn();
  let button = 'film-skip';
  const pointers = new PointerInput(target as HTMLElement, {
    buttonAt:()=>button, buttonHeld:vi.fn(), buttonTapped, down:()=>false, move:vi.fn(), up:vi.fn(), cancel:vi.fn(),
  });
  for (button of ['film-skip','film']) {
    const send = (type:string) => target.dispatchEvent(Object.assign(new Event(type),{pointerId:1,clientX:10,clientY:10}));
    send('pointerdown');
    pointers.dropAll('film-skip');
    send('pointerup');
  }
  expect(buttonTapped.mock.calls.map(c=>c[0])).toEqual(['film-skip']);
  pointers.destroy();
});

it('suspends the map during replay and restores the chosen ticket', () => {
  const map = Object.assign(Object.create(MapView.prototype),{
    open:true, shown:1, chapter:10, selected:68, panel:image(), shade:image(), press:vi.fn(), animate:vi.fn(),
  });
  const run = new DayRun(new EventBus(),DAYS,{day:1,evening:true,best:{1:3},coins:3,upgrades:{},painted:true});
  run.goHome();
  const scene = Object.assign(Object.create(DayScene.prototype),{day:run,serviceReady:true,director:run,map,speaker:{button:vi.fn()}});
  scene.buttonTapped('watch',0);
  expect(run.snapshot.screen).toBe('film');
  map.update(run.snapshot,1000);
  expect(map.panel.visible).toBe(false);
  run.skipFilm();
  map.update(run.snapshot,1000);
  expect(map.panel.visible).toBe(true);
  expect(map).toMatchObject({open:true,chapter:10,selected:68});
});

it.each([[568,320],[1133,744]])('gives the finished home its own film button at %i × %i',(w,h)=>{
  const screen=layout(w,h), {scale,x,y}=homePlace(screen);
  expect(homeButtons(false,true,false).has('watch')).toBe(false);
  const film=homeButtons(false,true,true).get('watch')!;
  expect(film.h*scale).toBeGreaterThanOrEqual(44);
  for(const other of [...homeButtons(false,true).values(),CHASEN,HANA,SIGN,COINS,STARS,VERSION_AT])
    expect(Math.abs(film.x-other.x)*2>=film.w+other.w || Math.abs(film.y-other.y)*2>=film.h+other.h).toBe(true);
  expect(x+(film.x+film.w/2)*scale).toBeLessThan(screen.mute.x-screen.mute.w/2);
  expect(y+(film.y-film.h/2)*scale).toBeGreaterThan(0);
});

it.each([[568,320],[1133,744]])('fits a full cancel target beside every station at %i × %i',(w,h)=>{
  const screen=layout(w,h), at=cancelPlace(screen);
  const view=Object.assign(Object.create(StationsView.prototype),{cross:{...at,visible:true,scaleX:screen.ui},art:{unit:1}});
  for(const dx of [-22,22]) for(const dy of [-22,22]) expect(view.cancelAt(at.x+dx,at.y+dy)).toBe(true);
  expect(at.x+22).toBeLessThan(screen.touchArea.x);
  for(let count=1;count<=6;count++) for(let i=0;i<count;i++) {
    const station=stationPlace(screen,i,count);
    expect(station.x+Math.max(44,station.w)/2).toBeLessThan(at.x-22);
  }
});

it('pages through every credit at phone text size with reduced motion',()=>{
  const friends=REGULARS.map(()=>image());
  const reel=Object.assign(Object.create(Reel.prototype),{friends,frame:phone,creditPage:0,goLabel:image()});
  reel.roll(true,0);
  const seen:number[]=[];
  do {
    const page=friends.filter(f=>f.visible);
    expect(page.length).toBeGreaterThan(0);
    for(const f of page) {
      expect(14*f.scale).toBeGreaterThanOrEqual(14);
      seen.push(friends.indexOf(f));
    }
  } while(reel.moreCredits());
  expect(seen).toEqual(friends.map((_,i)=>i));
  expect(reel.goLabel.text).toBe('Go on');
});

it('refreshes a previously finished truck card when the first film ends',()=>{
  const effect=vi.fn();
  const view=Object.assign(Object.create(DayEndView.prototype),{
    part:{hop:0,price:image(),icon:image(),partner:image(),fittings:{follow:vi.fn()}},
    preview:null, painted:false, put:vi.fn(),effect,bounce:vi.fn(),
  });
  for(const painted of [false,true]) view.showPart({nextPart:null,laterPart:null,painted,paint:0},0);
  expect(effect.mock.calls.map(c=>c[2])).toEqual(['The road goes on soon','Choose a colour in the garden']);
});

it('melts a delayed second pose into a reduced-motion still without advancing it', () => {
  const loaded = new Set(['end-back-hana']);
  const sprites: ReturnType<typeof image>[] = [];
  const reel = Object.assign(Object.create(Reel.prototype),{
    page:1, layers:[], camera:{}, panel:image(), world:Object.assign(image(),{add:(s:ReturnType<typeof image>)=>sprites.push(s)}),
    scene:{textures:{exists:(name:string)=>loaded.has(name)},add:{image:(_x:number,_y:number,key:string)=>image(key)}},
  });
  reel.add(FINALE[1].layers.find(l=>l.picture==='end-back-hana'),{});
  const draw=()=>reel.draw(phone,FINALE[1].still,-1,0,FILM.melt/2);
  draw();
  loaded.add('end-back-hana-ear');
  draw();
  expect(sprites.map(s=>s.alpha)).toEqual([.5,.5]);
  draw();
  expect(sprites[0].texture.key).toBe('end-back-hana-ear');
  expect(sprites[1].visible).toBe(false);
});
