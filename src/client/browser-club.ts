import {defaultSheet} from '../shared/match.ts';
import type {Snapshot} from '../shared/match.ts';
import {byId,formations,tactics} from '../shared/roster.ts';
import {draw,objectives,packById,price} from '../shared/economy.ts';
import type {Profile} from '../shared/economy.ts';
import {draftPools,drawDraft,earnings,fullKickoff,kickoffCards,kickoffLineup,kickoffState,minimumActivity,missionDone,missions,monday,starterCoins} from '../shared/kickoff.ts';
import type {Kickoff,Opening} from '../shared/kickoff.ts';
import {materialPreview,participation,rankPreview,train,trainings,untrained} from '../shared/development.ts';
import type {Training} from '../shared/development.ts';
import {editTeamSetup,teamSetup} from '../shared/team.ts';

const storageKey='retro-league-browser-club-v1';
type BrowserClub=Profile&{kickoff:Kickoff;week?:number;materialReceipts?:{key:string;action:string}[]};
export function readBrowserClub():BrowserClub|null{
  try{
    const saved:Profile&{week?:number}|null=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(!saved)return null;
    const club:BrowserClub={...saved,kickoff:saved.kickoff??kickoffState(Object.keys(saved.inventory).length>0)};
    club.collected=Object.keys(club.inventory).length;
    if(club.week!==monday()){
      club.week=monday();club.kickoff.weeklyMatches=0;club.kickoff.weeklyClaimed=false;
    }
    return club;
  }catch{return null;}
}
export function saveBrowserClub<T extends Profile>(club:T):T{
  localStorage.setItem(storageKey,JSON.stringify(club));
  return club;
}
function update<T>(operation:()=>T):Promise<T>{
  return navigator.locks?.request(storageKey,()=>operation())??Promise.resolve().then(operation);
}
const random=(max:number)=>{
  const ceiling=2**32-(2**32%max),value=new Uint32Array(1);
  do crypto.getRandomValues(value);while(value[0]>=ceiling);
  return value[0]%max;
};
export function createBrowserClub(){
  return update(()=>readBrowserClub()??saveBrowserClub({
    username:'Local Club',guest:true,coins:0,xp:0,rating:1000,best:1000,inventory:{},
    squad:{...defaultSheet,ids:[],name:'First XI'},development:{},claims:[],history:[],kickoff:kickoffState(),
    played:0,wins:0,draws:0,goals:0,against:0,collected:0,
  }));
}
function grant(club:BrowserClub,opening:Opening,delta:number){
  for(const id of opening.cards)club.inventory[id]=(club.inventory[id]??0)+1;
  club.kickoff.openings=[opening,...club.kickoff.openings].slice(0,24);
  club.collected=Object.keys(club.inventory).length;
  club.coins+=delta;
  return {cards:opening.cards,delta,profile:saveBrowserClub(club)};
}
export function browserStarter(){
  return update(()=>{
    const club=readBrowserClub();
    if(!club)throw new Error('Create a club to open your starter pack.');
    const opened=club.kickoff.openings.find(o=>o.kind==='starter');
    if(opened)return {cards:opened.cards,delta:starterCoins,profile:club};
    if(club.kickoff.starter)throw new Error('Your club already owns a squad.');
    club.kickoff.starter=true;
    club.squad.ids=[...kickoffLineup];
    return grant(club,{id:'kickoff:starter',kind:'starter',item:'starter',cards:kickoffCards,date:Date.now()},starterCoins);
  });
}
export function browserConfigureTeam(body:unknown){
  return update(()=>{
    const club=readBrowserClub();
    if(!club)throw new Error('Create a club first.');
    club.team=editTeamSetup(club.team,club.squad.ids,club.inventory,body);
    return saveBrowserClub(club);
  });
}
export function browserSquad(squad:Profile['squad']){
  return update(()=>{
    const club=readBrowserClub();
    if(!club)throw new Error('Create a club first.');
    if(!/^[\p{L}\p{N} _-]{1,24}$/u.test(squad.name))throw new Error('Choose a squad name of 1–24 characters.');
    if(!Object.hasOwn(formations,squad.formation)||!tactics.includes(squad.tactic)||squad.ids.length!==11||
      new Set(squad.ids.map(id=>byId.get(id)?.playerId)).size!==11||squad.ids.some(id=>!club.inventory[id]))
      throw new Error('Choose 11 different footballers you own.');
    if(squad.ids.some((id,i)=>club.squad.ids[i]!==id))club.kickoff.lineupChanged=true;
    club.squad={...squad,ids:[...squad.ids]};
    if(club.team)club.team=teamSetup(club.team,squad.ids,club.inventory);
    return saveBrowserClub(club);
  });
}
export function browserTrainMaterials(card:string,materials:string[],key:string){
  return update(()=>{
    const club=readBrowserClub();
    if(!club)throw new Error('Create a club first.');
    const action=card+':'+[...materials].sort().join(',');
    const receipt=club.materialReceipts?.find(item=>item.key===key);
    if(receipt){
      if(receipt.action!==action)throw new Error('This transaction key is already in use.');
      return club;
    }
    const preview=materialPreview(club,card,materials);
    if(club.coins<preview.cost)throw new Error('You need more coins.');
    for(const id of preview.ids)if(--club.inventory[id]===0)delete club.inventory[id];
    club.coins-=preview.cost;club.development[card]=preview.development;
    club.collected=Object.keys(club.inventory).length;
    club.materialReceipts=[{key,action},...(club.materialReceipts??[])].slice(0,32);
    return saveBrowserClub(club);
  });
}
export function browserPurchase(kind:string,id:string,key:string){
  return update(()=>{
    const club=readBrowserClub();
    if(!club)throw new Error('Create a club first.');
    const previous=club.kickoff.openings.find(opening=>opening.id===key);
    if(previous){
      if(previous.kind!==kind||previous.item!==id)throw new Error('Transaction key was already used.');
      return {cards:previous.cards,delta:kind==='pack'?-(packById(id)?.price??0):0,profile:club};
    }
    const pack=kind==='pack'?packById(id):undefined,card=byId.get(id);
    if(kind==='draft'){
      const pool=draftPools.find(candidate=>candidate.id===id);
      if(!pool||club.kickoff.vouchers<1)throw new Error('Earn a Draft Voucher in Kickoff Missions.');
      const pull=drawDraft(pool.id,club.kickoff.guarantees,random);
      club.kickoff.vouchers--;club.kickoff.drafts++;club.kickoff.guarantees=pull.counters;
      return grant(club,{id:key,kind:'draft',item:id,cards:[pull.card.id],date:Date.now()},0);
    }
    if(kind==='pack'&&pack){
      if(club.coins<pack.price)throw new Error('You need more coins.');
      club.kickoff.packs++;
      return grant(club,{id:key,kind:'pack',item:id,cards:draw(pack,random),date:Date.now()},-pack.price);
    }
    if(!card||!['recruit','exchange'].includes(kind))throw new Error('This item is unavailable.');
    const delta=kind==='recruit'?-price(card.rarity):Math.floor(price(card.rarity)*.18);
    if(club.coins+delta<0)throw new Error('You need more coins.');
    if(kind==='recruit'&&club.inventory[id])throw new Error('That footballer is already in your collection.');
    if(kind==='exchange'&&(club.inventory[id]??0)<2)throw new Error('Choose a duplicate card.');
    club.inventory[id]=(club.inventory[id]??0)+(kind==='recruit'?1:-1);
    club.collected=Object.keys(club.inventory).length;club.coins+=delta;
    return {cards:kind==='recruit'?[id]:[],delta,profile:saveBrowserClub(club)};
  });
}
export function browserUpgrade(id:string,field:Training,expected:number){
  return update(()=>{
    const club=readBrowserClub(),card=byId.get(id);
    if(!club?.inventory[id]||!card||!trainings.includes(field))throw new Error('This footballer is unavailable.');
    const state=club.development[id]??untrained;
    if((state.boosts[field]??0)!==expected)throw new Error('This footballer has changed. Reopen the development screen.');
    const next=train(card,state,field);
    if(!next)throw new Error('This upgrade is unavailable.');
    club.development[id]=next;
    return saveBrowserClub(club);
  });
}
export function browserRank(id:string,expected:number){
  return update(()=>{
    const club=readBrowserClub(),state=club?.development[id],preview=state&&rankPreview(state);
    if(!club?.inventory[id]||!state||!preview||preview.current!==expected||preview.level<preview.required)
      throw new Error('Rank requirements are not met.');
    const points=club.rankPoints??0;
    if(points<preview.cost)throw new Error('Earn more Rank Points in club matches.');
    club.rankPoints=points-preview.cost;club.development[id]={...state,rank:preview.next};
    return saveBrowserClub(club);
  });
}
export function browserClaim(id:string){
  const club=readBrowserClub(),objective=objectives.find(o=>o.id===id);
  if(!club||!objective||club.claims.includes(id)||club[objective.metric]<objective.goal)throw new Error('Objective reward is unavailable.');
  club.claims.push(id);club.coins+=objective.reward;
  return saveBrowserClub(club);
}
export function browserClaimKickoff(id:string){
  return update(()=>{
    const club=readBrowserClub(),mission=missions.find(m=>m.id===id);
    const chapter=id==='kickoff-chapter',weekly=id==='kickoff-weekly',key=weekly?'weekly:'+monday():id;
    if(!club||!mission&&!chapter&&!weekly)throw new Error('Unknown Kickoff reward.');
    if(club.claims.includes(key))return club;
    if(mission&&(!mission.amount||!missionDone(id,club))||chapter&&!fullKickoff(club)||weekly&&club.kickoff.weeklyMatches<3)
      throw new Error('This mission is still in progress.');
    club.claims.push(key);
    club.coins+=chapter?500:mission?.amount??0;
    if(chapter||weekly||id==='kickoff-match')club.kickoff.vouchers++;
    if(chapter||id==='kickoff-match')club.rankPoints=(club.rankPoints??0)+(chapter?3:2);
    if(weekly)club.kickoff.weeklyClaimed=true;
    return saveBrowserClub(club);
  });
}
export function browserResult(s:Snapshot,active:number,matchId:string){
  const club=readBrowserClub();
  if(!club?.kickoff.starter||s.phase!=='Full-time'||s.config.practice||s.config.shootout||s.config.seconds<30||
    active<minimumActivity(s.config.seconds)||club.history.some(match=>match.id===matchId))return null;
  const [goals,against]=s.score,win=goals>against,tie=goals===against;
  const coins=earnings(s,0).total,xp=65+(win?60:tie?30:0);
  for(const p of participation(s,0)){
    if(!club.inventory[p.id])continue;
    const state=club.development[p.id]??untrained;
    club.development[p.id]={...state,xp:state.xp+p.xp};
  }
  club.coins+=coins;club.xp+=xp;club.played++;club.wins+=Number(win);club.draws+=Number(tie);club.goals+=goals;club.against+=against;
  club.history.unshift({id:matchId,date:Date.now(),mode:'solo',for:goals,against,coins,xp,rating:0});
  club.history=club.history.slice(0,12);
  if(s.config.seconds>=120)club.rankPoints=(club.rankPoints??0)+1;
  if(s.config.seconds>=240)club.kickoff.weeklyMatches++;
  return {profile:saveBrowserClub(club),coins,xp};
}
