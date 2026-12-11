export type Point3={x:number;y:number;z:number};
export type KeeperDive={at:number;direction:-1|0|1;height:number};
type Keeper={x:number;y:number;team:0|1;dive?:KeeperDive};
type Volume={kind:'body'|'glove';center:Point3;size:Point3};

export const diveDuration=29;

export function divePose(age:number){
  if(age<3)return 0;
  if(age<6)return 1;
  if(age<10)return 2;
  if(age<16)return 3;
  if(age<21)return 4;
  return 5;
}

export function keeperVolumes(keeper:Keeper,tick:number):Volume[]{
  const {dive}=keeper,age=dive?tick-dive.at:-1;
  const forward=keeper.team?-1:1;
  const diving=dive&&age>=0&&age<diveDuration;
  const extension=diving?Math.max(0,Math.min(1,(age-3)/7,(23-age)/7)):0;
  const body:Volume={kind:'body',center:{x:keeper.x,y:keeper.y+(dive?.direction??0)*extension*3,z:10-extension*4},
    size:{x:5,y:7,z:10-extension*3}};
  if(diving&&(age<4||age>=20))return [body];
  const height=diving?Math.max(4,14+dive.height*13):14;
  return [body,...([-1,1] as const).map((hand):Volume=>{
    const offset=diving&&dive.direction?dive.direction*(7+(hand===dive.direction?15:8)*extension):hand*(5+extension*3);
    return {kind:'glove',center:{x:keeper.x+forward*(8+2*extension),y:keeper.y+offset,
      z:height+(diving&&dive.direction&&hand!==dive.direction?-2:0)},size:{x:5,y:4.5,z:5}};
  })];
}

// In moving local coordinates each contact volume becomes an ellipsoid at the origin.
export function sweptContact(from:Point3,to:Point3,previous:Point3,volume:Volume,radius:number):number|undefined{
  const startX=(from.x-previous.x)/(volume.size.x+radius);
  const startY=(from.y-previous.y)/(volume.size.y+radius);
  const startZ=(from.z-previous.z)/(volume.size.z+radius);
  const x=(to.x-volume.center.x)/(volume.size.x+radius)-startX;
  const y=(to.y-volume.center.y)/(volume.size.y+radius)-startY;
  const z=(to.z-volume.center.z)/(volume.size.z+radius)-startZ;
  const c=startX*startX+startY*startY+startZ*startZ-1;
  if(c<=0)return 0;
  const a=x*x+y*y+z*z,b=startX*x+startY*y+startZ*z;
  const discriminant=b*b-a*c;
  if(a===0||b>=0||discriminant<0)return;
  const t=(-b-Math.sqrt(discriminant))/a;
  if(t>=0&&t<=1)return t;
}
