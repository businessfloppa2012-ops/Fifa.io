import {attributes,byId} from './roster.ts';
import type {Attribute,Card} from './roster.ts';
import type {Side,Snapshot} from './match.ts';

export type Training = Attribute|'foot'|'skills';
export type Development = {xp:number;boosts:Partial<Record<Training,number>>;rank?:number};
export const trainings:Training[]=[...attributes,'foot','skills'];
export const untrained:Development={xp:0,boosts:{}};
export const ranks=['Base','Green','Blue','Purple','Red','Gold'] as const;
export const trainingCap=(rank:number)=>5+rank*5;
export const trainingLevel=(state:Development)=>Math.min(trainingCap(state.rank??0),Math.floor(state.xp/120));
export function rankPreview(state:Development){
  const rank=state.rank??0;
  return rank<5?{current:rank,next:rank+1,level:trainingLevel(state),required:trainingCap(rank),cost:3+rank*2}:null;
}
export function trainingPoints(state:Development){
  return Math.max(0,Math.min(12,Math.floor(state.xp/120))-Object.values(state.boosts).reduce((a,b)=>a+b,0));
}
export function train(card:Card,state:Development,field:Training):Development|null{
  const current=state.boosts[field]??0;
  const base=field==='skills'?card.stars:field==='foot'?card.weakFoot:card.attributes[field];
  const max=field==='skills'||field==='foot'?5:99;
  if(!trainingPoints(state)||current>=(max===5?2:4)||base+current>=max)return null;
  return {...state,boosts:{...state.boosts,[field]:current+1}};
}
export function developed(card:Card,state?:Development){
  if(!state)return card;
  const ratings={...card.attributes};
  for(const key of attributes)ratings[key]=Math.min(99,ratings[key]+(state.boosts[key]??0));
  const improvement=attributes.reduce((sum,key)=>sum+ratings[key]-card.attributes[key],0);
  const rank=state.rank??0;
  const specialty={GK:'DEF',CB:'DEF',FB:'PAC',CM:'PAS',WG:'DRI',ST:'SHO'} as const;
  ratings[specialty[card.position]]=Math.min(99,ratings[specialty[card.position]]+rank);
  return {...card,attributes:ratings,overall:Math.min(99,card.overall+Math.floor(improvement/3)+rank),
    weakFoot:Math.min(5,card.weakFoot+(state.boosts.foot??0)),stars:Math.min(5,card.stars+(state.boosts.skills??0))};
}
export function participation(s:Snapshot,side:Side){
  const against=s.score[side===0?1:0];
  return s.players.filter(p=>p.team===side&&byId.has(p.card)).map(p=>{
    const name=byId.get(p.card)!.name;
    const goals=s.events.filter(e=>e.type==='Goal'&&e.team===side&&!e.ownGoal&&e.card===p.card).length;
    const assists=s.events.filter(e=>e.type==='Goal'&&e.team===side&&e.assist===name).length;
    const saves=s.events.filter(e=>e.type==='Save'&&e.team===side&&e.player===name).length;
    const clean=against===0&&['GK','FB','CB'].includes(p.role);
    return {id:p.card,xp:(p.out?60:100)+goals*22+assists*14+saves*8+(clean?20:0)};
  });
}
