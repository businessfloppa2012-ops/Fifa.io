import type {Card} from '../shared/roster.ts';
import type {Facing,Kit,Pose} from './sprites.ts';
import national from '../shared/footballer-kits.json' with {type:'json'};
import {affiliation,realClubs} from '../shared/real-clubs.ts';

const cell=64;
const root='/art/footballers/v1/';
export const footballerArt=(slug:string)=>({
  body:root+slug+'-body.png',portrait:root+slug+'-portrait.png',actions:root+slug+'-actions.png',directions:root+slug+'-directions.png',walk:root+slug+'-walk.png',
});
export const nationalKit=(slug:string):Kit|undefined=>{
  const colors=national[slug as keyof typeof national];
  if(!colors)return undefined;
  return {main:'#'+colors[0],shade:'#'+colors[1],shorts:'#'+colors[2]};
};
export const clubKit=(slug:string):Kit|undefined=>{
  const current=affiliation[slug];
  if(!current)return undefined;
  const [, ,main,shade,shorts]=realClubs[current.key];
  return {main,shade,shorts};
};
const rgb=(color:string)=>[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
const moves:Partial<Record<Pose,readonly [number,number,number]>>={
  roll:[.18,.08,.03],heel:[.25,.17,-.17],rainbow:[.06,.32,-.15],roulette:[.08,.13,.22],
  stepover:[.02,.13,-.18],elastico:[.17,.06,.18],dragBack:[-.15,.05,-.21],fakeShot:[.07,.06,-.2],
  croqueta:[.19,.07,.03],sombrero:[.09,.32,-.24],balance:[-.16,.11,-.34],jockey:[-.08,.04,-.06],
};

export class FootballerSprites {
  private images=new Map<string,HTMLImageElement>();
  private colored=new Map<string,HTMLCanvasElement>();

  private atlas(url:string,kit:Kit,striped:boolean,columns=4,recolorShorts=false){
    let image=this.images.get(url);
    if(!image){
      image=new Image();image.decoding='async';image.src=url;
      this.images.set(url,image);
    }
    if(!image.complete||image.naturalWidth!==cell*columns||image.naturalHeight!==cell)return undefined;
    const key=[url,kit.main,kit.shade,kit.shorts,striped].join('/');
    const cached=this.colored.get(key);
    if(cached)return cached;

    const canvas=document.createElement('canvas');
    canvas.width=cell*columns;canvas.height=cell;
    const context=canvas.getContext('2d')!;
    context.drawImage(image,0,0);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
    const main=rgb(kit.main),shadow=rgb(kit.shade),shorts=rgb(kit.shorts),white=[245,248,241];
    for(let i=0;i<data.length;i+=4){
      if(!data[i+3])continue;
      const r=data[i],g=data[i+1],b=data[i+2];
      const row=Math.floor(i/4/canvas.width),col=(i/4)%cell;
      if(g>=r*1.28+7&&b>=g*.58&&b<=g*1.45){
        const light=Math.min(1,Math.max(0,(Math.max(g,b)-42)/145));
        const palette=striped&&row>16&&row<38&&Math.floor(col/4)%2===0?white:main;
        for(let k=0;k<3;k++)data[i+k]=Math.round(shadow[k]+(palette[k]-shadow[k])*light);
      }else if(recolorShorts&&row>34&&row<52&&b>33&&b<125&&b>g*1.25&&g>=r*.77){
        const light=Math.min(1.25,Math.max(.37,b/77));
        for(let k=0;k<3;k++)data[i+k]=Math.min(255,Math.round(shorts[k]*light));
      }
    }
    context.putImageData(pixels,0,0);
    this.colored.set(key,canvas);
    return canvas;
  }

  draw(c:CanvasRenderingContext2D,card:Card|undefined,kit:Kit,facing:Facing,x:number,y:number,size:number,pose:Pose,frame:number,
    dribbling:boolean,nationalColors=false,highSave=false){
    const slug=card?.art;
    if(!slug)return false;
    const art=footballerArt(slug),striped=nationalColors&&slug==='messi';
    const base=this.atlas(art.actions,kit,striped,4,true);
    const extra=this.atlas(art.directions,kit,striped);
    if(!base)return false;
    const longAction=pose==='slide'||pose==='dive';
    const moving=pose==='walk'||pose==='run'||pose==='sprint';
    const vertical=facing==='up'||facing==='down';
    const gait=moving?this.atlas(art.walk,kit,striped,6,true):undefined;
    const strike=pose==='pass'||pose==='shot'||pose==='volley'||pose==='bicycle'||pose==='tackle';
    const neutral=pose==='idle'||pose==='ready'||pose==='catch'||pose==='celebrate';
    let slice=longAction?(frame===0?2:3):moving?(frame%2===0?1:2):strike?(frame===0?0:frame>=3?0:2):neutral?0:dribbling?2:1;
    let source=base;
    if(extra){
      if((pose==='celebrate'||highSave)&&frame>0){source=extra;slice=3;}
      else if((strike&&frame>0&&frame<3)||pose==='catch'){source=extra;slice=2;}
      else if((neutral||moving||pose==='jockey')&&vertical){
        source=extra;slice=facing==='down'?0:1;
      }
    }
    if(gait&&(pose==='walk'||vertical)){
      source=gait;slice=(facing==='up'?4:facing==='down'?2:0)+(vertical&&pose!=='walk'?Math.floor(frame/2):frame)%2;
    }
    if(!vertical&&moving&&dribbling&&pose!=='walk')slice=frame<2?2:1;
    const sprite=Math.round(size*1.18),pivot=Math.round(sprite/2),foot=Math.round(sprite*60/64);
    const move=moves[pose],progress=frame>0&&frame<4?Math.sin(frame*Math.PI/4):0;
    const sign=facing==='left'?-1:1;
    c.save();
    c.translate(x,y);
    if(sign<0)c.scale(-1,1);
    if(moving&&(dribbling||source===extra))c.translate(frame%2===0?0:1,frame%2===0?0:-1);
    if(move){
      c.translate(Math.round(sprite*progress*move[0]),-Math.round(sprite*progress*move[1]));
      c.rotate(progress*move[2]);
    }
    if(pose==='celebrate'||pose==='header'||highSave)c.translate(0,-Math.round(sprite*.16*progress));
    if(pose==='bicycle'){
      c.translate(0,-Math.round(sprite*.35*progress));c.rotate(-1.5*progress);
      c.translate(0,Math.round(sprite*.27*progress));
    }else if(pose==='volley')c.translate(0,-Math.round(sprite*.11*progress));
    else if(strike&&source===base)c.rotate(frame%2===0?.13:-.09);
    c.drawImage(source,slice*cell,0,cell,cell,-pivot,-foot,sprite,sprite);
    c.restore();
    return true;
  }
}
