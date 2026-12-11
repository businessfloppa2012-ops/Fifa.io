import {byId,formations} from './roster.ts';
import type {Formation} from './roster.ts';

export const benchSize=7;
export const substitutionLimit=5;
export const substitutionWindows=3;
export const roleLabels={
  captain:'Captain',penalty:'Penalties',shortFree:'Short free kicks',longFree:'Long free kicks',
  leftCorner:'Left corners',rightCorner:'Right corners',
} as const;
export type SetRole=keyof typeof roleLabels;
type Setting=-1|0|1;
export type GamePlan={name:string;formation:Formation;mentality:-2|-1|0|1|2;width:Setting;depth:Setting;press:Setting;tempo:Setting};
export type TeamSetup={bench:string[];plans:[GamePlan|null,GamePlan|null,GamePlan|null];roles:Partial<Record<SetRole,string>>;protected:string[]};
export type MatchTeamView={
  formation:Formation;active:number|null;plans:(Pick<GamePlan,'name'|'formation'>|null)[];bench:string[];
  pending:{out:number;incoming:string}[];used:number;windows:number;captain?:string;
};
export type TeamCommand={type:'plan';slot:number}|{type:'sub';out:number;incoming:string}|{type:'cancel-sub';out:number};

export const blankPlan=(formation:Formation,index:number):GamePlan=>({name:'Plan '+(index+1),formation,mentality:0,width:0,depth:0,press:0,tempo:0});
const identity=(id:string)=>byId.get(id)?.playerId;
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};

export function teamSetup(saved:TeamSetup|undefined,lineup:string[],inventory:Record<string,number>):TeamSetup{
  const unavailable=new Set(lineup.map(identity));
  const bench:string[]=[];
  const candidates=saved?.bench??Object.keys(inventory).sort((a,b)=>(byId.get(b)?.overall??0)-(byId.get(a)?.overall??0));
  for(const id of candidates){
    const player=identity(id);
    if(!player||!inventory[id]||unavailable.has(player))continue;
    bench.push(id);unavailable.add(player);
    if(bench.length===benchSize)break;
  }
  return {bench,plans:saved?.plans??[null,null,null],roles:Object.fromEntries(Object.entries(saved?.roles??{})
    .filter(([role,id])=>Object.hasOwn(roleLabels,role)&&lineup.includes(id))),
    protected:(saved?.protected??[]).filter(id=>inventory[id])};
}

function planValue(value:unknown):GamePlan{
  const p=object(value);
  const {name,formation,mentality,width,depth,press,tempo}=p;
  if(typeof name!=='string'||name.trim().length<1||name.trim().length>24||typeof formation!=='string'||!Object.hasOwn(formations,formation)||
    ![-2,-1,0,1,2].includes(mentality as number)||[width,depth,press,tempo].some(v=>![-1,0,1].includes(v as number)))
    throw new Error('Choose a formation, a name of 1–24 characters and valid tactical settings.');
  return {name:name.trim(),formation,mentality,width,depth,press,tempo} as GamePlan;
}

export function editTeamSetup(saved:TeamSetup|undefined,lineup:string[],inventory:Record<string,number>,value:unknown):TeamSetup{
  const data=object(value),current=teamSetup(saved,lineup,inventory);
  if(data.type==='plan'){
    const index=data.slot;
    if(index!==0&&index!==1&&index!==2)throw new Error('Choose a plan slot.');
    const plans=[...current.plans] as TeamSetup['plans'];
    plans[index]=data.plan===null?null:planValue(data.plan);
    return {...current,plans};
  }
  if(data.type==='bench'){
    if(!Array.isArray(data.ids)||data.ids.length>benchSize||data.ids.some(id=>typeof id!=='string'||!inventory[id]))throw new Error('Choose up to seven owned reserves.');
    const next=teamSetup({...current,bench:data.ids},lineup,inventory);
    if(next.bench.length!==data.ids.length)throw new Error('Choose different footballers outside your starting eleven.');
    return next;
  }
  if(data.type==='roles'){
    const entries=Object.entries(object(data.roles));
    if(entries.some(([role,id])=>!Object.hasOwn(roleLabels,role)||typeof id!=='string'||!lineup.includes(id)||
      role!=='captain'&&id===lineup[0]))throw new Error('Select an eligible starter for each role.');
    return {...current,roles:Object.fromEntries(entries)};
  }
  if(data.type==='protect'){
    const id=data.card;
    if(typeof id!=='string'||!inventory[id]||typeof data.enabled!=='boolean')throw new Error('Choose an owned card to protect.');
    const protectedCards=current.protected.filter(card=>card!==id);
    if(data.enabled)protectedCards.push(id);
    return {...current,protected:protectedCards};
  }
  throw new Error('Choose a squad setting to save.');
}
