import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {footballers} from '../src/shared/real-players.ts';
import {roster} from '../src/shared/roster.ts';

const root=new URL('../public/art/footballers/v1/',import.meta.url);
const seen=new Map<string,string>();
const summaries=await Promise.all(footballers.map(async ({slug})=>{
  return Promise.all(['body','portrait','actions','directions','walk'].map(async variant=>{
    const name=slug+'-'+variant+'.png',image=await readFile(new URL(name,root));
    if(image.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||image.toString('ascii',12,16)!=='IHDR'){
      throw new Error(name+' is not a PNG');
    }
    const width=image.readUInt32BE(16),height=image.readUInt32BE(20);
    const frames=variant==='walk'?6:variant==='actions'||variant==='directions'?4:0;
    if(frames&&(width!==frames*64||height!==64)){
      throw new Error(name+' must contain '+frames+' 64-pixel frames');
    }
    const digest=createHash('sha256').update(image).digest('hex'),same=seen.get(digest);
    if(same)throw new Error(name+' duplicates '+same);
    seen.set(digest,name);
    return image.length;
  }));
}));
const distinct=new Map(roster.map(card=>[card.playerId,card]));
const fallback=[...distinct.values()].filter(card=>!card.art).length;
console.log(JSON.stringify({
  uniqueIllustratedIdentities:footballers.length,
  cardPortraits:footballers.length,
  fullBodyImages:footballers.length,
  gameplayAtlases:footballers.length*3,
  sourcePoses:footballers.length*14,
  legacyIdentitiesWithProceduralArt:fallback,
  assetBytes:summaries.flat().reduce((total,bytes)=>total+bytes,0),
},null,2));
