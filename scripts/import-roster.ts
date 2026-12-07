import {readFile,writeFile,rename} from 'node:fs/promises';
import {attributes,rarities} from '../src/shared/roster.ts';
import type {Card} from '../src/shared/roster.ts';

const input=process.argv[2];
if(!input)throw new Error('Usage: npm run roster:import -- path/to/authorized-pack.json [--dry-run]');
const target=new URL('../src/shared/authorized-roster.json',import.meta.url);
type Entry={id:string;playerId:string; facts:Record<string,unknown>; gameplay:Record<string,unknown>; permission:Record<string,unknown>};
const data=JSON.parse(await readFile(input,'utf8')) as {schema?:number;entries?:unknown[]};
const previous=JSON.parse(await readFile(target,'utf8')) as Card[];
if(data.schema!==1||!Array.isArray(data.entries)||!data.entries.length||data.entries.length>5000)throw new Error('Expected schema version 1 and 1–5,000 entries.');
const positions=['GK','CB','FB','CM','WG','ST'];
const isRecord=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const fmt=(v:unknown,max=100)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
const inRange=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const optional=(v:unknown,check:(value:unknown)=>boolean)=>v===undefined||check(v);
const date=(v:unknown)=>{
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const d=new Date(v+'T00:00:00.000Z');
  return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&d.getTime()<=Date.now();
};
const web=(v:unknown)=>{
  try{const url=new URL(String(v));return (url.protocol==='https:'||url.protocol==='http:')&&url.hostname.length>0&&!url.username&&!url.password;}catch{return false;}
};
const cards=new Map(previous.map(c=>[c.id,c]));
const imported=new Set<string>();
for(const [i,raw] of data.entries.entries()){
  const error=(why:string):never=>{throw new Error('Entry '+(i+1)+': '+why);};
  if(!isRecord(raw))error('Expected an object.');
  const {id,playerId,facts,gameplay,permission}=raw as Entry;
  if(typeof id!=='string'||!/^f[1-9][0-9]{3,5}$/.test(id)||typeof playerId!=='string'||!/^licensed-[a-z0-9-]{3,80}$/.test(playerId))
    error('Use f1000–f999999 card IDs and stable licensed-* player IDs.');
  if(imported.has(id)||cards.has(id)&&cards.get(id)?.playerId!==playerId)error('Duplicate card ID or changed player identity.');
  if(!isRecord(permission)||permission.approved!==true||!fmt(permission.reference,250))error('Supply an approved usage record and its reference.');
  if(!isRecord(facts)||!fmt(facts.name)||!fmt(facts.country)||!fmt(facts.club)||!fmt(facts.league)||!positions.includes(String(facts.position))||
    !web(facts.source)||!date(facts.verified)||!inRange(facts.number,1,99)||!optional(facts.internationalNumber,v=>inRange(v,1,99))||
    !optional(facts.nationTeam,fmt)||!optional(facts.height,v=>inRange(v,110,230))||!optional(facts.dateOfBirth,date))
    error('Required club, identity, position, shirt number, source or verification date is missing or invalid.');
  if(!isRecord(gameplay)||!isRecord(gameplay.attributes)||!attributes.every(a=>inRange((gameplay.attributes as Record<string,unknown>)[a],1,99))||
    !inRange(gameplay.overall,1,99)||!rarities.includes(gameplay.rarity as Card['rarity'])||!fmt(gameplay.edition,40)||!fmt(gameplay.ability,50)||
    !['L','R'].includes(String(gameplay.foot))||!inRange(gameplay.weakFoot,1,5)||!inRange(gameplay.stars,1,5)||!inRange(gameplay.look,0,999999)||
    !Array.isArray(gameplay.secondary)||gameplay.secondary.some(role=>!positions.includes(String(role))))
    error('Gameplay data must contain valid ratings, rarity, positions, foot, style and appearance.');
  const allowedFacts=['name','country','club','league','nationTeam','internationalNumber','dateOfBirth','height','position','number','source','verified'];
  const allowedGameplay=['secondary','foot','weakFoot','stars','overall','rarity','edition','ability','attributes','look'];
  const pick=(source:Record<string,unknown>,keys:string[])=>Object.fromEntries(keys.filter(key=>source[key]!==undefined).map(key=>[key,source[key]]));
  const card={...pick(facts,allowedFacts),...pick(gameplay,allowedGameplay),id,playerId} as Card;
  cards.set(id,card);imported.add(id);
}
if(process.argv.includes('--dry-run'))console.log('Validated '+imported.size+' authorized card records.');
else {
  const temporary=new URL('authorized-roster.tmp',target);
  await writeFile(temporary,JSON.stringify([...cards.values()].sort((a,b)=>a.id.localeCompare(b.id)),null,2)+'\n',{flag:'wx'});
  await rename(temporary,target);
  console.log('Validated and updated '+imported.size+' authorized card records. Rebuild to use the roster snapshot.');
}
