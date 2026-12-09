import {defaultSheet} from '../shared/match.ts';
import type {Snapshot} from '../shared/match.ts';
import {byId,starter} from '../shared/roster.ts';
import {draw,objectives,packs,price} from '../shared/economy.ts';
import type {Profile} from '../shared/economy.ts';
import {participation,train,trainings,untrained} from '../shared/development.ts';
import type {Training} from '../shared/development.ts';

const storageKey='retro-league-browser-club-v1';
export function readBrowserClub():Profile|null{
  try{
    const club:Profile|null=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(club){
      for(const id of starter)club.inventory[id]??=1;
      club.collected=Object.keys(club.inventory).length;
    }
    return club;
  }
  catch{return null;}
}
export function saveBrowserClub(club:Profile){
  localStorage.setItem(storageKey,JSON.stringify(club));
  return club;
}
export function createBrowserClub(){
  return readBrowserClub()??saveBrowserClub({
    username:'Local Club',guest:true,coins:5000,xp:0,rating:1000,best:1000,inventory:Object.fromEntries(starter.map(id=>[id,1])),
    squad:{...defaultSheet,ids:[...starter],name:'First XI'},development:{},claims:[],history:[],
    played:0,wins:0,draws:0,goals:0,against:0,collected:starter.length,
  });
}
export function browserPurchase(kind:string,id:string){
  const club=readBrowserClub();
  const card=byId.get(id),pack=packs.find(p=>p.id===id);
  if(!club||!(kind==='pack'?pack:card)||!['pack','recruit','exchange'].includes(kind))throw new Error('This item is unavailable.');
  const delta=kind==='pack'?-pack!.price:kind==='recruit'?-price(card!.rarity):Math.floor(price(card!.rarity)*.18);
  if(club.coins+delta<0)throw new Error('You need more coins.');
  if(kind==='recruit'&&club.inventory[id])throw new Error('That footballer is already in your collection.');
  if(kind==='exchange'&&(club.inventory[id]??0)<2)throw new Error('Choose a duplicate card.');
  const cards=kind==='pack'?draw(pack!,max=>Math.floor(Math.random()*max)):kind==='recruit'?[id]:[];
  if(kind==='exchange')club.inventory[id]--;
  for(const cardId of cards)club.inventory[cardId]=(club.inventory[cardId]??0)+1;
  club.collected=Object.keys(club.inventory).length;
  club.coins+=delta;
  return {cards,delta,profile:saveBrowserClub(club)};
}
export function browserUpgrade(id:string,field:Training){
  const club=readBrowserClub(),card=byId.get(id);
  if(!club?.inventory[id]||!card||!trainings.includes(field))throw new Error('This footballer is unavailable.');
  const next=train(card,club.development[id]??untrained,field);
  if(!next)throw new Error('This upgrade is unavailable.');
  club.development[id]=next;
  return saveBrowserClub(club);
}
export function browserClaim(id:string){
  const club=readBrowserClub(),objective=objectives.find(o=>o.id===id);
  if(!club||!objective||club.claims.includes(id)||club[objective.metric]<objective.goal)throw new Error('Objective reward is unavailable.');
  club.claims.push(id);club.coins+=objective.reward;
  return saveBrowserClub(club);
}
export function browserResult(s:Snapshot,active:number){
  const club=readBrowserClub();
  if(!club||active<Math.max(70,Math.ceil(s.config.seconds*6)))return null;
  const [goals,against]=s.score,win=goals>against,tie=goals===against;
  const coins=180+(win?250:tie?90:0),xp=65+(win?60:tie?30:0);
  for(const p of participation(s,0)){
    if(!club.inventory[p.id])continue;
    const state=club.development[p.id]??untrained;
    club.development[p.id]={...state,xp:state.xp+p.xp};
  }
  club.coins+=coins;club.xp+=xp;club.played++;club.wins+=Number(win);club.draws+=Number(tie);club.goals+=goals;club.against+=against;
  club.history.unshift({id:crypto.randomUUID(),date:Date.now(),mode:'solo',for:goals,against,coins,xp,rating:0});
  club.history=club.history.slice(0,12);
  return {profile:saveBrowserClub(club),coins,xp};
}
