/** Temporary fallback for missing layers at the painter’s exact canvas sizes. */
import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { SIZES, type Painting } from '../config/finale';
import { drawPaw, ellipse, finish, line } from './ArtSheet';
import { INK, PAINT } from './palette';

export function standIn(scene: Phaser.Scene, key: ArtName): void {
  if (!(key in SIZES)) return;
  const [w,h] = SIZES[key as Painting];
  const texture = scene.textures.createCanvas(key,w,h)!;
  const p = texture.context;
  const cream = PAINT.cream, blue = '#697da8', pink = '#f5bdb3', green = '#95c8aa', wood = '#eac69e';
  const colours = [pink,blue,green,'#cc98a9','#9ca1cb','#edb373'];
  const oval = (x:number,y:number,a:number,b:number,c:string,edge=true) => {
    ellipse(p,x,y,a,b); finish(p,c,edge?INK:null,8);
  };
  const rect = (x:number,y:number,a:number,b:number,c:string,r=24) => {
    p.beginPath(); p.roundRect(x,y,a,b,r); finish(p,c,INK,9);
  };
  const ground = (c:string,d=c) => {
    const g = p.createLinearGradient(0,0,0,h); g.addColorStop(0,c); g.addColorStop(1,d);
    p.fillStyle=g; p.fillRect(0,0,w,h);
  };
  function cat(x:number,foot:number,size:number,coat:string,back=false,closed=false,fur:string=cream) {
    // Same 460-wide head and 710-high silhouette as docs/cat-reference-{front,back}.
    p.save(); p.translate(x,foot); p.scale(size/710,size/710);
    rect(-218,-368,436,344,coat,152);
    for (const s of [-1,1]) {
      oval(s*76,-42,61,39,fur);
      p.save(); p.scale(s,1); p.beginPath(); p.moveTo(39,-570);
      p.quadraticCurveTo(171,key.endsWith('-ear') && s===1 ? -661 : -836,201,-526);
      finish(p,fur,INK,12); p.restore();
    }
    oval(0,-470,230,164,fur);
    if (!back) {
      for (const s of [-1,1]) {
        const eye=s*92;
        if (closed) { p.beginPath(); p.arc(eye,-432,28,Math.PI,2*Math.PI); finish(p,null,INK,11); }
        else oval(eye,-448,14,18,INK,false);
        oval(s*132,-400,27,12,pink,false);
      }
      oval(0,-427,12,9,INK,false);
    }
    p.restore();
  }
  function print(x:number,y:number,size:number,c:string) {
    p.save(); p.translate(x,y); drawPaw(p,size,c); p.restore();
  }
  function cup(x:number,y:number,s:number) {
    p.save(); p.translate(x,y); p.scale(s,s);
    rect(-240,-142,480,311,cream,127); oval(0,-102,234,77,green);
    if (key==='end-seam') line(p,[-100,-20,-80,20,-105,92,-45,166],PAINT.goldShade,11);
    p.restore();
  }
  function family(y:number,s:number) {
    p.save(); p.translate(w/2,y); p.scale(s,s);
    cat(-431,0,607,pink,false,key.endsWith('smile')); cat(431,0,607,blue);
    oval(0,-22,184,48,'#de9393'); oval(0,-206,122,167,key.endsWith('smile')?'#ffe39b':'#e8b497');
    rect(-118,-338,236,51,blue); for (const x of [-72,0,72]) print(x,-211,2.5,PAINT.seal);
    p.restore();
  }
  p.lineJoin=p.lineCap='round';
  switch (key) {
    case 'end-sky': case 'end-low-sky': ground('#47598a','#fed1bc'); break;
    case 'end-valley': case 'end-lawn':
      if (key==='end-lawn') ground('#96b9db','#fee0c9');
      oval(460,870,1270,635,'#798aaa'); oval(1670,901,1250,583,'#68928c');
      oval(900,960,1800,511,'#88a97e'); break;
    case 'end-house':
      rect(155,303,740,300,wood); rect(116,567,831,58,wood);
      for (const x of [292,750]) rect(x-102,335,204,226,cream,4);
      p.beginPath(); p.moveTo(74,326); p.lineTo(226,158); p.lineTo(826,158); p.lineTo(983,326);
      p.closePath(); finish(p,blue,INK,10); break;
    case 'end-door':
      rect(0,-80,w,203,blue); for (const x of [0,1820]) rect(x,-20,180,1100,'#956956'); break;
    case 'end-back-hana': case 'end-back-hana-ear': case 'end-back-chasen':
      cat(380,1090,1010,key.endsWith('chasen')?blue:pink,true); break;
    case 'end-garden-night': case 'end-way-1': case 'end-way-2': case 'end-way-3': case 'end-way-4':
      ground('#454b7c','#d69e9b');
      for(let i=0;i<12;i++) oval(i*200,600,185,140+(i%3)*58,'#698d87');
      rect(-60,613,w+120,482,'#b3a2a0');
      for(let i=0;i<6;i++) oval(i*247,830-88*(i%2),106,17,'#debcaa',false);
      break;
    case 'end-seam': ground(wood); cup(1000,500,1.54); break;
    case 'end-table':
      ground(wood);
      for(let i=0;i<10;i++) {
        const x=315+341*(i%5), y=i<5?468:943;
        oval(x,y,119,119,cream); oval(x,y,94,94,colours[i%6]);
      }
      oval(1000,700,101,101,PAINT.gold); oval(1000,700,90,90,green); break;
    case 'end-low-truck': case 'end-truck': case 'end-truck-far':
      p.scale(w/1500,h/1000);
      for(const x of [316,1173]) oval(x,806,129,129,'#726172');
      rect(83,233,1334,572,green,106); rect(161,329,296,221,'#dcedfa');
      rect(529,304,822,302,cream); rect(717,112,334,151,wood); print(880,190,5,blue);
      for(const x of [866,947]) print(x,696,2.65,'#b7806c');
      if(key!=='end-low-truck') print(1020,696,2.65,PAINT.seal);
      break;
    case 'end-low-cloth': case 'end-cloth-fly':
      rect(30,87,w-60,865,'#bbcad9',205);
      for(let i=1;i<6;i++) line(p,[w*i/6,132,w*i/6-55,763],'#a0b3ce',35); break;
    case 'end-grass':
      oval(1100,501,1700,353,'#b1ca89',false); rect(1370,49,198,142,PAINT.seal);
      rect(1405,4,48,109,cream); rect(1465,15,49,80,pink); break;
    case 'end-tug-1': case 'end-tug-2':
      cat(key.endsWith('2')?139:211,374,364,blue,true,false,'#b9b4bd'); break;
    case 'end-paint':
      ground(green); rect(398,165,1327,497,'#f2d59e',133);
      print(840,405,14,'#ce9379'); print(1166,417,9,'#d39f83'); break;
    case 'end-print': print(150,140,11,'#d36a59'); break;
    case 'end-saucer': oval(210,130,198,95,cream); oval(210,115,173,70,PAINT.seal); break;
    case 'end-press-1': case 'end-press-2':
      cat(462,979,950,blue,false,key.endsWith('2')); oval(111,key.endsWith('2')?305:539,92,85,cream); break;
    case 'end-crowd-back': case 'end-crowd-front':
      for(let i=0;i<11;i++) if(key.endsWith('back') || i<4 || i>8) cat(97+i*160,397,232,colours[i%6],false,i%3===0);
      if (key.endsWith('front')) cat(1220,397,232,pink,false,true);
      break;
    case 'end-middle': family(372,.52); break;
    case 'end-mugi-run': case 'end-mugi-fall': cat(210,396,key.endsWith('run')?388:313,green,false,key.endsWith('fall'),wood); break;
    case 'end-three': case 'end-three-smile': ground('#b8d6ea','#f3dfc2'); family(733,1); break;
    case 'end-clock': oval(450,393,338,338,cream); line(p,[450,126,450,393,630,499],INK,32); oval(450,772,76,71,PAINT.gold); break;
    case 'end-lemon-1': case 'end-lemon-2': cat(450,891,880,green,false,key.endsWith('2'),wood); cup(426,619,.64); break;
    case 'end-drop': cup(350,350,1); break;
    case 'end-seven-1': case 'end-seven-2':
      ground('#fae6cd',wood); cat(608,684,557,pink); cat(1392,684,557,green,false,false,wood);
      for(let i=0;i<7;i++) oval(1000+Math.sin(i*2)*(key.endsWith('1')?139:46),650+Math.cos(i)*42,33,21,cream);
      break;
    case 'end-sign': ground('#a97762'); rect(512,347,976,306,wood); break;
    case 'end-land':
      ground('#a8cbdf','#fce4bc'); oval(1000,368,102,102,'#ffedbb',false);
      for (let i=0;i<6;i++) oval(i%2?1540:470,1094+269*i,1663,579,i%2?'#9dc199':'#bfd49e');
      line(p,[929,2270,1200,1520,950,1250,1140,1070],'#eed7b5',115);
      rect(598,1470,330,208,wood); rect(711,1523,118,108,blue); rect(556,1423,411,81,blue); break;
    case 'end-clouds':
      for (const x of [192,457,1550,1820]) oval(x,408,227,54,'#fff6eac7',false); break;
    default: rect(29,14,242,486,colours[Number(key.at(-1))-1],113);
  }
  texture.refresh();
}
