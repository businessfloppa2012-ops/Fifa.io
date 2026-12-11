import type {Card} from '../shared/roster.ts';
import {FootballerSprites,clubKit,nationalKit} from './footballer-art.ts';
import {SpriteAtlas} from './sprites.ts';

export function playWalkout(canvas:HTMLCanvasElement,card:Card,motion:boolean){
  const context=canvas.getContext('2d')!;
  const art=new FootballerSprites(),fallback=new SpriteAtlas();
  const kit=(card.art&&(clubKit(card.art)??nationalKit(card.art)))||{main:'#42c0a9',shade:'#216776',shorts:'#20335a'};
  const begin=performance.now();
  const draw=(now:number)=>{
    if(!canvas.isConnected)return;
    const age=Math.max(0,now-begin),moving=motion&&age<1350&&canvas.dataset.skip!=='true';
    const frame=Math.floor(age/145)%2;
    const x=moving?23+Math.round(25*Math.min(1,age/1100)):48;
    context.clearRect(0,0,canvas.width,canvas.height);
    context.imageSmoothingEnabled=false;
    const pose=moving?'walk':'idle';
    if(!art.draw(context,card,kit,'right',x,89,76,pose,frame,false))
      fallback.draw(context,x,89,76,card.look,kit,'right',pose,frame,undefined,card.position==='GK',card.foot,card.number);
    if(moving||age<1600&&card.art)requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
