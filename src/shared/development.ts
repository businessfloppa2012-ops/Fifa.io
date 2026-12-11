import {attributes,byId} from './roster.ts';
import type {Attribute,Card} from './roster.ts';
import type {Side,Snapshot} from './match.ts';
import {teamSetup} from './team.ts';
import type {Profile} from './economy.ts';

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
type TrainingClub=Pick<Profile,'inventory'|'development'|'team'>&{squad:Pick<Profile['squad'],'ids'>};
const positionGroup={GK:'keeper',CB:'defense',FB:'defense',CM:'midfield',WG:'attack',ST:'attack'} as const;
export const materialCost=50;
export function trainingMaterials(club:TrainingClub,target:string){
  const player=byId.get(target);
  if(!player||!club.inventory[target])return [];
  const team=teamSetup(club.team,club.squad.ids,club.inventory);
  const blocked=new Set([...club.squad.ids,...team.bench,...team.protected,target].map(id=>byId.get(id)?.playerId));
  return Object.keys(club.inventory).flatMap(id=>{
    const c=byId.get(id),state=club.development[id];
    if(!c||blocked.has(c.playerId)||positionGroup[c.position]!==positionGroup[player.position]||
      state&&(state.xp>0||state.rank||Object.values(state.boosts).some(Boolean)))return [];
    return [{id,xp:75+Math.max(0,c.overall-45)*2}];
  });
}
export function materialPreview(club:TrainingClub,target:string,raw:unknown){
  if(!Array.isArray(raw)||!raw.length||raw.length>3||raw.some(id=>typeof id!=='string')||new Set(raw).size!==raw.length)
    throw new Error('Choose one to three different training cards.');
  const eligible=new Map(trainingMaterials(club,target).map(item=>[item.id,item.xp]));
  const values=raw.map(id=>eligible.get(id));
  if(values.some(xp=>xp===undefined))throw new Error('A selected material is no longer eligible.');
  const before=club.development[target]??untrained;
  const cap=trainingCap(before.rank??0)*120;
  const next=Math.min(cap,before.xp+values.sort((a,b)=>b!-a!).reduce<number>((sum,xp,i)=>sum+Math.round(xp!*.8**i),0));
  if(next<=before.xp)throw new Error('Rank Up to raise this footballer’s training cap.');
  const development={...before,xp:next};
  return {development,gain:next-before.xp,level:trainingLevel(development),cost:raw.length*materialCost,ids:[...raw] as string[]};
}
export function participation(s:Snapshot,side:Side){
  const against=s.score[side===0?1:0];
  const appearances=s.appearances??s.players.map(p=>({...p,share:1}));
  return appearances.filter(p=>p.team===side&&byId.has(p.card)).map(p=>{
    const name=byId.get(p.card)!.name;
    const goals=s.events.filter(e=>e.type==='Goal'&&e.team===side&&!e.ownGoal&&e.card===p.card).length;
    const assists=s.events.filter(e=>e.type==='Goal'&&e.team===side&&e.assist===name).length;
    const saves=s.events.filter(e=>e.type==='Save'&&e.team===side&&e.player===name).length;
    const clean=against===0&&['GK','FB','CB'].includes(p.role);
    return {id:p.card,xp:Math.round(((p.out?60:100)+(clean?20:0))*p.share)+goals*22+assists*14+saves*8};
  });
}
