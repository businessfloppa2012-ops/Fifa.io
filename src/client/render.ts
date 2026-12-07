import {FIELD,clamp,getClub} from '../shared/match.ts';
import type {Snapshot,Side} from '../shared/match.ts';
import {byId} from '../shared/roster.ts';

const people = ['#efbc8a','#b37858','#754a3b','#d68c57','#f0cbab','#a96147'];
const hair = ['#231b2b','#35202b','#251d22','#654231','#512b31','#191626'];
type Ctx = CanvasRenderingContext2D;
export type Visuals = {zoom:number; motion:boolean; contrast:boolean; quality:'High'|'Low'};

function speck(i:number) {return ((Math.imul(i ^ 7349,44389771)>>>0)%1003)/1003;}
function oval(ctx:Ctx,x:number,y:number,rx:number,ry:number,color:string) {
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
}
function scene(stadium:string) {
  const canvas=document.createElement('canvas');canvas.width=1250;canvas.height=925;
  const c=canvas.getContext('2d')!;
  const amber=stadium==='Sunset Bowl';
  c.translate(100,120);
  c.fillStyle=amber?'#231c35':'#111a33';c.fillRect(-100,-120,1250,925);
  for(let r=0;r<10;r++){
    for(const top of [true,false]) {
      const y=top?-112+r*7:FIELD.h+58+r*7;
      c.fillStyle=r%2?'#26304a':'#182139';c.fillRect(-85,y,1220,7);
      for(let i=0;i<203;i++){
        const x=-85+i*6;
        if(i%27>23 || speck(i+r*231+(top?0:6200))<.2)continue;
        c.fillStyle=['#86659d','#6e83ac','#df8a9b','#58b5af','#dac9b5','#4e528b'][Math.floor(speck(i*12+r*18)*6)];
        c.fillRect(x,y+1,2,2);c.globalAlpha=.55;c.fillRect(x-1,y+3,4,3);c.globalAlpha=1;
      }
    }
  }
  c.fillStyle='#303954';c.fillRect(-82,-48,1212,4);c.fillRect(-82,FIELD.h+53,1212,3);
  c.fillStyle='#11273a';c.fillRect(-67,-37,FIELD.w+134,FIELD.h+74);
  c.fillStyle='#263b46';c.fillRect(-70,-39,FIELD.w+140,2);c.fillRect(-70,FIELD.h+37,FIELD.w+140,2);
  const sponsors=['NORTHLINE','VOLT//','BOX TO BOX','AURORA SPORT','STAND 90','MIRA'];
  for(let i=0;i<12;i++){
    const x=-42+i*95, ink=i%3===0?'#5f50a6':i%3===1?'#1d6b70':'#422c71';
    c.fillStyle=ink;c.fillRect(x,-34,92,14);c.fillRect(x,FIELD.h+20,92,14);
    c.fillStyle='#d9d8eb';c.font='bold 8px monospace';c.textAlign='center';
    c.fillText(sponsors[i%6],x+46,-24);c.fillText(sponsors[(i+2)%6],x+46,FIELD.h+30);
  }
  c.fillStyle=amber?'#456f3a':'#236050';c.fillRect(-19,-17,FIELD.w+38,FIELD.h+34);
  for(let i=0;i<12;i++){
    c.fillStyle=amber?(i%2?'#40783f':'#4a8546'):(i%2?'#25745b':'#2a8061');
    c.fillRect(i*87.5,0,87.5,FIELD.h);
  }
  for(let i=0;i<9600;i++){
    const x=speck(i*5)*FIELD.w,y=speck(i*7+9)*FIELD.h;
    c.fillStyle=i%3?'#d9ffa414':'#081d3429';c.fillRect(x,y,i%5===0?3:1.5,1.4);
  }
  c.strokeStyle='#d9f7d6a9';c.lineWidth=2.3;
  c.strokeRect(0,0,FIELD.w,FIELD.h);
  c.beginPath();c.moveTo(FIELD.w/2,0);c.lineTo(FIELD.w/2,FIELD.h);c.stroke();
  c.beginPath();c.arc(FIELD.w/2,FIELD.h/2,90,0,6.284);c.stroke();
  oval(c,FIELD.w/2,FIELD.h/2,3,3,'#e3f7cb');
  for(const edge of [0,FIELD.w]){
    const d=edge===0?1:-1;
    c.strokeRect(edge,FIELD.h/2-162,d*163,324);c.strokeRect(edge,FIELD.h/2-76,d*58,152);
    oval(c,edge+d*108,FIELD.h/2,3,3,'#e3f7cb');
    c.beginPath();c.arc(edge+d*108,FIELD.h/2,90,edge===0?-.90:Math.PI-.90,edge===0?.90:Math.PI+.90);c.stroke();
    for(const y of [0,FIELD.h]){
      c.beginPath();
      const angle=edge===0 ? y===0?0:Math.PI*1.5 : y===0?Math.PI*.5:Math.PI;
      c.arc(edge,y,13,angle,angle+Math.PI*.5);c.stroke();
      c.fillStyle='#ffcd6a';c.fillRect(edge-1,y-11,8,5);c.fillStyle='#f5f4e2';c.fillRect(edge-1,y-11,1.5,11);
    }
  }
  c.fillStyle='#e7faf79c';c.fillRect(395,FIELD.h+40,100,1);c.fillRect(555,FIELD.h+40,100,1);
  c.fillStyle='#425674';c.fillRect(395,FIELD.h+42,100,8);c.fillRect(555,FIELD.h+42,100,8);
  return canvas;
}
export function footballer(c:Ctx,x:number,y:number,t:number,look:number,kit:{main:string;shade:string;shorts:string},action='run',speed=1,flip=false) {
  const skin=people[look%people.length],tone=hair[(look+Math.floor(look/9))%hair.length];
  const stride=speed>.12 ? Math.round(Math.sin(t*14+look)*clamp(speed*2.5,1.5,4)) : 0;
  const dive=action==='dive'||action==='slide';
  const kick=action==='kick';
  const leap=action==='celebrate'?Math.abs(Math.sin(t*10))*7:action==='skill'?2:0;
  oval(c,x+2,y+3,12,5,'#04122468');
  c.save();c.translate(Math.round(x),Math.round(y-leap));if(flip)c.scale(-1,1);
  if(dive)c.rotate(action==='dive'?-.95:-1.05);
  c.fillStyle='#111a2d';c.fillRect(-7,-28,14,8);c.fillRect(-11,-19,22,11);
  c.fillStyle=kit.shade;c.fillRect(-8,-19,16,13);c.fillRect(-11,-17,5,7);c.fillRect(6,-18,5,8);
  c.fillStyle=kit.main;c.fillRect(-7,-20,14,8);c.fillRect(-8,-19,3,5);c.fillRect(8,-18,2,4);
  c.fillStyle='#f7edcd';c.fillRect(-2,-19,4,2);c.fillRect(5,-17,2,2);
  c.fillStyle=skin;c.fillRect(-10,-11+Math.round(stride/2),3,5);c.fillRect(8,-11-Math.round(stride/2),3,5);
  if(action==='celebrate'){c.fillRect(-12,-24,3,12);c.fillRect(9,-24,3,13);}
  c.fillStyle=kit.shorts;c.fillRect(-7,-9,14,6);c.fillRect(-6,-5,5,4);c.fillRect(2,-5,5,4);
  c.fillStyle=skin;c.fillRect(-6+stride,-5,4,6);c.fillRect(kick?8:2-stride,-4,4,5);
  c.fillStyle=kit.main;c.fillRect(-6+stride,-1,4,4);c.fillRect(kick?9:2-stride,-1,4,4);
  c.fillStyle='#172236';c.fillRect(-6+stride,2,6,3);c.fillRect(kick?10:2-stride,2,6,3);
  c.fillStyle=skin;c.fillRect(-5,-30,11,10);c.fillRect(-4,-21,8,3);c.fillRect(5,-26,3,4);
  c.fillStyle=tone;c.fillRect(-6,-31,11,4);c.fillRect(-6,-28,4,7);c.fillRect(-4,-33,7+(look%3),3);
  c.fillStyle='#ffffff30';c.fillRect(-3,-31,5,1);
  c.fillStyle='#302125';c.fillRect(4,-26,1.5,1.5);
  c.restore();
}
export function portrait(canvas:HTMLCanvasElement,look:number) {
  canvas.width=42;canvas.height=47;
  const c=canvas.getContext('2d')!;
  c.translate(21,14);c.scale(1.55,1.55);
  footballer(c,0,25,0,look,{main:'#7781b9',shade:'#3d477e',shorts:'#212b50'},'run',0);
}

export class Pitch {
  private art?: HTMLCanvasElement;
  private stadium='';
  private x=FIELD.w/2;
  private y=FIELD.h/2;
  private frame=0;
  private w=0;
  private h=0;
  private scale=1;
  private ct:Ctx;
  private canvas:HTMLCanvasElement;
  private radar:HTMLCanvasElement;
  constructor(canvas:HTMLCanvasElement, radar:HTMLCanvasElement) {this.canvas=canvas;this.radar=radar;this.ct=canvas.getContext('2d')!;}
  draw(s:Snapshot,side:Side,visuals:Visuals,now:number) {
    const {canvas,ct:c}=this,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(this.stadium!==s.config.stadium){this.stadium=s.config.stadium;this.art=scene(this.stadium);}
    const pixelRatio=Math.min(visuals.quality==='High'?1.5:1,window.devicePixelRatio||1);
    if(this.w!==w||this.h!==h||this.scale!==pixelRatio){
      this.w=w;this.h=h;this.scale=pixelRatio;canvas.width=Math.round(w*pixelRatio);canvas.height=Math.round(h*pixelRatio);
    }
    c.setTransform(pixelRatio,0,0,pixelRatio,0,0);c.fillStyle='#111a33';c.fillRect(0,0,w,h);
    c.imageSmoothingEnabled=false;
    const p=s.players[s.selected[side]], dt=clamp((now-this.frame)/16.7,.5,3);this.frame=now;
    const fit=Math.min(w/1155,h/820);
    const wide=w/h>1.35;
    const scale=fit*(wide?Math.max(1.21,Math.min(1.62,w/h/1.35)):1.04)*(visuals.zoom/100);
    const onBall=s.ball.owner<0?.73:.58;
    const x=s.ball.x*onBall+(p?.x??s.ball.x)*(1-onBall);
    const y=s.ball.y*onBall+(p?.y??s.ball.y)*(1-onBall);
    const chase=visuals.motion?Math.min(1,.075*dt):1;
    const reachX=Math.min(305,Math.max(0,580-w/scale/2)),reachY=Math.min(250,Math.max(0,412-h/scale/2));
    this.x+=(clamp(x,FIELD.w/2-reachX,FIELD.w/2+reachX)-this.x)*chase;
    this.y+=(clamp(y,FIELD.h/2-reachY,FIELD.h/2+reachY)-this.y)*chase;
    c.save();c.translate(w/2,h/2);c.scale(scale,scale);c.translate(-this.x,-this.y);
    if(this.art)c.drawImage(this.art,-100,-120);
    const t=visuals.motion?now/1000:0;
    const isGoal=s.phase==='Goal';
    for(const x of [0,FIELD.w]) this.net(c,x,t,isGoal);
    const ref={x:clamp(s.ball.x*.64+150,60,FIELD.w-70),y:clamp(s.ball.y*.67+134,35,FIELD.h-45)};
    footballer(c,ref.x,ref.y,t,17,{main:'#ffd65e',shade:'#9c6134',shorts:'#3d3142'},'run',.3);
    const ordered=s.players.filter(p=>!p.out).sort((a,b)=>a.y-b.y);
    for(const athlete of ordered){
      const card=byId.get(athlete.card);
      const colors=getClub(s.config,athlete.team);
      const kit=athlete.role==='GK'?{main:athlete.team?'#ffc471':'#a298ff',shade:'#52436e',shorts:'#262940'}:
        visuals.contrast ? {main:athlete.team?'#ffcc47':'#64b9ff',shade:'#2f4c6b',shorts:'#17243f'} : colors;
      if(athlete.id===s.selected[side]){
        c.strokeStyle='#dfff84';c.lineWidth=2.5;c.beginPath();c.ellipse(athlete.x,athlete.y+3,15,7,0,0,6.284);c.stroke();
      }
      footballer(c,athlete.x,athlete.y,t,card?.look??0,kit,athlete.action,Math.hypot(athlete.vx,athlete.vy)/140,athlete.dx<0);
      if(athlete.id===s.selected[side]){
        c.fillStyle='#d1ff67';c.beginPath();c.moveTo(athlete.x-6,athlete.y-44);c.lineTo(athlete.x+6,athlete.y-44);c.lineTo(athlete.x,athlete.y-36);c.fill();
      }
    }
    const {x:bx,y:by,z}=s.ball;
    oval(c,bx+z*.16,by+3,7,3,'#06182888');oval(c,bx,by-z,6.6,6.6,'#182237');oval(c,bx,by-z,5.3,5.3,'#f5efd9');
    c.fillStyle='#2c3048';c.fillRect(bx-1,by-z-2,3,3);c.fillRect(bx-4,by-z+1,2,2);
    c.restore();
    if(s.config.weather!=='Clear' && visuals.motion){
      c.strokeStyle=s.config.weather==='Rain'?'#c6e4ff68':'#f3f1ffba';c.beginPath();
      for(let i=0;i<(visuals.quality==='High'?105:44);i++){
        const x=(speck(i)*w+t*(s.config.weather==='Rain'?91:13))%w,y=(speck(i*19)*h+t*(s.config.weather==='Rain'?740:44))%h;
        c.moveTo(x,y);c.lineTo(x+(s.config.weather==='Rain'?-4:1.5),y+(s.config.weather==='Rain'?13:2));
      }
      c.stroke();
    }
    this.map(s);
  }
  private net(c:Ctx,x:number,t:number,goal:boolean){
    const d=x===0?-1:1,y=(FIELD.h-FIELD.mouth)/2, height=FIELD.mouth;
    const depth=30+(goal&&((x===0&&this.x<FIELD.w/2)||(x!==0&&this.x>FIELD.w/2))?Math.sin(t*30)*4:0);
    c.fillStyle='#d3f8ff1e';c.fillRect(x,y,d*depth,height);
    c.strokeStyle='#d8efffa2';c.lineWidth=1;c.beginPath();
    for(let i=0;i<height;i+=9){c.moveTo(x,y+i);c.lineTo(x+d*depth,y+i);}
    for(let i=0;i<depth;i+=6){c.moveTo(x+d*i,y);c.lineTo(x+d*i,y+height);}
    c.stroke();c.strokeStyle='#f7f1e3';c.lineWidth=3;c.strokeRect(x,y,d*depth,height);
  }
  private map(s:Snapshot) {
    const c=this.radar.getContext('2d')!,w=this.radar.width,h=this.radar.height;
    c.clearRect(0,0,w,h);c.fillStyle='#101c2de8';c.fillRect(0,0,w,h);
    c.strokeStyle='#9fbece71';c.strokeRect(4,4,w-8,h-8);c.beginPath();c.moveTo(w/2,4);c.lineTo(w/2,h-4);c.stroke();
    for(const p of s.players){
      if(p.out)continue;
      const x=4+p.x/FIELD.w*(w-8),y=4+p.y/FIELD.h*(h-8);
      if(p.team){c.fillStyle='#ff809e';c.fillRect(x-2,y-2,4,4);}else oval(c,x,y,2.3,2.3,'#75f4c9');
    }
    oval(c,4+s.ball.x/FIELD.w*(w-8),4+s.ball.y/FIELD.h*(h-8),2.9,2.9,'#fff');
  }
}
