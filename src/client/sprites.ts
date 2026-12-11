import type {Snapshot} from '../shared/match.ts';
import type {FeaturedPlayer} from '../shared/featured.ts';
import {showcaseByLook} from './appearance.ts';

type Point=readonly [number,number];
type Ctx=CanvasRenderingContext2D;
export type Kit={main:string;shade:string;shorts:string};
export type Facing='left'|'right'|'up'|'down';
export type Pose='idle'|'walk'|'run'|'sprint'|'jockey'|'pass'|'shot'|'roll'|'rainbow'|'heel'|'header'|'volley'|'bicycle'|'tackle'|'slide'|'ready'|'catch'|'dive'|'diveLow'|'diveHigh'|'parry'|'balance'|'celebrate'|'stepover'|'roulette'|'elastico'|'dragBack'|'fakeShot'|'croqueta'|'sombrero'|'throw';
type Frame=readonly [Point,Point,Point,Point,number,number];
export const SPRITE={width:32,height:32,footX:16,footY:26} as const;
const ink='#182239', white='#fff2d1';
const skin=['#eabb8e','#a66e51','#80503b','#c99468','#efc7a5','#8e5a48'];
const hair=['#342333','#362527','#161c2c','#795132','#573249','#27233b'];
const idle=[[-3,0],[3,0],[-6,-7],[6,-7],0,0] as const;
// Each frame stores two feet, two hands, body lean and elevation from the foot anchor.
export const clips:Record<Pose,{fps:number;loop:boolean;contact?:number;frames:readonly Frame[]} >={
  idle:{fps:3,loop:true,frames:[idle,[[-3,0],[3,0],[-6,-8],[6,-8],0,0]]},
  walk:{fps:6,loop:true,frames:[[[-4,0],[3,-1],[-5,-8],[5,-10],0,0],[[3,-1],[-4,0],[-5,-10],[5,-8],0,0]]},
  run:{fps:12,loop:true,frames:[[[-6,0],[3,-3],[-7,-9],[6,-12],1,0],[[-3,0],[2,-1],[-5,-9],[6,-7],1,1],[[4,-3],[-5,0],[-6,-12],[7,-9],1,0],[[2,-1],[-3,0],[-6,-8],[6,-9],1,1]]},
  sprint:{fps:16,loop:true,frames:[[[-7,-1],[5,-4],[-7,-7],[8,-13],2,1],[[-4,0],[4,-3],[-5,-9],[7,-10],2,2],[[6,-4],[-6,0],[-8,-13],[7,-7],3,1],[[3,-3],[-4,0],[-7,-10],[6,-9],2,2]]},
  jockey:{fps:8,loop:true,frames:[[[-5,0],[5,0],[-8,-10],[7,-10],0,-1],[[-6,0],[3,0],[-8,-10],[8,-9],-1,-1]]},
  throw:{fps:12,loop:false,contact:1,frames:[[[-3,0],[4,0],[-4,-23],[5,-24],-1,0],[[-3,0],[5,0],[5,-23],[8,-22],2,0],[[0,0],[4,0],[8,-12],[9,-13],3,0],idle]},
  pass:{fps:15,loop:false,contact:1,frames:[[[-4,0],[2,-2],[-7,-10],[5,-8],-1,0],[[-4,0],[8,-4],[-7,-13],[4,-10],1,0],idle]},
  shot:{fps:14,loop:false,contact:1,frames:[[[-5,0],[-1,-4],[-9,-11],[7,-10],-2,0],[[-3,0],[11,-7],[-7,-13],[5,-7],2,1],[[2,0],[7,-3],[-7,-10],[5,-11],3,0],idle]},
  roll:{fps:11,loop:false,contact:1,frames:[idle,[[-5,0],[6,-2],[-8,-9],[8,-9],-1,0],[[0,0],[6,0],[-6,-9],[9,-8],2,0]]},
  rainbow:{fps:15,loop:false,contact:3,frames:[idle,[[1,0],[-5,-2],[-8,-12],[7,-13],-1,0],[[-1,-4],[4,-6],[-8,-13],[8,-13],1,2],[[-4,-3],[6,-8],[-8,-13],[8,-11],1,3],idle]},
  heel:{fps:15,loop:false,contact:2,frames:[idle,[[-5,-2],[1,0],[-8,-11],[6,-9],2,0],[[-9,-5],[3,0],[-6,-11],[7,-9],2,1],idle]},
  stepover:{fps:13,loop:false,contact:1,frames:[idle,[[-6,0],[5,-5],[-7,-11],[8,-9],-1,0],[[-5,0],[8,-2],[-6,-9],[8,-11],2,0],idle]},
  roulette:{fps:14,loop:false,contact:1,frames:[idle,[[3,0],[-5,-3],[-9,-11],[8,-13],-2,0],[[-6,-2],[3,0],[2,-10],[-7,-12],-2,1],[[4,0],[7,-2],[-8,-12],[6,-10],2,0],idle]},
  elastico:{fps:16,loop:false,contact:1,frames:[idle,[[-4,0],[8,-2],[-8,-12],[7,-7],-2,0],[[-4,0],[-1,-3],[-8,-9],[8,-12],3,0],idle]},
  dragBack:{fps:12,loop:false,contact:1,frames:[idle,[[-5,0],[6,-1],[-8,-10],[8,-11],-2,0],[[-8,0],[0,-4],[-8,-9],[5,-13],-3,0],idle]},
  fakeShot:{fps:13,loop:false,contact:1,frames:[idle,[[-4,0],[-4,-5],[-9,-12],[7,-9],-2,0],[[-2,0],[4,-2],[-6,-10],[7,-9],0,0],idle]},
  croqueta:{fps:15,loop:false,contact:1,frames:[idle,[[-2,-4],[5,0],[-8,-8],[7,-12],-2,0],[[4,0],[8,-2],[-8,-11],[7,-9],2,1],idle]},
  sombrero:{fps:15,loop:false,contact:2,frames:[idle,[[-4,0],[3,-4],[-7,-11],[8,-12],-2,0],[[-5,0],[8,-7],[-9,-13],[6,-13],-1,1],[[0,-2],[5,0],[-6,-12],[7,-13],2,1],idle]},
  header:{fps:13,loop:false,contact:2,frames:[idle,[[-3,-2],[3,-2],[-6,-11],[7,-13],-1,2],[[-3,-3],[3,-3],[-7,-12],[6,-11],4,4],idle]},
  volley:{fps:12,loop:false,contact:1,frames:[idle,[[-3,-1],[11,-10],[-7,-13],[7,-9],2,3],[[0,0],[7,-4],[-7,-12],[6,-8],2,1],idle]},
  bicycle:{fps:10,loop:false,contact:2,frames:[idle,[[3,-4],[8,-8],[-8,-3],[0,-5],-4,3],[[3,-9],[9,-16],[-9,-2],[-2,-3],-7,6],[[5,-2],[8,-1],[-8,0],[-1,-2],-7,0],idle]},
  slide:{fps:11,loop:false,contact:1,frames:[idle,[[5,0],[11,-1],[-8,-4],[6,-4],-5,-2],[[4,0],[10,0],[-7,-1],[6,-4],-6,-3],idle]},
  tackle:{fps:14,loop:false,contact:1,frames:[idle,[[-4,0],[9,0],[-6,-13],[7,-10],3,-1],idle]},
  ready:{fps:5,loop:true,frames:[[[-4,0],[4,0],[-8,-9],[8,-9],0,-1],[[-4,0],[4,0],[-7,-10],[7,-10],0,-1]]},
  catch:{fps:12,loop:false,contact:1,frames:[idle,[[-4,0],[4,0],[4,-20],[8,-20],1,1],[[-4,0],[4,0],[4,-13],[7,-13],0,0],idle]},
  dive:{fps:12,loop:false,contact:2,frames:[idle,[[-5,0],[1,0],[-4,-9],[6,-11],1,-1],[[-8,0],[-2,-4],[7,-12],[9,-14],3,1],[[-8,-3],[-5,-4],[9,-12],[12,-14],5,2],[[-7,-1],[-2,-2],[9,-5],[12,-7],5,-3],[[-4,0],[3,0],[2,-6],[6,-8],2,-2]]},
  diveLow:{fps:12,loop:false,contact:2,frames:[idle,[[-6,0],[4,0],[-5,-7],[6,-8],1,-2],[[-8,0],[-1,-3],[8,-6],[10,-7],4,-2],[[-8,0],[-5,-3],[10,-6],[13,-8],6,-3],[[-6,0],[-3,-2],[10,-4],[13,-6],5,-3],[[-5,0],[4,0],[1,-5],[6,-7],2,-2]]},
  diveHigh:{fps:12,loop:false,contact:2,frames:[idle,[[-5,0],[4,-1],[-4,-10],[6,-14],1,-1],[[-7,0],[-3,-4],[6,-20],[8,-22],3,2],[[-8,-3],[-4,-5],[8,-21],[11,-23],4,4],[[-6,-1],[-1,-2],[5,-13],[8,-15],4,0],[[-5,0],[4,0],[1,-7],[6,-8],2,-1]]},
  parry:{fps:17,loop:false,frames:[[[-7,-2],[-4,-4],[5,-12],[13,-15],5,1],[[-7,-1],[-4,-3],[5,-8],[12,-13],5,-2],[[-6,0],[-2,-2],[4,-5],[10,-6],4,-3],[[-5,0],[3,0],[1,-7],[6,-8],2,-2],idle]},
  balance:{fps:12,loop:false,frames:[[[-6,0],[2,0],[-8,-14],[8,-9],-3,0],[[-2,0],[5,-2],[-7,-10],[8,-13],3,0],idle]},
  celebrate:{fps:9,loop:true,frames:[[[-4,0],[4,0],[-8,-17],[8,-17],0,0],[[-3,-1],[3,-1],[-7,-21],[7,-21],0,4],[[-4,0],[4,0],[-8,-18],[8,-18],0,1]]},
};
const actions:Partial<Record<Snapshot['players'][number]['action'],Pose>>={kick:'pass',shot:'shot',roll:'roll',skill:'stepover',rainbow:'rainbow',heel:'heel',
  roulette:'roulette',elastico:'elastico',dragBack:'dragBack',fakeShot:'fakeShot',croqueta:'croqueta',sombrero:'sombrero',
  throw:'throw',header:'header',volley:'volley',bicycle:'bicycle',tackle:'tackle',slide:'slide',catch:'catch',dive:'dive',parry:'parry',balanceLeft:'balance',balanceRight:'balance',jockey:'jockey',celebrate:'celebrate'};
export function poseFor(p:Snapshot['players'][number]):Pose{
  if(p.action==='dive'&&p.dive?.height!==undefined)return p.dive.height>.34?'diveHigh':p.dive.height<-.34?'diveLow':'dive';
  if(actions[p.action])return actions[p.action]!;
  const speed=p.vx*p.vx+p.vy*p.vy;
  return speed>4750?'sprint':speed>2304?'run':speed>81?'walk':p.role==='GK'?'ready':'idle';
}
export function facing(x:number,y:number):Facing{
  return Math.abs(x)>.72*Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
}
function block(c:Ctx,col:string,x:number,y:number,w:number,h:number){c.fillStyle=col;c.fillRect(x,y,w,h);}
function line(c:Ctx,col:string,x:number,y:number,endX:number,endY:number,size:number){
  const steps=Math.max(1,Math.abs(endX-x),Math.abs(endY-y));
  for(let i=0;i<=steps;i++)block(c,col,Math.round(x+(endX-x)*i/steps),Math.round(y+(endY-y)*i/steps),size,size);
}
function face(c:Ctx,x:number,y:number,look:number,back:boolean,side:boolean,featured?:FeaturedPlayer){
  const identity=featured??showcaseByLook.get(look);
  const flesh=identity?.skin??skin[look%skin.length],tone=identity?.hair??hair[Math.floor(look/3)%hair.length];
  block(c,ink,x-3,y-1,7,7);block(c,ink,x-2,y+6,5,2);block(c,flesh,x-2,y,5,7);
  block(c,tone,x-2,y-1,5,back?6:3);
  block(c,tone,x-1,y-(look%3===1?2:1),4,2);
  block(c,'#ffffff38',x-1,y-1,2,1);
  if(identity?.pony||!identity&&look%7===5)block(c,tone,x-4,y+1,2,7);
  if(!back){
    block(c,'#ffffffa0',x+(side?0:-2),y+3,1,1);block(c,ink,x+(side?1:-1),y+3,1,1);
    if(side)block(c,flesh,x+3,y+4,1,1);else block(c,ink,x+1,y+3,1,1);
    if(featured?.id==='isak'||look===74||!featured&&look%6===4)block(c,tone,x-1,y+6,3,1);
    block(c,'#3d1f294a',x-2,y+5,1,2);
  }
}
const numberPixels=['111101101101111','010110010010111','111001111100111','111001011001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
function drawFrame(c:Ctx,look:number,kit:Kit,dir:Facing,frame:Frame,featured?:FeaturedPlayer,keeper=false,foot='R',number?:number){
  const [left,right,farHand,nearHand,lean,lift]=frame;
  const side=dir==='left'||dir==='right',back=dir==='up',body=Math.round(lean*(side?1:.55));
  const y=-lift,hip=-8+y,head=-21+y+(featured&&featured.height<170?2:0);
  const flesh=(featured??showcaseByLook.get(look))?.skin??skin[look%skin.length];
  const footOrder=foot==='L'?[right,left]:[left,right];
  footOrder.forEach(([fx,fy],i)=>{
    const x=side?fx:Math.round(fx*.75)+(i===0?-1:1),ankle=fy+y;
    const start=body+(i===0?-3:1);
    const kneeX=Math.round((start+x)*.5),kneeY=Math.round((hip+ankle)*.5);
    line(c,kit.shorts,start,hip,kneeX,kneeY-1,3);
    line(c,flesh,kneeX,kneeY,x,ankle-3,2);
    block(c,kit.main,x,ankle-3,3,3);block(c,kit.shade,x,ankle-2,3,1);
    block(c,ink,x-1,ankle,5,2);block(c,white,x,ankle,2,1);
  });
  line(c,kit.shade,body-4,hip-6,farHand[0],farHand[1]+y,2);
  block(c,ink,body-4,hip-8,9,8);block(c,kit.main,body-3,hip-8,7,7);
  block(c,kit.shade,body+(back?-3:2),hip-7,2,6);block(c,white,body-1,hip-8,back?1:3,1);
  block(c,'#ffffff40',body-3,hip-7,2,2);
  if(!back)block(c,'#f9ecb0',body+1,hip-6,1,1);
  if(back&&number!==undefined){
    const string=String(number).slice(-2);
    for(let n=0;n<string.length;n++)for(let i=0;i<15;i++)if(numberPixels[Number(string[n])][i]==='1'){
      block(c,white,body-(string.length===1?1:3)+n*4+i%3,hip-7+Math.floor(i/3),1,1);
    }
  }
  line(c,kit.main,body+3,hip-7,nearHand[0],nearHand[1]+y,2);
  for(const [hx,hy] of [farHand,nearHand]){
    block(c,keeper?'#fff08c':flesh,hx,hy+y,keeper?3:2,2);
    if(keeper)block(c,white,hx,hy+y,2,1);
  }
  face(c,body,head,look,back,side,featured);
}
export function portrait(canvas:HTMLCanvasElement,look:number,featured?:FeaturedPlayer,kitColor='#4d7cae'){
  canvas.width=32;canvas.height=32;
  const c=canvas.getContext('2d')!;
  const kit={main:kitColor,shade:'#27436f',shorts:ink};
  // Portraits center the same head and shirt silhouette used in the match atlas.
  c.setTransform(2,0,0,2,16,42);
  drawFrame(c,look,kit,'down',idle,featured);
}

export class SpriteAtlas {
  private canvas=document.createElement('canvas');
  private ctx:Ctx;
  private slots=new Map<string,number>();
  constructor(){this.canvas.width=1024;this.canvas.height=512;this.ctx=this.canvas.getContext('2d')!;}
  draw(c:Ctx,x:number,y:number,size:number,look:number,kit:Kit,dir:Facing,pose:Pose,index:number,featured?:FeaturedPlayer,keeper=false,foot='R',shirt?:number){
    const number=dir==='up'&&size>=24?shirt:undefined;
    const key=`${featured?.id??look}/${kit.main}/${kit.shade}/${kit.shorts}/${dir}/${pose}/${index}/${keeper}/${foot}/${number??0}`;
    let slot=this.slots.get(key);
    if(slot===undefined){
      slot=this.slots.size;
      if(slot===512){const oldest=this.slots.keys().next().value!;slot=this.slots.get(oldest)!;this.slots.delete(oldest);}
      this.slots.set(key,slot);
      const left=(slot%32)*32,top=Math.floor(slot/32)*32;
      this.ctx.clearRect(left,top,32,32);
      this.ctx.save();this.ctx.beginPath();this.ctx.rect(left,top,32,32);this.ctx.clip();
      this.ctx.translate(left+SPRITE.footX,top+SPRITE.footY);
      if(dir==='left')this.ctx.scale(-1,1);
      drawFrame(this.ctx,look,kit,dir,clips[pose].frames[index],featured,keeper,foot,number);
      this.ctx.restore();
    }
    c.drawImage(this.canvas,(slot%32)*32,Math.floor(slot/32)*32,32,32,x-Math.round(size/2),y-Math.round(size*SPRITE.footY/32),size,size);
  }
}
