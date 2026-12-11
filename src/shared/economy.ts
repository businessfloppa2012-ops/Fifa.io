import {rarities,roster} from './roster.ts';
import type {Rarity} from './roster.ts';
import type {Development} from './development.ts';
import {ratedPositions,ratingBucket} from './kickoff.ts';
import type {Kickoff} from './kickoff.ts';
import type {Position} from './roster.ts';
const legacyPacks = [
  {id:'touchline',name:'Touchline Pack',price:750,count:3,theme:'teal', odds:[36,48,14,2,0,0,0,0]},
  {id:'floodlight',name:'Floodlight Pack',price:1500,count:3,theme:'purple',odds:[0,46,39,13,1.8,.2,0,0]},
  {id:'night',name:'Night League Pack',price:3000,count:3,theme:'gold',odds:[0,0,58,31,9,1.6,0,.4]},
] as const;
export type Pack={id:string;name:string;price:number;count:number;theme:string;odds:readonly number[];band?:boolean;position?:Position};
const baseOdds=[58,28,11,2.7,.3] as const;
export const packs:readonly Pack[]=[
  {id:'standard',name:'Standard Pack',price:1000,count:1,theme:'teal',odds:baseOdds,band:true},
  {id:'triple',name:'Triple Pack',price:2700,count:3,theme:'purple',odds:baseOdds,band:true},
  {id:'builder',name:'Club Builder',price:4500,count:5,theme:'gold',odds:baseOdds,band:true},
  ...ratedPositions.map(position=>({id:'position-'+position.toLowerCase(),name:position+' Pack',price:1500,count:1,theme:'teal',odds:baseOdds,band:true,position})),
];
export const packById=(id:string)=>[...packs,...legacyPacks].find(pack=>pack.id===id) as Pack|undefined;
export const packBuckets = rarities.map(tier=>roster.filter(c=>c.rarity===tier&&c.art));
export function draw(pack:Pack, random:(max:number)=>number) {
  return Array.from({length:pack.count},()=>{
    let roll=random(10000);
    const tier=pack.odds.findIndex(odds=>(roll-=Math.round(odds*100))<0);
    const pool=pack.band?ratingBucket(tier,pack.position):packBuckets[tier];
    if(!pool?.length)throw new Error('Pack rarity has no candidates');
    return pool[random(pool.length)].id;
  });
}
export function price(rarity:Rarity) {return [350,600,1500,3200,6200,9000,11000,14000][rarities.indexOf(rarity)];}
export const objectives = [
  {id:'first',title:'First whistle',detail:'Complete an eligible match',metric:'played',goal:1,reward:500},
  {id:'goals',title:'Find the net',detail:'Score five goals in eligible matches',metric:'goals',goal:5,reward:750},
  {id:'wins',title:'On a run',detail:'Win three eligible matches',metric:'wins',goal:3,reward:1000},
  {id:'collection',title:'Strength in depth',detail:'Own 20 different footballers',metric:'collected',goal:20,reward:1250},
] as const;
export interface History {id:string;mode:string;for:number;against:number;coins:number;xp:number;rating:number;date:number;}
export interface Profile {
  username:string;guest:boolean;coins:number;xp:number;rating:number;best:number; inventory:Record<string,number>;
  development:Record<string,Development>;
  kickoff?:Kickoff;
  rankPoints?:number;
  team?:import('./team.ts').TeamSetup;
  squad:{name:string;formation:import('./roster.ts').Formation;tactic:import('./roster.ts').Tactic;ids:string[]};
  claims:string[];history:History[];played:number;wins:number;draws:number;goals:number;against:number;collected:number;
}
export function division(rating:number) {
  return rating>=1700?'Champion':rating>=1500?'Diamond':rating>=1300?'Gold':rating>=1100?'Silver':'Bronze';
}
