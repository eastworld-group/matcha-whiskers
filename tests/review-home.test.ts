import { SteadyWhisk } from '../src/logic/SteadyWhisk';
import { afterEach, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import { DAYS, PARTS } from '../src/config/content';
import { ENDINGS, STORY } from '../src/config/story';
import { showCode } from '../src/game/codePage';
import { DayScene } from '../src/game/DayScene';
import { fromCode } from '../src/game/saveCode';
import { TUNING } from '../src/config/tuning';
import type { Progress } from '../src/logic/DayRun';
import { GO, homeButtons, warningFor } from '../src/view/homeLayout';
import { HomeView } from '../src/view/HomeView';
import { PauseView } from '../src/view/PauseView';
import { StoryView } from '../src/view/StoryView';
import { MENU, Robot } from './robot';

// Everything the first review of the home page found. Each of these went wrong once.
vi.mock('phaser', () => ({ Scene: class {} }));
vi.mock('../src/game/codePage', () => ({ showCode: vi.fn() }));
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()});
function at(day:number,more:Partial<Progress>={}):Progress {
  return {day,told:day,coins:500,evening:false,learned:MENU,
    best:Object.fromEntries(DAYS.slice(0,day-1).map(p=>[p.day,2])),
    upgrades:Object.fromEntries(PARTS.filter(p=>DAYS.slice(0,day).some(d=>d.needs===p.id)).map(p=>[p.id,1])),...more};
}
const noop=()=>{};
const key='matcha-whiskers-progress-2';
function storage(){
  const db=new Map<string,string>();
  vi.stubGlobal('location',{search:''});
  vi.stubGlobal('localStorage',{getItem:(k:string)=>db.get(k)??null,setItem:(k:string,v:string)=>db.set(k,v)});
  return db;
}
async function tab(){vi.resetModules();return import('../src/game/save')}

it.each([60,90,120])('home answers right after the pause page at %i fps', fps=>{
  const robot=new Robot(at(3));
  const {run,now}=robot;
  let ms=1000;
  vi.stubGlobal('document',{hidden:false});
  vi.spyOn(performance,'now').mockImplementation(()=>ms);
  // Use real view transitions and hit testing, stub only art and unrelated views.
  const art={setVisible(){return this},setAlpha(){return this},setPosition(){return this},setScale(){return this}};
  const stop=Object.assign(Object.create(PauseView.prototype),{open:false,shown:0,shade:art,panel:art,press:noop,animate:noop});
  const home=Object.assign(Object.create(HomeView.prototype),{open:false,shown:0,sheet:art,
    arrive:noop,idle:noop,today:now.day,owned:now.coins,buttons:[],dot:art,backdrop:{visible:false},
    front:{x:0,y:0,scaleX:1,scaleY:1},places:homeButtons(false,false)});
  const hud={update:noop,onMute:()=>false};
  const scene:DayScene=Object.assign(Object.create(DayScene.prototype),{day:run,serviceReady:true,steady:new SteadyWhisk(),place:{},lastFrame:ms,
    home,hud,stop,dayViews:[hud,home,stop],pages:[],bowlPresenters:[],sinceSave:0,
    speaker:{rest:noop,follow:noop},bowl:{setLevel:noop},tools:{setTools:noop}});
  function frames(n:number){for(let i=0;i<n;i++){ms+=1000/fps;scene.update()}}
  run.pause(ms);frames(fps); expect(stop.shown).toBe(1);
  run.goHome(ms);frames(fps*2);
  expect(home.buttonAt(GO.x,GO.y)).toBe('home-go');
  expect(stop.shown).toBe(0);
  expect(scene.buttonAt(GO.x,GO.y)).toBe('home-go');
});

it('hiring the kitten finishes the wish to catch it',()=>{
  const r=new Robot(at(4)); r.playDay();
  expect(r.run.buy('kitty')).toBe(true);
  r.run.openNext();r.playDay(); r.run.goHome();
  expect(r.now.tasks.find(t=>t.id==='kitten-3')).toMatchObject({have:3,got:false});
  expect(r.run.collectTask('kitten-3')).toBe(true);
  expect(r.run.progress.feats?.kitten).toBe(1);
});

it('a friend in the garden can also be stroked from home',()=>{
  const r=new Robot(at(12,{garden:['cushion'],friends:{mochi:10}}));
  r.run.goHome();expect(r.run.cuddle('mochi')).toBe(true);
  r.run.goOn();r.playDay();expect(r.run.cuddle('mochi')).toBe(true);
});

it('another tab cannot undo a fresh start',async()=>{
  const db=storage();
  const a=await tab(), b=await tab();
  a.loadProgress();b.loadProgress();
  const r=new Robot(at(11));
  for(let i=0;i<3;i++) a.saveProgress(r.run.progress);
  expect(b.isBehind()).toBe(true);
  expect(b.replaceGame()).toBe(true);
  expect(JSON.parse(db.get(key+'-before')!).day).toBe(11);
  expect((await tab()).loadProgress()?.day).toBe(1);
  expect(a.isBehind()).toBe(true);
  expect(a.saveProgress(r.run.progress)).toBe('old');
  expect((await tab()).loadProgress()?.day).toBe(1);
});

it('a test game never touches the real one',async()=>{
  const db=storage();
  const real=await tab();
  real.saveProgress(new Robot(at(19)).run.progress);
  vi.stubGlobal('location',{search:'?new'});
  const test=await tab();
  expect(test.loadProgress()).toBeUndefined();
  expect(test.keptGame()).toBeUndefined();
  expect(test.replaceGame()).toBe(true);
  expect(JSON.parse(db.get(key)!).day).toBe(19);
});

it('a save code has what the browser could not keep',()=>{
  const db=storage();
  db.set(key,JSON.stringify({...new Robot(at(7)).run.progress,road:49,tale:2}));
  vi.stubGlobal('document',{getElementById:()=>null});
  const {run}=new Robot(at(8,{guests:10}));
  run.goHome(); expect(run.collectTask('guests-10')).toBe(true);
  vi.spyOn(localStorage,'setItem').mockImplementation(()=>{throw Error('full')});
  const scene:DayScene=Object.assign(Object.create(DayScene.prototype),{day:run,speaker:{button:noop}});
  scene.buttonTapped('set-code',1000);
  expect(run.progress.rewards).toContain('guests-10');
  expect(fromCode(vi.mocked(showCode).mock.calls.at(-1)![0])).toMatchObject({day:8,rewards:['guests-10']});
});

it('shopping at home in the middle of a day keeps the purse right',async()=>{
  storage(); const t=await tab();
  const r=new Robot(at(12,{guests:9,coins:3000}));r.playDay(()=>r.now.served===2);
  r.run.goHome(r.ms);
  expect(r.run.collectTask('guests-10')).toBe(true);
  expect(r.run.plant('stones')).toBe(true);
  expect(r.run.buy('whisk')).toBe(true);
  const {coins,earned}=r.now; expect(earned).toBeGreaterThan(0);
  expect(t.saveProgress(r.run.progress)).toBe('saved');
  const back=new Robot((await tab()).loadProgress());back.run.goHome();
  expect(back.now).toMatchObject({coins,earned,served:2});
  expect(back.run.collectTask('guests-10')).toBe(false);
  back.run.goOn();back.run.pause(back.ms);back.run.startAgain();back.run.goHome();
  expect(back.now.coins).toBe(coins);
  expect(back.run.collectTask('guests-10')).toBe(false);
});

it('the map opens every next day for exactly its price',()=>{
  for(const plan of DAYS.slice(1)){
    const d=plan.day;
    const cost=plan.needs ? TUNING.upgrades[plan.needs].costs[0]! : 0;
    const r=new Robot(at(d-1,{evening:true,best:at(d).best,painted:d>70,coins:cost}));
    r.run.goHome(); expect(r.run.openDay(d),String(d)).toBe(true);
    expect(r.now.coins).toBe(0);
    if(plan.needs) expect(r.now.upgrades[plan.needs]).toBe(1);
    if(cost){
      const poor=new Robot(at(d-1,{evening:true,best:at(d).best,painted:d>70,coins:cost-1}));
      poor.run.goHome();expect(poor.run.canOpen(d)).toBe(plan.needs === 'board');
    }
  }
  const end=DAYS.at(-1)!.day;
  const last=new Robot(at(end,{best:{[end]:2},evening:true}));
  last.run.goHome(); expect(last.run.canOpen(end+1)).toBe(false);
  expect(last.run.openDay(end)).toBe(true);
});

it('two stars do not promise silky bowls',async()=>{
  const db=storage(); const r=new Robot(undefined,0.51,0.2);
  for(let day=1;day<=4;day++){
    r.playDay(); if(day<4)expect(r.run.openNext()).toBe(true);
  }
  const {made,guests,feats,rewards,tonight,...live}=r.run.progress;
  expect(feats?.silky??0).toBe(0);
  // Before tasks, green bowls alone could never earn the third star.
  db.set(key,JSON.stringify({...live,best:{1:1,2:2,3:2,4:2},road:49,tale:2}));
  const back=new Robot((await tab()).loadProgress());
  back.run.goHome(); expect(back.run.collectTask('silky-5')).toBe(false);
});

it('a pause is quiet, also in the middle of a stroke',()=>{
  storage();vi.stubGlobal('window',new EventTarget());vi.stubGlobal('document',new EventTarget());
  const r=new Robot(at(2));
  const sound=new SoundPresenter(r.bus,new MuteSwitch());
  r.playDay(()=>r.now.bowl.whisking && r.now.bowl.strokeSpeed>2);
  r.run.pause(r.ms);r.wait(30);
  expect(r.now.bowl.whisking).toBe(false);
  const swish=vi.fn();
  const silent={gain:{setTargetAtTime:noop},frequency:{setTargetAtTime:noop}};
  Object.assign(sound,{voices:{context:{state:'running',currentTime:30},master:silent,milk:silent,
    pour:silent,swish:{gain:{setTargetAtTime:swish}},swishTone:silent,swishTop:silent}});
  vi.spyOn(Math,'random').mockReturnValue(0.999);
  sound.update(r.now.bowl,34);
  expect(swish.mock.calls[0]![0]).toBe(0);
});

it('nobody pours on the way from the pause page to home',()=>{
  const r=new Robot(at(8));
  for(let i=0;i<600 && r.now.bowl.water<0.1;i++)r.wait(1/60);
  expect(r.now.bowl.phase).toBe('pour');
  r.run.pause(r.ms); const water=r.now.bowl.water;expect(water).toBeGreaterThan(0);
  r.wait(30);expect(r.now.bowl.water).toBe(water);
  r.run.goHome(r.ms); expect(r.now.bowl.water).toBe(water);
});

it('an ending that was not heard waits for its day',()=>{
  const r=new Robot(at(4,{evening:true,best:{...at(5).best},unread:true,line:1}));
  expect(r.now).toMatchObject({ending:true,screen:'story'});
  r.run.goHome();r.run.openDay(3); r.playDay();
  expect(r.run.progress.untold).toEqual([4]);
  expect(r.run.openNext()).toBe(true);
  expect(r.now).toMatchObject({day:4,screen:'story'});
  const endings:number[]=[];
  r.bus.on('storyLine',()=>{if(r.now.ending)endings.push(r.now.day)});
  while(r.now.screen==='story')r.run.tellMore();
  r.playDay();expect(endings).toContain(4);
});

it('two endings that were not heard both wait', () => {
  const r = new Robot(at(4, { evening: true, best: at(7).best, unread: true, line: 0, untold: 6 }));
  r.run.goHome();
  expect(r.run.openDay(3)).toBe(true);
  expect(r.run.progress.untold).toEqual([6, 4]);
  expect(new Robot(r.run.progress).run.progress.untold).toEqual([6, 4]);
});

it('starting a day again keeps its evening scene',()=>{
  const r=new Robot(at(10));r.run.goHome();r.run.openDay(8);r.run.skipStory();
  expect(r.run.progress.retell).toBe(true);
  r.run.pause(r.ms);r.run.startAgain();
  const endings:number[]=[];
  r.bus.on('storyLine',()=>{if(r.now.ending)endings.push(r.now.day)});
  r.playDay();expect(endings).toContain(8);
});

it('a pause in the middle of anything keeps it',()=>{
  for(const day of [4,15,2]){
    const r=new Robot(at(day));r.run.openRecipes(r.ms);r.run.pause(r.ms);
    expect(r.now.recipe).toBeTruthy();r.wait(1);r.run.resumePlay();r.run.closeRecipe();
    r.playDay(()=>day===4?r.now.bowl.pouringMilk:day===15?!!r.now.bowl.mix:r.now.waiter.walking);
    if(day===15)r.run.press({x:0,y:0},r.ms);
    expect(r.run.pause(r.ms)).toBe(true);
    const before=structuredClone(r.now);r.wait(5);expect(r.now).toEqual(before);
    r.run.resumePlay();r.playDay();expect(r.now.screen).toBe('dayEnd');
  }
});

it('the first bowl for Grandma can be paused',()=>{
  const r=new Robot();
  while(r.now.screen==='story')r.run.tellMore();
  expect(r.now.tasting).toBe('make');
  r.run.pressStation('sifter',r.ms);r.run.pause(r.ms);r.wait(3);
  expect(r.run.startAgain()).toBe(false);
  r.run.goHome(r.ms);const saved=r.run.progress;
  r.run.goOn();expect(r.now.tasting).toBe('make');
  expect(new Robot(saved).now).toMatchObject({screen:'story',storyLine:r.now.storyLine});
});

it('another story from the map shows its own first line',()=>{
  const r=new Robot(at(4,{evening:true,best:at(5).best,unread:true,line:0}));
  const view=Object.assign(Object.create(StoryView.prototype),{open:false,scene:{textures:{exists:()=>false}},line:null as unknown,space:{alpha:1},at:-1,clock:0,
    tidy:vi.fn(),start(){this.at=-1},tell(line:unknown){this.line=line},playChat:noop,playShot:noop});
  view.update(r.now,16); expect(view.line).toEqual(ENDINGS[4]![0]);
  r.run.goHome();view.update(r.now,16);
  r.run.openDay(3);view.update(r.now,16);
  expect(r.now).toMatchObject({screen:'story',day:3,storyLine:0,ending:false});
  expect(view.line).toEqual(STORY[3]![0]);
  r.run.tellMore();view.update(r.now,16);expect(view.line).toEqual(STORY[3]![1]);
});

it('the map tells the price of a part before it is bought', () => {
  const r = new Robot(at(47, { best: at(48).best, coins: 680 }));
  r.run.goHome();
  expect(warningFor(48, r.run.openDayNumber, r.run.fareOf(48))).toBe('Costs 680 coins. Day 47 starts over later.');
  expect(r.run.fareOf(47)).toBeNull();
  expect(r.run.fareOf(12)).toBeNull();
  expect(r.run.openDay(48)).toBe(true);
  expect(r.now.coins).toBe(0);
});
