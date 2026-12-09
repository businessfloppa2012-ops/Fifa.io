import {realCards,scoutCards} from '../shared/real-players.ts';
import {footballerArt} from './footballer-art.ts';

const source=[
  {card:'f86',look:85,name:'odu',skin:'#ac6237',hair:'#261e24',pony:false},
  {card:'f75',look:74,name:'arias',skin:'#d89057',hair:'#623820',pony:false},
  {card:'f108',look:107,name:'kern',skin:'#edaf74',hair:'#a8791c',pony:true},
  {card:'f2',look:1,name:'serra',skin:'#ba7141',hair:'#2b2029',pony:false},
] as const;
export const showcase:Record<string,{body:string;portrait:string}>=Object.fromEntries(source.map(({card,name})=>[card,{
  body:`/art/players/${name}-body.png`,portrait:`/art/players/${name}-portrait.png`,
}]));
for(const card of [...realCards,...scoutCards])showcase[card.id]=footballerArt(card.art!);
export const spotlight=realCards.filter(card=>['ronaldo','messi','mbappe','kelly'].includes(card.art!));
export const showcaseByLook=new Map<number,typeof source[number]>(source.map(entry=>[entry.look,entry]));
export const localFeatured=()=>location.hostname==='localhost'||location.hostname==='127.0.0.1'||location.hostname==='[::1]';
