import {BALL_RADIUS,FIELD,clamp,getClub} from '../shared/match.ts';
import type {Input,Snapshot,Side} from '../shared/match.ts';
import {byId} from '../shared/roster.ts';
import {featuredByCard,featuredCards} from '../shared/featured.ts';
import {clips,facing,poseFor,SpriteAtlas} from './sprites.ts';
import {FootballerSprites,clubKit,nationalKit} from './footballer-art.ts';
import type {Kit,Pose} from './sprites.ts';
import {divePose,keeperVolumes} from '../shared/keeper.ts';
export {portrait} from './sprites.ts';

type Player=Snapshot['players'][number];
type Ctx=CanvasRenderingContext2D;
export const cameras=['Broadcast','Wide','Tactical','Classic Retro','Close','Full Pitch','Touchline'] as const;
export type Visuals={zoom:number;motion:boolean;contrast:boolean;quality:'High'|'Medium'|'Low';
  camera:typeof cameras[number];playerSize:number;touchDevice:boolean};
const PALETTE={cream:'#ebedc5',ink:'#13263a',shade:'#163c3c',grass:['#287851','#2c8257'],stands:['#203654','#152b45'],fans:['#f0cb87','#bae2cd','#77779a','#d1837a','#5bb398','#f1e4bc']};
const SCALE=.46, PITCH_X=56, PITCH_Y=70;
const px=(n:number)=>Math.round(n*SCALE);
function fill(c:Ctx,color:string,x:number,y:number,w:number,h:number){c.fillStyle=color;c.fillRect(x,y,w,h);}
function noise(i:number){return (Math.imul(i+29187,4262896707)>>>0)%137;}
function scene(stadium:string){
  const canvas=document.createElement('canvas');
  canvas.width=px(FIELD.w)+PITCH_X*2;canvas.height=px(FIELD.h)+PITCH_Y+64;
  const c=canvas.getContext('2d',{alpha:false})!;
  const sunset=stadium==='Sunset Bowl';
  fill(c,sunset?'#392443':PALETTE.ink,0,0,canvas.width,canvas.height);
  for(let row=0;row<6;row++){
    for(const edge of [8,canvas.height-48]){
      const y=edge+row*7;
      fill(c,PALETTE.stands[row%2],0,y,canvas.width,7);
      for(let x=7;x<canvas.width-5;x+=6){
        const index=noise(x+row*121+edge);
        if(index<18||x%150<7)continue;
        fill(c,PALETTE.fans[index%6],x,y+3,3,3);
        fill(c,index%3===0?'#774e44':'#c58e71',x+1,y+1,2,2);
      }
    }
  }
  const width=px(FIELD.w),height=px(FIELD.h),mid=px(FIELD.h/2);
  c.translate(PITCH_X,PITCH_Y);
  fill(c,'#dfb673',-48,-16,width+96,3);
  fill(c,'#16463c',-48,-13,width+96,height+26);
  for(let strip=0;strip<12;strip++){
    const x=px(FIELD.w*strip/12),next=px(FIELD.w*(strip+1)/12);
    fill(c,sunset?(strip%2?'#54753e':'#5b8045'):PALETTE.grass[strip%2],x,0,next-x,height);
  }
  for(let i=0;i<1000;i++)fill(c,i%2?'#ffffff10':'#0d3f4350',(i*37+noise(i)*13)%width,(i*83+noise(i)*7)%height,2,1);
  c.strokeStyle=PALETTE.cream;c.lineWidth=1;
  c.strokeRect(.5,.5,width,height);
  const center=px(FIELD.w/2);
  fill(c,PALETTE.cream,center,0,1,height);
  c.beginPath();c.arc(center+.5,mid+.5,px(FIELD.centerRadius),0,2*Math.PI);c.stroke();
  fill(c,PALETTE.cream,center-1,mid-1,3,3);
  for(const end of [0,width]){
    const dir=end===0?1:-1;
    c.strokeRect(end+.5,mid-px(FIELD.boxHalfWidth)+.5,dir*px(FIELD.boxDepth),px(FIELD.boxHalfWidth*2));
    c.strokeRect(end+.5,mid-px(FIELD.sixHalfWidth)+.5,dir*px(FIELD.sixDepth),px(FIELD.sixHalfWidth*2));
    fill(c,PALETTE.cream,end+dir*px(FIELD.penalty)-1,mid-1,3,3);
    c.beginPath();c.arc(end+dir*px(FIELD.penalty)+.5,mid+.5,px(FIELD.centerRadius),end===0?-.92:Math.PI-.92,end===0?.92:Math.PI+.92);c.stroke();
    for(const top of [0,height]){
      c.beginPath();
      const quadrant=end===0?(top===0?0:1.5):(top===0?.5:1);
      c.arc(end+.5,top+.5,6,Math.PI*quadrant,Math.PI*(quadrant+.5));c.stroke();
      fill(c,PALETTE.cream,end-1,top-8,1,8);fill(c,'#f9b855',end,top-8,5,3);
    }
    const goal=px(FIELD.mouth),y=mid-Math.round(goal/2),x=Math.min(end,end+dir*-14);
    fill(c,'#91baa96b',x,y,14,goal);
    for(let j=4;j<goal;j+=5)fill(c,'#c0dbb993',x,y+j,14,1);
    for(let i=4;i<14;i+=4)fill(c,'#c0dbb993',x+i,y,1,goal);
    c.strokeStyle=PALETTE.cream;c.strokeRect(x+.5,y+.5,14,goal);c.strokeStyle=PALETTE.cream;
  }
  c.font='bold 7px monospace';c.textAlign='center';
  for(let i=0;i<8;i++){
    fill(c,i%2?'#eac577':'#244466',i*78-34,-29,75,11);
    c.fillStyle=i%2?'#142234':'#f9e9bd';
    c.fillText(['RETRO LEAGUE','MATCHDAY','THE TERRACE','NIGHT PARK','AURORA','STAND 90','TOUCHLINE','RETRO LEAGUE'][i],i*78+3,-21);
  }
  for(const x of [146,295]){fill(c,'#9aacb2',x,height+25,43,2);fill(c,'#263c58',x,height+27,43,6);}
  return canvas;
}

interface FrameStatus{pose:Pose;tick:number;windup:boolean}
export class Pitch {
  private canvas:HTMLCanvasElement;
  private radar:HTMLCanvasElement;
  private c:Ctx;
  private atlas=new SpriteAtlas();
  private footballers=new FootballerSprites();
  private keeperKits:Kit[]=[{main:'#efb850',shade:'#985b32',shorts:'#342942'},{main:'#af9cf0',shade:'#5a4c9b',shorts:'#2a264c'}];
  private actors:(FrameStatus|undefined)[]=[];
  private art?:HTMLCanvasElement;
  private stadium='';
  private cameraX=FIELD.w/2;
  private cameraY=FIELD.h/2;
  private clock=0;
  private scale=1;
  private depthScale=1;
  private centerX=0;
  private centerY=0;
  private cssScale=1;
  private viewWidth=0;
  private viewHeight=0;
  private spriteSize=24;
  private radarTick=-99;
  private officialArt=new Image();
  private referee={x:FIELD.w/2-85,y:FIELD.h/2+70};
  private lastTick=-1;
  private debugKeeper=false;
  private previousBall?:Snapshot['ball'];
  constructor(canvas:HTMLCanvasElement,radar:HTMLCanvasElement){
    this.canvas=canvas;this.radar=radar;this.c=canvas.getContext('2d',{alpha:false})!;
    this.officialArt.src='/art/referees.png';
    this.debugKeeper=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('keeper');
  }
  private x(x:number){return Math.round(this.centerX+(x-this.cameraX)*this.scale);}
  private y(y:number){return Math.round(this.centerY+(y-this.cameraY)*this.depthScale);}
  draw(s:Snapshot,side:Side,v:Visuals,now:number,replay=false,aim?:Input,kits?:[boolean,boolean]){
    const {canvas,c}=this,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    this.viewWidth=w;this.viewHeight=h;
    const targetHeight=v.quality==='High'?520:v.quality==='Medium'?408:272;
    const targetWidth=v.quality==='High'?1080:v.quality==='Medium'?850:620;
    const ratio=Math.min(1,targetHeight/h,targetWidth/w);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;c.imageSmoothingEnabled=false;}
    this.cssScale=w/width;
    if(!this.art||this.stadium!==s.config.stadium){this.stadium=s.config.stadium;this.art=scene(this.stadium);}
    const follow=s.players[s.selected[side]],ball=s.ball;
    const factor:Record<Visuals['camera'],number>={Broadcast:1,Wide:.71,Tactical:.8,'Classic Retro':.93,Close:1.23,Touchline:1.12,'Full Pitch':1};
    const fit=Math.min(width/660,height/660),full=v.camera==='Full Pitch'&&!replay;
    const scale=(full?Math.min(width/(FIELD.w+100),height/(FIELD.h+112)):
      (fit*(width>height*1.24?1.64:1.74))*factor[v.camera])*(v.zoom/100)*(replay?1.14:s.restart?.kind==='Penalty'?1.14:1);
    this.scale=scale;
    this.depthScale=scale*(width>height*1.24?.73:.86);
    this.centerX=width/2;this.centerY=height*.54;
    const followX=follow?.x??ball.x,followY=follow?.y??ball.y;
    const x=followX+clamp((ball.x-followX)*.58,-width*.34/scale,width*.34/scale);
    const y=followY+clamp((ball.y-followY)*.55,-height*.31/this.depthScale,height*.31/this.depthScale);
    const ease=v.motion?1-Math.exp(-5.5*Math.min(.16,Math.max(.01,(now-this.clock)/1000))):1;
    this.clock=now;
    const swingX=Math.max(0,FIELD.w/2+65-width/(2*scale)),swingY=Math.max(0,FIELD.h/2+38-height/(2*this.depthScale));
    this.cameraX+=((full?FIELD.w/2:clamp(x,FIELD.w/2-swingX,FIELD.w/2+swingX))-this.cameraX)*ease;
    this.cameraY+=((full?FIELD.h/2:clamp(y,FIELD.h/2-swingY,FIELD.h/2+swingY))-this.cameraY)*ease;
    fill(c,PALETTE.ink,0,0,width,height);
    const artScale=scale/SCALE,artDepth=this.depthScale/SCALE;
    c.drawImage(this.art,Math.round(this.x(0)-PITCH_X*artScale),Math.round(this.y(0)-PITCH_Y*artDepth),
      Math.round(this.art.width*artScale),Math.round(this.art.height*artDepth));
    if(this.lastTick>s.tick){this.actors=[];this.radarTick=-99;}
    this.lastTick=s.tick;
    if(aim&&ball.owner===s.selected[side]&&s.power[side]>0&&follow)this.guide(s,side,aim,follow);
    if(s.restart){
      const x=this.x(s.restart.spot.x),y=this.y(s.restart.spot.y);
      c.strokeStyle='#ffdb80';c.lineWidth=1;
      c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.stroke();
    }
    const ordered=s.players.filter(p=>!p.out).sort((a,b)=>a.y-b.y);
    const nominal=clamp(33*scale*this.cssScale,v.touchDevice?25:29,v.touchDevice?37:42);
    this.spriteSize=Math.round(nominal*v.playerSize/(100*this.cssScale));
    const colors=[this.kit(s,0,v,kits?.[0]),this.kit(s,1,v,kits?.[1])];
    const featured=s.config.practicePlayer&&!v.contrast?byId.get(s.config.practicePlayer):undefined;
    const useNational=s.config.practicePalette!=='club';
    const featuredKit=featured?.art?(useNational?nationalKit(featured.art):clubKit(featured.art)):undefined;
    if(featuredKit&&[1,3,5].reduce((sum,i)=>sum+Math.abs(parseInt(featuredKit.main.slice(i,i+2),16)-
      parseInt(colors[1].main.slice(i,i+2),16)),0)<205)colors[1]={main:'#f8eed7',shade:'#838dac',shorts:'#242e52'};
    if(!replay)this.drawOfficials(s);
    for(const p of ordered){
      const x=this.x(p.x),y=this.y(p.y),size=this.spriteSize;
      if(x<-size||x>width+size||y<-size||y>height+size)continue;
      const selected=p.id===s.selected[side]&&!replay;
      const card=byId.get(p.card)??featuredCards.get(p.card);
      const charged=ball.owner===p.id&&s.power[p.team]>0,kind=s.charge?.[p.team];
      const shot=kind==='shot'||kind==='power'||kind==='finesse'||kind==='chip'||kind==='low';
      const pose=charged?(shot?'shot':'pass'):poseFor(p),clip=clips[pose];
      let status=this.actors[p.id];
      if(status?.pose!==pose||status.windup!==charged){status={pose,tick:s.tick,windup:charged};this.actors[p.id]=status;}
      const time=Math.floor((clip.loop?s.tick+p.id*7:Math.max(0,s.tick-status.tick))*clip.fps/60);
      const contact=pose==='rainbow'||pose==='heel'||pose==='sombrero'?0:clip.contact??0;
      const frame=charged?0:p.action==='dive'&&p.dive&&v.motion?divePose(s.tick-p.dive.at):
        v.motion?(clip.loop?time%clip.frames.length:Math.min(time+contact,clip.frames.length-1)):Math.min(clip.contact??0,clip.frames.length-1);
      fill(c,selected?'#ffd978':'#143d40aa',x-4,y+1,9,2);
      const individual=featured&&card?.id===featured.id?featuredKit:undefined;
      const kit=individual??(p.role==='GK'?this.keeperKits[p.team]:colors[p.team]);
      const keeperAction=p.action==='dive'||p.action==='parry';
      const dir=keeperAction&&p.dive?.direction?p.dive.direction<0?'left':'right':facing(p.dx,p.dy);
      if(pose==='throw'||keeperAction||!this.footballers.draw(c,card,kit,dir,x,y,size,pose,frame,ball.owner===p.id,Boolean(individual&&useNational)))
        this.atlas.draw(c,x,y,size,card?.look??0,kit,dir,pose,frame,featuredByCard.get(p.card),p.role==='GK',card?.foot,card?.number);
      if(selected){
        const ring=Math.max(5,Math.round(size*.23));
        fill(c,PALETTE.ink,x-ring-1,y+1,ring*2+3,4);
        fill(c,'#ffd978',x-ring,y+2,ring*2+1,2);
        const top=y-Math.round(size*.97)-4;
        fill(c,PALETTE.ink,x-4,top-1,9,4);fill(c,'#ffd978',x-3,top,7,2);fill(c,'#fff3c4',x-1,top+2,3,1);
      }
    }
    const collector=s.players[ball.owner];
    const held=collector?.action==='catch'&&collector.role==='GK';
    const bx=held?this.x(collector.x)+Math.round(this.spriteSize*.22)*(collector.dx<0?-1:1):this.x(ball.x);
    const ground=held?this.y(collector.y):this.y(ball.y);
    const by=ground-(held?Math.round(this.spriteSize*.57):Math.round(ball.z*scale*.73));
    fill(c,'#17373f99',bx-2,ground,5,2);fill(c,PALETTE.ink,bx-2,by-2,5,5);
    fill(c,'#fff3d5',bx-1,by-2,3,4);fill(c,'#e4ab67',bx,by+1,1,1);
    if(v.motion&&s.config.weather!=='Clear'){
      for(let i=0;i<(v.quality==='High'?44:18);i++){
        const x=(i*89)%width,y=(i*57+Math.floor(s.tick*(s.config.weather==='Rain'?2.7:.45)))%height;
        fill(c,'#d5e8e396',x,y,1,s.config.weather==='Rain'?3:1);
      }
    }
    if(s.tick-this.radarTick>=(v.quality==='Low'?8:4)||this.radarTick<0){drawRadar(this.radar,s,v.contrast);this.radarTick=s.tick;}
    if(this.debugKeeper)this.drawKeeperDebug(s);
  }
  private drawKeeperDebug(s:Snapshot){
    const c=this.c,ball=s.ball,old=this.previousBall;
    c.save();c.lineWidth=1;
    const height=(z:number)=>z*this.scale*.73;
    for(const p of [s.players[0],s.players[11]])if(p&&!p.out){
      for(const volume of keeperVolumes(p,s.tick)){
        c.strokeStyle=volume.kind==='glove'?'#ffd164':'#76edff';
        c.beginPath();c.ellipse(this.x(volume.center.x),this.y(volume.center.y)-height(volume.center.z),
          Math.max(1,volume.size.x*this.scale),Math.max(1,volume.size.y*this.depthScale),0,0,Math.PI*2);c.stroke();
      }
    }
    const bx=this.x(ball.x),by=this.y(ball.y)-height(ball.z);
    c.strokeStyle='#f8efff';c.beginPath();
    if(old){c.moveTo(this.x(old.x),this.y(old.y)-height(old.z));c.lineTo(bx,by);}
    c.moveTo(bx+BALL_RADIUS*this.scale,by);c.arc(bx,by,BALL_RADIUS*this.scale,0,Math.PI*2);c.stroke();
    c.font='9px monospace';c.fillStyle='#fff';c.fillText('Tick '+s.tick+' · ball height '+Math.round(ball.z),8,13);
    c.restore();this.previousBall=ball;
  }
  private drawOfficials(s:Snapshot){
    const art=this.officialArt;
    if(!art.complete||!art.naturalWidth)return;
    const ball=s.ball,official=this.referee;
    const previous=official.x;
    const x=clamp(ball.x-74,30,FIELD.w-30),y=clamp(ball.y+76,32,FIELD.h-32);
    official.x+=(x-official.x)*.062;official.y+=(y-official.y)*.062;
    const decision=s.restart?.kind??s.events.findLast(e=>s.tick-e.tick<84&&e.decision)?.type;
    const card=s.events.findLast(e=>s.tick-e.tick<90&&(e.type==='Red card'||e.type==='Yellow card'))?.type;
    const walking=Math.floor(s.tick/10)%2;
    const size=Math.max(11,Math.round(this.spriteSize*1.13));
    const draw=(row:number,pose:number,x:number,y:number)=>{
      const sx=this.x(x),sy=this.y(y);
      if(sx<-size||sx>this.canvas.width+size||sy<-size||sy>this.canvas.height+size)return;
      this.c.drawImage(art,pose*64,row*64,64,64,sx-Math.round(size/2),sy-size,size,size);
    };
    draw(0,card?3:decision&&!['Throw-in','Offside','Corner'].includes(decision)?2:Math.abs(previous-official.x)>.3?walking:0,official.x,official.y);
    if(card==='Yellow card')fill(this.c,'#ffeb4a',this.x(official.x)+Math.round(size*.12),this.y(official.y)-size,3,4);
    const signal=decision==='Offside'?2:decision==='Throw-in'||decision==='Corner'?3:undefined;
    const near=ball.y>FIELD.h/2;
    draw(1,!near&&signal!==undefined?signal:walking,clamp(ball.x,20,FIELD.w/2),-13);
    draw(1,near&&signal!==undefined?signal:walking,clamp(ball.x,FIELD.w/2,FIELD.w-20),FIELD.h+18);
  }
  private kit(s:Snapshot,side:Side,v:Visuals,alternate?:boolean):Kit{
    const club=getClub(s.config,side);
    if(v.contrast)return side?{main:'#fddd65',shade:'#9e6237',shorts:'#382631'}:{main:'#79ceff',shade:'#295aab',shorts:'#193054'};
    if(alternate)return side?{main:'#f8eed7',shade:'#838dac',shorts:'#242e52'}:{main:'#27466f',shade:'#233254',shorts:'#e1c868'};
    return club;
  }
  private guide(s:Snapshot,side:Side,aim:Input,p:Player){
    const kind=s.charge?.[side],power=s.power[side],length=110+power*(kind==='shot'||kind==='power'?230:165);
    const ax=aim.x||aim.y?aim.x:p.dx,ay=aim.x||aim.y?aim.y:p.dy;
    const mag=Math.hypot(ax,ay)||1;
    for(let i=1;i<=10;i++){
      const x=s.ball.x+ax/mag*length*i/10,y=s.ball.y+ay/mag*length*i/10;
      if(x<0||x>FIELD.w||y<0||y>FIELD.h)break;
      fill(this.c,PALETTE.ink,this.x(x)-1,this.y(y)-1,4,4);
      fill(this.c,i===10?'#ffcf74':'#fcf2ce',this.x(x),this.y(y),2,2);
    }
  }
  locate(p:Player){
    const x=this.x(p.x)*this.cssScale,y=this.y(p.y)*this.cssScale;
    if(x<38||x>this.viewWidth-38||y<47||y>this.viewHeight-22)return;
    return {x,y,head:y-this.spriteSize*.97*this.cssScale};
  }
}
export function drawRadar(radar:HTMLCanvasElement,s:Snapshot,contrast=false){
  const c=radar.getContext('2d')!,w=radar.width,h=radar.height;
  c.clearRect(0,0,w,h);fill(c,'#142739',0,0,w,h);
  c.strokeStyle='#62867d';c.strokeRect(4,4,w-8,h-8);fill(c,'#62867d',Math.round(w/2),4,1,h-8);
  for(const p of s.players){
    if(p.out)continue;
    const x=4+Math.round(p.x/FIELD.w*(w-8)),y=4+Math.round(p.y/FIELD.h*(h-8));
    fill(c,p.team?(contrast?'#ffcf62':'#ff9b9b'):'#8be8b7',x-2,y-2,4,p.team?4:3);
  }
  fill(c,'#fff2d3',3+Math.round(s.ball.x/FIELD.w*(w-8)),3+Math.round(s.ball.y/FIELD.h*(h-8)),3,3);
}
