import * as Phaser from 'phaser';
import { MuteSwitch } from './audio/MuteSwitch';
import { SoundPresenter } from './audio/SoundPresenter';
import { FINALE } from './config/finale';
import { REGULARS } from './config/guests';
import { computeLayout, onButton } from './config/layout';
import { Session } from './logic/Session';
import { EventBus } from './shared/events';
import type { DaySnapshot, GameEvents } from './shared/types';
import { FinaleView, type FilmDirector } from './view/FinaleView';
import { HandHint } from './view/HandHint';
import { CALM } from './view/motion';
import { PictureQueue } from './view/pictures';
import { label } from './view/text';

const params = new URLSearchParams(location.search);
const start = Math.max(0,Math.min(FINALE.length,Math.floor(Number(params.get('shot')) || 1))-1);
const calm = params.has('calm') ? params.get('calm') === '1' : CALM;
const seek = params.has('t') ? Math.max(0,Math.min(FINALE[start].seconds,Number(params.get('t'))||0)) : undefined;
const stage = document.getElementById('stage')!;

class Preview extends Phaser.Scene {
  private draw!: (dt: number) => void;
  create(): void {
    const bus = new EventBus<GameEvents>(), mute = new MuteSwitch(), sound = new SoundPresenter(bus,mute);
    const bowl = new Session(bus).snapshot;
    const pictures = new PictureQueue(this);
    const hint = new HandHint(this);
    const state = {
      home: false, paused: false, film: { shot: start, again: false } as DaySnapshot['film'],
      garden: { porch: true, cherry: true, sign: true } as const,
      friends: Object.fromEntries(REGULARS.map((id,i) => [id,i+1])),
    };
    const director: FilmDirector = {
      nextShot() {
        if (!state.film) return;
        const shot = state.film.shot+1;
        if (shot===FINALE.length) return this.skipFilm();
        state.film = { shot, again: false };
        bus.emit('film',{shot});
      },
      pressPaw() { bus.emit('pawPrint',undefined); },
      skipFilm() { state.film = null; view.close(); sound.rest(true); },
      watchFilm() { state.film = { shot:start, again:true }; sound.rest(false); },
    };
    const view = new FinaleView(this,pictures,director,sound,()=>({ bowls:852,peels:23,golden:34 }),calm,seek);
    const audio = label(this,15).setDepth(100), pause = label(this,16).setDepth(100);
    const overlay = label(this,25).setDepth(101).setBackgroundColor('#fff6e6').setPadding(20,12);
    for (const b of [audio,pause]) b.setBackgroundColor('#fff6e6').setPadding(5,8);
    const fit = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      const layout = computeLayout(w,h,{left:0,top:0,right:0,bottom:0},1);
      this.scale.resize(w,h);
      hint.layout(layout);
      view.layout(layout);
      audio.setPosition(layout.mute.x,layout.mute.y);
      pause.setPosition(layout.pause.x,layout.pause.y);
      overlay.setPosition(w/2,h/2);
      return layout;
    };
    let layout = fit();
    const tap = (event: PointerEvent) => {
      const portrait = innerHeight>innerWidth;
      const x = portrait ? event.clientY : event.clientX, y = portrait ? innerWidth-event.clientX : event.clientY;
      if (onButton(layout.mute,x,y)) {
        mute.muted = !mute.muted;
        sound.obeyMute();
      } else if (!state.film) director.watchFilm();
      else if (state.paused || onButton(layout.pause,x,y)) {
        state.paused = !state.paused;
        sound.rest(state.paused);
      } else view.tap(view.onSkip(x,y));
    };
    stage.addEventListener('pointerup',tap);
    this.draw = dt => {
      if (stage.clientWidth!==layout.width || stage.clientHeight!==layout.height) layout = fit();
      sound.update(bowl,dt);
      view.update(state,dt);
      audio.setText(mute.muted?'Off':'On');
      pause.setText('Ⅱ');
      overlay.setVisible(state.paused || !state.film).setText(state.paused?'Continue':'Watch again');
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stage.removeEventListener('pointerup',tap);
      view.destroy(); pictures.stop(); hint.destroy(); sound.destroy();
    });
  }

  override update(_time: number, dt: number): void { this.draw(dt); }
}

new Phaser.Game({ type: Phaser.AUTO, parent: stage, backgroundColor: '#fff6e6', scene: Preview, banner:false,
  scale: { mode: Phaser.Scale.NONE, width:stage.clientWidth, height:stage.clientHeight },
  audio:{noAudio:true}, input:{mouse:false,touch:false,keyboard:false} });
