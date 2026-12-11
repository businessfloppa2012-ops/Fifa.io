import {formations,roster} from './roster.ts';
import type {Position} from './roster.ts';
import type {Side,Snapshot} from './match.ts';
import type {Profile} from './economy.ts';

export const starterCoins=500;
const eligible=roster.filter(card=>card.source==='Football.io original fictional roster'&&card.overall>=45&&card.overall<=64);
const select=(positions:Position[],used=new Set<string>())=>positions.map(position=>{
  const card=eligible.find(c=>c.position===position&&!used.has(c.playerId));
  if(!card)throw new Error('A starter position has no eligible footballer.');
  used.add(card.playerId);return card.id;
});
const used=new Set<string>();
export const kickoffLineup=select(formations['4-3-3'],used);
export const kickoffCards=[...kickoffLineup,...select(['GK','CM','ST'],used)];

export const drawBands=[{name:'Common',min:45,max:64},{name:'Uncommon',min:65,max:74},{name:'Rare',min:75,max:83},
  {name:'Epic',min:84,max:89},{name:'Legendary',min:90,max:99}] as const;
const cardsByBand=drawBands.map(band=>roster.filter(card=>card.overall>=band.min&&card.overall<=band.max));
export const ratingBucket=(band:number,position?:Position)=>position?cardsByBand[band].filter(card=>card.position===position):cardsByBand[band];
export const ratedPositions=(['GK','CB','FB','CM','WG','ST'] as const).filter(position=>drawBands.every((_,i)=>ratingBucket(i,position).length));

export type DraftCounters={withoutEpic:number;withoutLegendary:number};
export type DraftPool='open'|'attack'|'defense';
export const draftPools=[
  {id:'open',name:'Open Draft',description:'Footballers from every position.',positions:[]},
  {id:'attack',name:'Attack Draft',description:'Forwards, wingers and midfielders.',positions:['ST','WG','CM']},
  {id:'defense',name:'Defense Draft',description:'Goalkeepers, center-backs and full-backs.',positions:['GK','CB','FB']},
] as const satisfies ReadonlyArray<{id:DraftPool;name:string;description:string;positions:readonly Position[]}>;

export const draftBucket=(pool:DraftPool,band:number)=>{
  const positions:readonly Position[]=draftPools.find(p=>p.id===pool)!.positions;
  return ratingBucket(band).filter(card=>!positions.length||positions.includes(card.position));
};
export function draftOdds(state:DraftCounters):[number,number,number]{
  return state.withoutLegendary>=19?[0,0,100]:state.withoutEpic>=4?[0,97,3]:[70,27,3];
}
export function drawDraft(pool:DraftPool,state:DraftCounters,random:(max:number)=>number){
  let roll=random(100);
  const tier=draftOdds(state).findIndex(odds=>(roll-=odds)<0);
  const candidates=draftBucket(pool,tier+2);
  if(!candidates.length)throw new Error('Draft pool has no eligible footballers.');
  return {card:candidates[random(candidates.length)],tier,counters:{
    withoutEpic:tier>=1?0:state.withoutEpic+1,
    withoutLegendary:tier===2?0:state.withoutLegendary+1,
  }};
}

export type Opening={id:string;kind:'starter'|'pack'|'draft';item:string;cards:string[];date:number};
export interface Kickoff {
  starter:boolean;vouchers:number;packs:number;drafts:number;lineupChanged:boolean;
  guarantees:DraftCounters;weeklyMatches:number;weeklyClaimed:boolean;openings:Opening[];
}
export const kickoffState=(existing=false):Kickoff=>({
  starter:existing,vouchers:0,packs:0,drafts:0,lineupChanged:false,guarantees:{withoutEpic:0,withoutLegendary:0},
  weeklyMatches:0,weeklyClaimed:false,openings:[],
});
export function monday(now=Date.now()){
  const date=new Date(now);
  date.setUTCHours(0,0,0,0);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return date.getTime();
}
export const missions=[
  {id:'kickoff-starter',title:'Sign your first eleven',tip:'Open the free Starter Squad Pack.',amount:0,go:'welcome'},
  {id:'kickoff-match',title:'Complete your first club match',tip:'Play an eligible match from kickoff to full-time.',amount:250,go:'setup:solo'},
  {id:'kickoff-goal',title:'Score your first club goal',tip:'Score a goal in an eligible completed match.',amount:100,go:'setup:solo'},
  {id:'kickoff-pack',title:'Open a regular pack',tip:'Spend earned coins on a regular pack.',amount:100,go:'nav:packs'},
  {id:'kickoff-train',title:'Train a footballer',tip:'Advance a footballer’s attribute using match XP.',amount:150,go:'nav:collection'},
  {id:'kickoff-lineup',title:'Improve your lineup',tip:'Save a different starting XI.',amount:150,go:'nav:squad'},
  {id:'kickoff-draft',title:'Complete your first draft',tip:'Use an earned Draft Voucher.',amount:200,go:'nav:draft'},
] as const;
export const missionDone=(id:string,profile:Profile):boolean=>{
  const progress=profile.kickoff;
  if(id==='kickoff-starter')return Boolean(progress?.starter);
  if(id==='kickoff-match')return profile.played>0;
  if(id==='kickoff-goal')return profile.goals>0;
  if(id==='kickoff-pack')return (progress?.packs??0)>0;
  if(id==='kickoff-train')return Object.values(profile.development).some(value=>Object.values(value.boosts).some(points=>points>0));
  if(id==='kickoff-lineup')return Boolean(progress?.lineupChanged);
  if(id==='kickoff-draft')return (progress?.drafts??0)>0;
  return false;
};
export const fullKickoff=(profile:Profile)=>missions.every(m=>missionDone(m.id,profile));

export function earnings(s:Snapshot,side:Side){
  const opponent=side===0?1:0,goals=s.score[side],against=s.score[opponent];
  const result=goals>against?180:goals===against?90:30;
  const assists=Math.min(3,goals,s.events.filter(e=>e.type==='Goal'&&e.team===side&&!e.ownGoal&&e.assist).length);
  const items=[['Match completion',220],[goals>against?'Win bonus':goals===against?'Draw bonus':'Loss bonus',result],
    ['Goals',40*Math.min(5,goals)],['Assists',20*assists],['Clean sheet',against===0?60:0]] as const;
  const multiplier=[.9,1,1,1.2,1.4,1.4][s.config.difficulty]??1;
  const total=Math.round(items.reduce((sum,[,amount])=>sum+amount,0)*multiplier);
  return {items,multiplier,total};
}

export const minimumActivity=(seconds:number)=>Math.max(70,Math.ceil(seconds*6));
