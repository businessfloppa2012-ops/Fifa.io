import type {Card} from '../shared/roster.ts';
import type {Facing,Kit,Pose} from './sprites.ts';

const cell=64;
const root='/art/footballers/v1/';
export const footballerArt=(slug:string)=>({
  body:root+slug+'-body.png',portrait:root+slug+'-portrait.png',actions:root+slug+'-actions.png',
});
const rgb=(color:string)=>[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));

export class FootballerSprites {
  private images=new Map<string,HTMLImageElement>();
  private colored=new Map<string,HTMLCanvasElement>();

  draw(c:CanvasRenderingContext2D,card:Card|undefined,kit:Kit,facing:Facing,x:number,y:number,size:number,pose:Pose,frame:number,dribbling:boolean){
    const slug=card?.art;
    if(!slug)return false;
    let image=this.images.get(slug);
    if(!image){
      image=new Image();image.decoding='async';image.src=footballerArt(slug).actions;
      this.images.set(slug,image);
    }
    if(!image.complete||image.naturalWidth!==cell*4||image.naturalHeight!==cell)return false;
    const key=slug+kit.main+kit.shade;
    let canvas=this.colored.get(key);
    if(!canvas){
      canvas=document.createElement('canvas');canvas.width=cell*4;canvas.height=cell;
      const context=canvas.getContext('2d',{willReadFrequently:true})!;
      context.drawImage(image,0,0);
      const pixels=context.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
      const main=rgb(kit.main),shadow=rgb(kit.shade);
      for(let i=0;i<data.length;i+=4){
        const r=data[i],g=data[i+1],b=data[i+2];
        if(!data[i+3]||g<r*1.28+7||b<g*.58||b>g*1.45)continue;
        const light=Math.min(1,Math.max(0,(Math.max(g,b)-50)/155));
        for(let color=0;color<3;color++)data[i+color]=Math.round(shadow[color]+(main[color]-shadow[color])*light);
      }
      context.putImageData(pixels,0,0);
      this.colored.set(key,canvas);
    }
    const longAction=pose==='slide'||pose==='dive';
    const running=pose==='run'||pose==='sprint';
    const strike=pose==='pass'||pose==='shot'||pose==='volley'||pose==='bicycle'||pose==='tackle';
    const neutral=pose==='idle'||pose==='ready'||pose==='catch'||pose==='celebrate';
    const slice=longAction?(frame===0?2:3):running?(dribbling?2:frame%2===0?1:2):strike?2:neutral?0:dribbling?2:1;
    const sprite=Math.round(size*1.18),pivot=Math.round(sprite/2),foot=Math.round(sprite*60/64);
    c.save();
    c.translate(x,y);
    if(facing==='left')c.scale(-1,1);
    if(running&&dribbling)c.translate(0,frame%2===0?0:-1);
    if(pose==='celebrate')c.translate(0,frame%2===0?0:-Math.round(size*.12));
    if(strike)c.rotate(frame%2===0?.13:-.09);
    c.drawImage(canvas,slice*cell,0,cell,cell,-pivot,-foot,sprite,sprite);
    c.restore();
    return true;
  }
}
