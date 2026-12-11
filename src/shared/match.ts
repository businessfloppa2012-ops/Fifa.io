import {byId, chemistry, chemistryAt, clubs, formations, roster, starter, tactics} from './roster.ts';
import type {Card, Formation, Position, Tactic} from './roster.ts';
import {gameplayProfiles} from './tempo.ts';
import type {ChargeKind,Gameplay} from './tempo.ts';
import type {Drill} from './drills.ts';
import {featuredCards} from './featured.ts';
import {skillNames} from './actions.ts';
import type {Skill,ShotMode,TouchKick} from './actions.ts';
import {developed} from './development.ts';
import type {Development} from './development.ts';
import {internationalAway} from './real-players.ts';
import {recordPenalty} from './shootout.ts';
import type {PenaltyResult,ShootoutView} from './shootout.ts';
import {boundaryCrossing,isSetPiece} from './match-rules.ts';
import type {OffsideReview,RefereeDecision,RestartView,SetPiecePhase} from './match-rules.ts';
import {diveDuration,keeperVolumes,sweptContact} from './keeper.ts';
import type {KeeperDive,Point3} from './keeper.ts';
import {substitutionLimit,substitutionWindows} from './team.ts';
import type {GamePlan,MatchTeamView,SetRole,TeamCommand,TeamSetup} from './team.ts';
export type {Gameplay} from './tempo.ts';

export const FIELD = {w:1260,h:816,mouth:164,bar:35,boxDepth:182,boxHalfWidth:222,sixDepth:60,sixHalfWidth:100,penalty:120,centerRadius:100};
export const BALL_RADIUS=4;
export const STEP = 1 / 60;
export const buttons = {sprint:1,pass:2,shot:4,through:8,cross:16,switch:32,skill:64,press:128,close:256,shield:512,tactics:1024,slide:2048,run:4096,rush:8192,stand:16384};
export const inputMask=Object.values(buttons).reduce((mask,bit)=>mask|bit,0);
export type Input = {x:number;y:number;bits:number;seq:number;cancel?:boolean;skill?:Skill;shotMode?:ShotMode;touchKick?:TouchKick;modern?:boolean};
export const emptyInput:Input = {x:0,y:0,bits:0,seq:0};
export type Side = 0 | 1;
export type PassingAssist = 'Assisted' | 'Semi' | 'Manual';
export type Phase = 'Kickoff' | 'In play' | 'Goal' | 'Throw-in' | 'Corner' | 'Goal kick' | 'Offside' | 'Free kick' | 'Penalty' | 'Half-time' | 'Full-time' | 'Indirect free kick';
type Action = 'run' | 'kick' | 'shot' | 'slide' | 'dive' | 'skill' | 'celebrate' | 'balanceLeft' | 'balanceRight' | 'jockey' |
  'roll' | 'rainbow' | 'heel' | 'volley' | 'header' | 'bicycle' | 'catch' | 'parry' | 'tackle' |
  'roulette' | 'elastico' | 'dragBack' | 'fakeShot' | 'croqueta' | 'sombrero' | 'throw';
type Vec = {x:number;y:number};
type KeeperStart=Vec&{dive?:KeeperDive};
export interface Config {seconds:number;difficulty:number;classic:boolean;practice:boolean;local:boolean;teams:[number,number];weather:'Clear'|'Rain'|'Snow';stadium:'Night Park'|'Sunset Bowl'; offside:boolean; fouls:boolean; assist:boolean; passing?:PassingAssist; shooting?:PassingAssist; gameplay:Gameplay;practicePlayer?:string;practicePalette?:'club'|'national';shootout?:boolean;knockout?:boolean;practiceRestart?:SetPiecePhase;practiceDefense?:boolean;}
export const defaultConfig: Config = {seconds:360,difficulty:1,classic:true,practice:false,local:false,teams:[0,1],weather:'Clear',stadium:'Night Park',offside:true,fouls:true,assist:true,gameplay:'Authentic'};
export interface Sheet {formation:Formation;tactic:Tactic;ids:string[];development?:Record<string,Development>;team?:TeamSetup;}
export const defaultSheet: Sheet = {formation:'4-3-3',tactic:'Balanced',ids:starter};
export const opponentSheet:Sheet={...defaultSheet,ids:internationalAway};
interface Player extends Vec {id:number; card:Card; role:Position; team:Side; vx:number; vy:number; dx:number; dy:number; home:Vec; stamina:number; action:Action; anim:number; cooldown:number; yellow:number; out:boolean; chem:number;contact:number;stride:number;dive?:KeeperDive;enteredAt:number;}
interface Ball extends Vec {z:number;vx:number;vy:number;vz:number;spin:number;owner:number;last:number;lock:number;}
interface Stats {poss:number;shots:number;target:number;passes:number;complete:number;tackles:number;saves:number;fouls:number;xg:number;}
export interface MatchEvent {tick:number;minute?:number;type:string;team:Side;player?:string;assist?:string;score:[number,number];card?:string;number?:number;position?:Position;ownGoal?:boolean;detail?:string;decision?:RefereeDecision;}
interface ViewPlayer extends Vec {vx:number;vy:number;dx:number;dy:number;id:number;card:string;role:Position;team:Side;stamina:number;action:Action;out:boolean;dive?:KeeperDive;}
export interface Snapshot {
  tick:number; phase:Phase; clock:number; half:number; score:[number,number]; players:ViewPlayer[];
  ball:Pick<Ball,'x'|'y'|'z'|'owner'>; selected:[number,number]; stats:[Stats,Stats]; events:MatchEvent[];
  power:[number,number]; charge?:[ChargeKind|null,ChargeKind|null]; tactics:[Tactic,Tactic]; ack:[number,number]; config:Config; restart?:RestartView; shootout?:ShootoutView; keeperCountdown?:number;penaltyLive?:Side;
  management?:[MatchTeamView|null,MatchTeamView|null];
  appearances?:{card:string;team:Side;role:Position;out:boolean;share:number}[];
}
type Replaced={card:string;role:Position;enteredAt:number;leftAt:number};
type MatchTeam={setup:TeamSetup;base:Formation;formation:Formation;active:number|null;tune?:GamePlan;
  bench:Card[];pending:Map<number,string>;used:number;windows:number;lastWindow:number;replaced:Replaced[]};
const MID = {x:FIELD.w/2,y:FIELD.h/2};
const stats = ():Stats => ({poss:0,shots:0,target:0,passes:0,complete:0,tackles:0,saves:0,fouls:0,xg:0});
export const clamp = (n:number,a:number,b:number) => Math.min(b,Math.max(a,n));
const delta = (a:Vec,b:Vec) => ({x:b.x-a.x,y:b.y-a.y});
const dist = (a:Vec,b:Vec) => Math.hypot(a.x-b.x,a.y-b.y);
function unit(v:Vec):Vec {const h = Math.hypot(v.x,v.y); return h ? {x:v.x/h,y:v.y/h} : {x:0,y:0};}
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
const other = (side:Side):Side => side === 0 ? 1 : 0;
const offBalance=(p:Player)=>p.action==='balanceLeft'||p.action==='balanceRight';
function chargeKind(action:number,flags:number,power:number):ChargeKind|null {
  if(action===buttons.shot)return flags&buttons.shield?'chip':flags&buttons.close?'finesse':flags&buttons.sprint?'low':power>=.78?'power':'shot';
  if(action===buttons.through)return flags&buttons.sprint?'lob':flags&buttons.close?'dink':'through';
  if(action===buttons.cross)return 'cross';
  return action===buttons.pass?flags&buttons.sprint?'driven':'pass':null;
}
const footwork = {
  stepover:[2,5,22,23,'skill'],roulette:[3,9,34,38,'roulette'],elastico:[4,10,59,42,'elastico'],
  roll:[2,6,8,57,'roll'],dragBack:[2,6,-44,10,'dragBack'],fakeShot:[2,5,13,35,'fakeShot'],
  croqueta:[3,8,19,74,'croqueta'],
} as const;
export function getClub(config:Config, side:Side) {return clubs[config.teams[side]] ?? clubs[side];}

export function shape(formation: Formation): Vec[] {
  const rows=formation.split(' ')[0].split('-').map(Number);
  const positions=[{x:.065,y:.5}, ...rows.flatMap((count,row) => Array.from({length:count},(_,i) =>
    ({x:mix(.23,.79,row/(rows.length-1)),y:(i+1)/(count+1)})))];
  if(formation==='4-3-3 Attack')positions[6].x+=.093;
  if(formation==='4-3-3 Holding')positions[6].x-=.093;
  return positions;
}
export class Match {
  config: Config;
  tick = 0;
  half = 1;
  elapsed = 0;
  phase: Phase = 'Kickoff';
  score: [number,number] = [0,0];
  private shootout?:ShootoutView;
  players: Player[];
  ball: Ball = {...MID,z:0,vx:0,vy:0,vz:0,spin:0,owner:-1,last:-1,lock:0};
  selected: [number,number] = [9,20];
  stats: [Stats,Stats] = [stats(),stats()];
  events: MatchEvent[] = [];
  plans: [Tactic,Tactic];
  human: [boolean,boolean];
  power: [number,number] = [0,0];
  input: [Input,Input] = [{...emptyInput},{...emptyInput}];
  activeTicks: [number,number] = [0,0];
  private previous = [0,0];
  private chargeAction = [0,0];
  private chargeFlags = [0,0];
  private chargeOwner = [-1,-1];
  private shotMode:[ShotMode?,ShotMode?] = [];
  private priorShot=[-Infinity,-Infinity];
  private dead = 0;
  private restart: {phase:Phase;team:Side;spot:Vec} = {phase:'Kickoff',team:0,spot:MID};
  private pass: {team:Side;from:number;scoringTouch:boolean;offside:Map<number,OffsideReview>} | undefined;
  private setPiece?: {view:RestartView;age:number;aim:Vec;charged:boolean;release?:{at:number;power:number}};
  private restartContact?:{kind:SetPiecePhase;player:number;side:Side};
  private lastPass: {from:number;to:number;tick:number} | undefined;
  private shot: {team:Side;on:boolean;at:number} | undefined;
  private penaltyFlight?: {since:number;side:Side;keeper:number;attempted:boolean};
  private held = 0;
  private keeperHolding=-1;
  private wallJump?:{player:number;until:number};
  private advantage?:{victim:Side;offender:number;spot:Vec;kind:'Penalty'|'Free kick';reason:string;expires:number};
  private restartGrace = 0;
  private pressers:[number,number]=[-1,-1];
  private skillTouch?:{player:number;at:number;kind:'rainbow'|'heel'|'sombrero';dir:Vec};
  private practiceFeed?:{player:number;at:number};
  private runs: [({id:number;expires:number;start:number;curve:number}|undefined),({id:number;expires:number;start:number;curve:number}|undefined)] = [undefined,undefined];
  private seed: number;
  private management:[MatchTeam|null,MatchTeam|null]=[null,null];
  private stoppage=0;

  constructor(config: Partial<Config> = {}, sheets?: [Sheet,Sheet], human?: [boolean,boolean], seed = 0x861c) {
    this.config = {...defaultConfig,...config};
    this.human = human ?? [true,this.config.local];
    const selectedSheets = sheets ?? [defaultSheet,opponentSheet];
    this.plans = [selectedSheets[0].tactic,selectedSheets[1].tactic];
    this.seed = seed || 1;
    this.players = ([0,1] as Side[]).flatMap(team => {
      const sheet = selectedSheets[team], spots = shape(sheet.formation);
      const cards = spots.map((_,i) => {
        const card=byId.get(sheet.ids[i]) ?? (this.config.practice?featuredCards.get(sheet.ids[i]):undefined) ?? byId.get(starter[i])!;
        return developed(card,sheet.development?.[card.id]);
      });
      const links = chemistry(cards,sheet.formation);
      return spots.map((spot,i):Player => {
        const home = {x:FIELD.w*(team ? 1-spot.x : spot.x),y:FIELD.h*spot.y};
        return {...home,home,id:team*11+i,team,card:cards[i],role:formations[sheet.formation][i],vx:0,vy:0,dx:team?-1:1,dy:0,
          stamina:100,action:'run',anim:0,cooldown:0,yellow:0,out:false,chem:links[i],contact:0,stride:0,enteredAt:0};
      });
    });
    if(!this.config.practice&&!this.config.shootout){
      for(const side of [0,1] as const){
        const sheet=selectedSheets[side],setup=sheet.team;
        if(!setup)continue;
        const bench=setup.bench.flatMap(id=>{
          const card=byId.get(id);return card?[developed(card,sheet.development?.[id])]:[];
        });
        this.management[side]={setup,base:sheet.formation,formation:sheet.formation,active:null,bench,pending:new Map(),used:0,windows:0,lastWindow:-1,replaced:[]};
      }
    }
    if(this.config.shootout){
      this.shootout={turn:0,results:[[],[]]};
      this.beginShootoutKick();
      return;
    }
    this.begin('Kickoff',0,MID,this.config.practice?0:.85);
    if (this.config.practice) {
      this.human[1] = true;this.resume();
      if(this.config.practiceRestart){
        const kind=this.config.practiceRestart,side=this.config.practiceDefense?1:0;
        this.human[1]=false;
        const spot=kind==='Penalty'?{x:side?FIELD.penalty:FIELD.w-FIELD.penalty,y:MID.y}:kind==='Corner'?{x:FIELD.w-4,y:4}:kind==='Throw-in'?{x:FIELD.w*.7,y:0}:{x:FIELD.w-230,y:MID.y+55};
        this.award(kind,side,spot,'Football Academy restart practice.');
        return;
      }
      const featured=this.players.find(p=>p.team===0&&(p.card.id===this.config.practicePlayer||featuredCards.has(p.card.id)));
      if(featured){
        const prior=this.players[this.selected[0]];
        if(prior!==featured)Object.assign(prior,prior.home);
        Object.assign(featured,{x:FIELD.w*.57,y:featured.role==='WG'?FIELD.h*.76:MID.y});
        Object.assign(this.ball,{x:featured.x+8,y:featured.y});this.acquire(featured);
      }
    }
  }
  teamView(side:Side):MatchTeamView|null{
    const state=this.management[side];
    return state?{formation:state.formation,active:state.active,plans:state.setup.plans.map(plan=>plan&&({name:plan.name,formation:plan.formation})),
      bench:state.bench.map(c=>c.id),pending:[...state.pending].map(([out,incoming])=>({out,incoming})),
      used:state.used,windows:state.windows,captain:this.rolePlayer(side,'captain')?.card.id}:null;
  }
  manageTeam(side:Side,command:TeamCommand){
    const state=this.management[side];
    if(!state||this.phase==='Full-time'||this.shootout)throw new Error('Team changes are unavailable in this match.');
    if(command.type==='plan'){
      const plan=state.setup.plans[command.slot];
      if(!plan&&command.slot!==-1)throw new Error('That Game Plan is unavailable.');
      const formation=plan?.formation??state.base;
      if(state.formation!==formation)this.setShape(side,formation);
      state.formation=formation;state.active=plan?command.slot:null;state.tune=plan??undefined;
      return;
    }
    if(command.type==='cancel-sub'){state.pending.delete(command.out);return;}
    const player=this.players[command.out],incoming=state.bench.find(c=>c.id===command.incoming);
    if(!player||player.team!==side||player.out||!incoming||(player.role==='GK')!==(incoming.position==='GK'))
      throw new Error('Choose an eligible starter and reserve.');
    if(state.used+state.pending.size>=substitutionLimit&&!state.pending.has(player.id))throw new Error('All five substitutions are allocated.');
    const currentWindow=state.lastWindow===this.stoppage&&this.phase!=='In play';
    if(state.windows>=substitutionWindows&&!currentWindow&&this.phase!=='Half-time')throw new Error('No substitution windows remain before the next interval.');
    if([...state.pending].some(([out,id])=>id===incoming.id&&out!==player.id))throw new Error('That reserve is already queued.');
    state.pending.set(player.id,incoming.id);
    if(this.phase!=='In play'&&!this.setPiece?.view.ready)this.applySubstitutes();
  }
  private rolePlayer(side:Side,role:SetRole){
    const designated=this.management[side]?.setup.roles[role];
    return designated?this.players.find(p=>p.team===side&&!p.out&&p.card.id===designated):undefined;
  }
  private setShape(side:Side,formation:Formation){
    const start=side*11,keeper=this.players[start],unused=this.players.slice(start+1,start+11);
    const ordered=[keeper],positions=shape(formation),roles=formations[formation];
    for(let i=1;i<positions.length;i++){
      const spot=positions[i],role=roles[i],home={x:FIELD.w*(side?1-spot.x:spot.x),y:FIELD.h*spot.y};
      const fit=(p:Player)=>dist(p.home,home)+(p.card.position===role?0:p.card.secondary.includes(role)?90:185);
      unused.sort((a,b)=>fit(a)-fit(b));
      const p=unused.shift()!;p.home=home;p.role=role;ordered.push(p);
    }
    const links=chemistry(ordered.map(p=>p.card),formation);
    ordered.forEach((p,i)=>{p.chem=links[i];});
  }
  private applySubstitutes(){
    for(const side of [0,1] as const){
      const state=this.management[side];
      if(!state?.pending.size)continue;
      const interval=this.phase==='Half-time'||this.elapsed===0;
      if(!interval&&state.lastWindow!==this.stoppage&&state.windows>=substitutionWindows){state.pending.clear();continue;}
      let changed=false;
      for(const [out,id] of state.pending){
        const p=this.players[out],index=state.bench.findIndex(c=>c.id===id);
        if(p.out||index<0||state.used>=substitutionLimit)continue;
        const [card]=state.bench.splice(index,1);
        state.replaced.push({card:p.card.id,role:p.role,enteredAt:p.enteredAt,leftAt:this.elapsed});
        const name=p.card.name;
        Object.assign(p,{card,enteredAt:this.elapsed,stamina:100,vx:0,vy:0,action:'run',anim:0,cooldown:0,yellow:0,contact:0,stride:0,dive:undefined});
        state.used++;changed=true;
        this.event('Substitution',side,p);this.events.at(-1)!.detail=`${card.name} replaces ${name}.`;
      }
      if(changed&&!interval&&state.lastWindow!==this.stoppage){state.windows++;state.lastWindow=this.stoppage;}
      if(changed){
        const players=this.players.filter(p=>p.team===side&&!p.out);
        const links=chemistryAt(players.map(p=>p.card),players.map(p=>p.role));
        players.forEach((p,i)=>{p.chem=links[i];});
      }
      state.pending.clear();
    }
  }

  private random() {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return (this.seed >>> 0) / 4294967296;
  }
  private event(type:string,team:Side,player?: Player,assist?:Player,decision?:RefereeDecision) {
    this.events.push({type,team,tick:this.tick,minute:Math.min(this.half>2?120:90,1+Math.floor(this.elapsed*90/this.config.seconds)),
      player:player?.card.name,assist:assist?.card.name,score:[...this.score],
      ...(player?{card:player.card.id,number:player.card.number,position:player.role}:{}),
      ...(type==='Goal'&&player?{ownGoal:player.team!==team}:{}),...(decision?{decision}:{})});
    if (this.events.length > 64) this.events.shift();
  }
  preparePractice(drill:Drill){
    if(!this.config.practice||drill==='free')return;
    const attacker=this.players[this.selected[0]],keeper=this.players[11];
    const [passOne,passTwo]=[8,10,7].map(id=>this.players[id]).filter(player=>player!==attacker);
    const defender=this.players[2],opponent=this.players[20];
    const active=drill==='passing'?[attacker,passOne,passTwo,keeper]:drill==='defending'?[defender,opponent,keeper,this.players[0]]:[attacker,keeper];
    for(const player of this.players){player.out=!active.includes(player);player.vx=0;player.vy=0;}
    Object.assign(keeper,{x:FIELD.w-23,y:MID.y});
    this.selected=[attacker.id,keeper.id];
    if(drill==='defending'){
      Object.assign(defender,{x:MID.x-63,y:MID.y,dx:1,dy:0});
      Object.assign(opponent,{x:MID.x-18,y:MID.y,dx:-1,dy:0});
      Object.assign(this.ball,{x:MID.x-29,y:MID.y});
      this.selected[0]=defender.id;this.selected[1]=opponent.id;this.human[1]=false;this.acquire(opponent);return;
    }
    const ballward=drill==='passing'||drill==='rainbow'?MID.x+65:FIELD.w-166;
    Object.assign(attacker,{x:ballward,y:MID.y+(drill==='bicycle'?20:0),dx:drill==='bicycle'?-1:1,dy:0});
    Object.assign(passOne,{x:ballward+120,y:MID.y-45});
    Object.assign(passTwo,{x:ballward+99,y:MID.y+85});
    if(drill==='rainbow'&&attacker.card.stars<4)attacker.card=roster.find(card=>card.position==='ST'&&card.stars>=4)??attacker.card;
    Object.assign(this.ball,{x:attacker.x+10,y:attacker.y});
    if(drill==='bicycle'){
      Object.assign(this.ball,{owner:-1,last:attacker.id,lock:1.25,x:attacker.x+39,vx:0});
      this.practiceFeed={player:attacker.id,at:this.tick+59};
    }else this.acquire(attacker);
  }
  private closest(team:Side,spot:Vec,keeper=false,skip=-1) {
    let min = Infinity, result:Player|undefined;
    for (const p of this.players) {
      if (p.team !== team || p.out || p.id === skip || (!keeper && p.role === 'GK')) continue;
      const d = dist(p,spot);
      if (d < min) {min=d;result=p;}
    }
    return result;
  }
  private award(phase:SetPiecePhase,team:Side,spot:Vec,reason:string,player?:Player,lastTouch?:Side,review?:OffsideReview){
    this.event(phase,phase==='Offside'?other(team):team,player,undefined,{reason,restart:{kind:phase,side:team,spot},lastTouch,review});
    this.begin(phase,team,spot);
  }
  private begin(phase:Phase,team:Side,spot:Vec,seconds=.62) {
    if(this.advantage){const foul=this.advantage;this.advantage=undefined;this.caution(this.players[foul.offender],foul.reason);}
    if(!(phase==='Kickoff'&&this.phase==='Goal'))this.stoppage++;
    this.phase=phase; this.restart={phase,team,spot}; this.dead=seconds;
    this.restartContact=undefined;this.penaltyFlight=undefined;this.keeperHolding=-1;this.wallJump=undefined;
    for(const p of [this.players[0],this.players[11]])if(p.dive){p.dive=undefined;p.anim=0;p.action='run';}
    this.setPiece=isSetPiece(phase)?{view:{kind:phase,side:team,spot,taker:-1,ready:false},age:0,aim:{x:0,y:0},charged:false}:undefined;
    this.pass=undefined; this.lastPass=undefined; this.shot=undefined;
    Object.assign(this.ball,{owner:-1,last:-1,z:0,vx:0,vy:0,vz:0,spin:0,lock:0});
    if (phase !== 'Goal') Object.assign(this.ball,spot);
    this.cancelInput(0);this.cancelInput(1);this.skillTouch=undefined;
    this.runs=[undefined,undefined];
    this.pressers=[-1,-1];
    this.restartGrace=0;
    if(!this.shootout)this.applySubstitutes();
    if (phase === 'Kickoff') {
      for (const p of this.players) {
        Object.assign(p,p.home,{vx:0,vy:0,action:'run',anim:0});
        if(p.role==='GK')continue;
        const goal=p.team?FIELD.w:0,depth=Math.abs(p.home.x-goal);
        const range=p.team===team?MID.x-36:MID.x-105;
        p.x=goal+(p.team?-1:1)*(range*depth/(FIELD.w*.79));
      }
      const taker=this.players.find(p=>p.team===team&&p.role==='ST'&&!p.out)??this.closest(team,spot);
      if(taker)Object.assign(taker,{x:spot.x+(team?10:-10),y:spot.y,dx:team?-1:1,dy:0});
    }
  }
  private resume() {
    const {phase,team,spot} = this.restart;
    if(phase==='Kickoff')this.restartGrace=this.tick+(this.config.practice?0:42);
    const striker=phase==='Kickoff'?this.players.find(p=>p.team===team&&p.role==='ST'&&!p.out):undefined;
    const taker = phase === 'Goal kick' ? this.players[team*11] : striker??this.closest(team,spot);
    this.phase = 'In play';
    if (!taker) return;
    const d = team ? -1 : 1;
    Object.assign(taker,{x:clamp(spot.x-d*10,5,FIELD.w-5),y:clamp(spot.y,5,FIELD.h-5),vx:0,vy:0,dx:d,dy:0});
    this.acquire(taker);
  }
  private beginShootoutKick(){
    const side=this.shootout!.turn;
    this.award('Penalty',side,{x:side?FIELD.penalty:FIELD.w-FIELD.penalty,y:MID.y},'Shootouts alternate takers and keep a separate score.');
  }
  private finishShootoutKick(result:PenaltyResult){
    const before=this.shootout!;
    const taker=before.taker===undefined?undefined:this.players[before.taker];
    this.event(result==='goal'?'Penalty scored':result==='saved'?'Penalty saved':'Penalty missed',before.turn,taker);
    this.shootout=recordPenalty(before,result);
    if(this.shootout.winner!==undefined){
      this.event('Shootout victory',this.shootout.winner);
      this.phase='Full-time';this.penaltyFlight=undefined;this.restartContact=undefined;
    }else this.beginShootoutKick();
  }
  private prepareSetPiece(piece:NonNullable<Match['setPiece']>){
    const {kind,side,spot}=piece.view,sign=side?-1:1;
    const eligible=this.players.filter(p=>!p.out&&p.team===side)
      .sort((a,b)=>Number(a.role==='GK')-Number(b.role==='GK')||b.card.attributes.SHO-a.card.attributes.SHO);
    const role=kind==='Penalty'?'penalty':kind==='Corner'?((spot.y<MID.y)!==(side===1)?'leftCorner':'rightCorner'):
      kind==='Free kick'||kind==='Offside'||kind==='Indirect free kick'?(Math.abs((side?0:FIELD.w)-spot.x)<345?'shortFree':'longFree'):undefined;
    const taker=this.shootout?eligible[this.shootout.results[side].length%eligible.length]:
      kind==='Goal kick'?this.players[side*11]:(role&&this.rolePlayer(side,role))||
      (kind==='Penalty'?eligible.find(p=>p.role!=='GK'):this.closest(side,spot));
    if(!taker)return false;
    piece.view={...piece.view,taker:taker.id,ready:true};
    if(this.shootout)this.shootout={...this.shootout,taker:taker.id};
    this.selected[side]=taker.id;
    const goal=side?0:FIELD.w,defense=other(side);
    for(const p of this.players){
      p.vx=0;p.vy=0;
      if(p.out||p.id===taker.id)continue;
      if(kind==='Penalty'){
        if(p.team===defense&&p.role==='GK'){
          Object.assign(p,{x:goal,y:MID.y,dx:-sign,dy:0,action:'run',anim:0});
          this.selected[defense]=p.id;
        }else{
          p.x=side?Math.max(spot.x+30,p.x):Math.min(spot.x-30,p.x);
          if(dist(p,spot)<120)p.x=spot.x-sign*122;
        }
      }else if(p.team===defense){
        const range=kind==='Throw-in'?26:111;
        if(kind==='Goal kick'&&Math.abs(p.x-spot.x)<FIELD.boxDepth&&Math.abs(p.y-MID.y)<FIELD.boxHalfWidth)
          p.x=side?Math.min(p.x,FIELD.w-FIELD.boxDepth-9):Math.max(p.x,FIELD.boxDepth+9);
        if(dist(p,spot)<range){
          const way=unit({x:p.x-spot.x||sign,y:p.y-spot.y});
          p.x=clamp(spot.x+way.x*range,5,FIELD.w-5);
          p.y=clamp(spot.y+way.y*range,5,FIELD.h-5);
        }
      }
    }
    if((kind==='Free kick'||kind==='Offside'||kind==='Indirect free kick')&&Math.abs(goal-spot.x)<370){
      const goalward=unit({x:goal-spot.x,y:MID.y-spot.y});
      const wall=this.players.filter(p=>p.team===defense&&!p.out&&p.role!=='GK').sort((a,b)=>dist(a,spot)-dist(b,spot)).slice(0,3);
      for(const [i,p] of wall.entries()){
        const lateral=(i-1)*21;
        p.x=clamp(spot.x+goalward.x*112-goalward.y*lateral,5,FIELD.w-5);
        p.y=clamp(spot.y+goalward.y*112+goalward.x*lateral,5,FIELD.h-5);
        p.dx=-goalward.x;p.dy=-goalward.y;
      }
    }
    this.positionTaker(taker,piece.view);
    return true;
  }
  private positionTaker(p:Player,restart:RestartView){
    const {kind,spot,side}=restart,d=side?-1:1,throwing=kind==='Throw-in';
    Object.assign(p,{x:throwing?spot.x:spot.x-d*(kind==='Penalty'?16:10),
      y:throwing?(spot.y< MID.y?-7:FIELD.h+7):spot.y,dx:throwing?0:d,dy:throwing?(spot.y<MID.y?1:-1):0,vx:0,vy:0,action:'run',anim:0});
  }
  private playSetPiece(commands:[Input,Input]){
    const piece=this.setPiece!;
    if(!piece.view.ready&&!this.prepareSetPiece(piece)){this.resume();return;}
    const {kind,side,spot}=piece.view,d=side?-1:1,defense=other(side);
    let taker=this.players[piece.view.taker];
    const input=commands[side],defender=commands[defense],human=this.human[side];
    const rising=input.bits&~this.previous[side];
    piece.age+=STEP;
    if(human&&(rising&buttons.switch)&&!piece.charged&&kind!=='Goal kick'&&!this.shootout){
      const mates=this.players.filter(p=>!p.out&&p.team===side&&p.role!=='GK');
      const index=mates.indexOf(taker),next=mates[(index+1)%mates.length];
      if(next){
        Object.assign(taker,{x:next.x,y:next.y,dx:d,dy:0});
        taker=next;piece.view={...piece.view,taker:next.id};this.selected[side]=next.id;
        this.positionTaker(next,piece.view);
      }
    }
    if(kind==='Penalty'){
      if(!piece.release){
        piece.aim.x=clamp(piece.aim.x+input.x*STEP*1.65,-1,1);
        piece.aim.y=clamp(piece.aim.y-input.y*STEP*1.45,-1,1);
      }
      const keeper=this.players[defense*11];
      if(this.human[defense]){
        keeper.y=clamp(keeper.y+defender.x*82*STEP,MID.y-FIELD.mouth/2+12,MID.y+FIELD.mouth/2-12);
        if(defender.x){keeper.dy=Math.sign(defender.x);keeper.vy=defender.x*48;}
        else keeper.vy=0;
      }
      keeper.x=side?0:FIELD.w;
    }else{
      if(input.x||input.y)piece.aim={x:input.x,y:input.y};
      if(this.human[defense]){
        const prior=this.selected[defense];
        if((defender.bits&~this.previous[defense])&buttons.switch){
          const available=this.players.filter(p=>p.team===defense&&!p.out).sort((a,b)=>dist(a,spot)-dist(b,spot));
          const index=available.findIndex(p=>p.id===prior);
          if(available.length)this.selected[defense]=available[(index+1)%available.length].id;
        }
        const player=this.players[this.selected[defense]];
        const moved={x:clamp(player.x+defender.x*58*STEP,5,FIELD.w-5),y:clamp(player.y+defender.y*58*STEP,5,FIELD.h-5)};
        const outsideGoalArea=kind!=='Goal kick'||Math.abs(moved.x-(side?FIELD.w:0))>=FIELD.boxDepth||Math.abs(moved.y-MID.y)>=FIELD.boxHalfWidth;
        if(outsideGoalArea&&dist(moved,spot)>=(kind==='Throw-in'?24:110))Object.assign(player,moved);
        if((kind==='Free kick'||kind==='Indirect free kick'||kind==='Offside')&&((defender.bits&~this.previous[defense])&(buttons.sprint|buttons.slide|buttons.stand))){
          this.wallJump={player:player.id,until:this.tick+25};this.act(player,'header',.40);
        }
      }
    }
    const action=input.bits&(kind==='Penalty'?buttons.shot:buttons.shot|buttons.pass|buttons.cross|buttons.through);
    if(human&&action&&!piece.release){
      const kick=action&buttons.shot?buttons.shot:action&buttons.cross?buttons.cross:action&buttons.through?buttons.through:buttons.pass;
      if(!piece.charged){this.chargeAction[side]=kick;this.chargeOwner[side]=taker.id;piece.charged=true;}
      this.power[side]=Math.min(1,this.power[side]+STEP*1.72);
      return;
    }
    if(!piece.charged&&piece.age<(human?4.6:.85))return;
    const power=piece.release?.power??(piece.charged?Math.max(.16,this.power[side]):.48);
    if(kind==='Penalty'){
      piece.release??={at:this.tick+12,power};
      if(this.tick<piece.release.at){
        taker.x=spot.x-d*(4+(piece.release.at-this.tick));
        taker.vx=d*60;return;
      }
      taker.vx=0;
    }
    const type=this.chargeAction[side];
    const aim=piece.aim;
    this.phase='In play';
    this.ball.owner=taker.id;this.ball.last=taker.id;
    if(kind==='Penalty'){
      const goalie=this.players[defense*11];
      const lateral=human&&piece.charged?aim.x:(this.random()-.5)*1.67;
      const height=human&&piece.charged?aim.y:(this.random()-.5)*1.12;
      const error=(this.random()-.5)*(9+(99-taker.card.attributes.SHO)*.24+Math.max(0,power-.84)*99);
      const targetY=MID.y+lateral*87+error;
      const speed=292+power*168+taker.card.attributes.SHO*.30;
      const flight=(FIELD.penalty+BALL_RADIUS)/speed;
      const z=clamp(10+height*29,-3,51);
      const vz=(z+215*flight*flight)/flight;
      const on=Math.abs(targetY-MID.y)<FIELD.mouth/2&&z<FIELD.bar;
      this.kick(taker,unit({x:(FIELD.penalty+BALL_RADIUS)*d,y:targetY-spot.y}),speed,vz,0,.13);
      this.act(taker,'shot',.48);this.event('Penalty taken',side,taker);
      this.shot={team:side,on,at:this.tick};this.stats[side].shots++;this.stats[side].target+=Number(on);
      this.penaltyFlight={side,since:this.tick,keeper:goalie.id,attempted:false};
    }else if(kind==='Throw-in'){
      const inward=spot.y<MID.y?1:-1;
      const dir=unit({x:aim.x||d*.3,y:inward*Math.max(.32,Math.abs(aim.y))});
      this.kick(taker,dir,145+power*125,63+power*43,0,.26);
      this.act(taker,'throw',.44);
    }else{
      const forward=kind==='Corner'?{x:d*.2,y:spot.y<MID.y?1:-1}:{x:d,y:0};
      const kick=type===buttons.shot?'shot':type===buttons.cross?'cross':type===buttons.through?'through':
        type===buttons.pass?'pass':kind==='Corner'?'cross':'pass';
      this.strike(taker,kick,power,{...emptyInput,...(aim.x||aim.y?aim:forward)});
    }
    this.restartContact={kind,player:taker.id,side};
    this.cancelInput(side);this.setPiece=undefined;
  }
  private penaltyDefense(commands:[Input,Input]){
    const flight=this.penaltyFlight;
    if(!flight)return;
    const keeper=this.players[flight.keeper],side=keeper.team,c=commands[side];
    const elapsed=this.tick-flight.since;
    if(elapsed>66||this.ball.owner>=0){this.penaltyFlight=undefined;return;}
    const goal=side?FIELD.w:0;
    if(flight.attempted&&this.tick-(keeper.dive?.at??this.tick)>=diveDuration)keeper.vy=0;
    this.keepDiving(keeper);
    if(this.human[side]){
      const dive=Boolean(c.bits&(buttons.sprint|buttons.slide|buttons.stand))&&!flight.attempted;
      if(dive){
        flight.attempted=true;
        this.dive(keeper,c.x,-c.y);
      }else if(!flight.attempted)keeper.vy=c.x*83;
      keeper.x=goal;keeper.vx=0;
      keeper.y=clamp(keeper.y+keeper.vy*STEP,MID.y-FIELD.mouth/2-10,MID.y+FIELD.mouth/2+10);
    }else{
      const reaction=17-this.config.difficulty*2;
      if(elapsed<reaction){keeper.x=goal;keeper.vx=0;keeper.vy=0;return;}
      const b=this.ball,glovesX=goal+(side?-8:8),t=clamp((glovesX-b.x)/(b.vx||1),0,.4),target=b.y+b.vy*t;
      if(!flight.attempted){
        flight.attempted=true;
        this.dive(keeper,clamp((target-keeper.y)/30,-1,1),this.saveHeight(t));
      }
      keeper.x=goal;keeper.vx=0;
      keeper.y=clamp(keeper.y+keeper.vy*STEP,MID.y-FIELD.mouth/2-10,MID.y+FIELD.mouth/2+10);
    }
  }
  private saveHeight(arrival:number){
    const b=this.ball;
    return clamp((b.z+b.vz*arrival-215*arrival*arrival-14)/13,-1,1);
  }
  private dive(p:Player,lateral:number,height:number){
    const direction=lateral<-.12?-1:lateral>.12?1:0;
    p.dive={at:this.tick,direction,height};
    p.vx=0;p.vy=direction*Math.abs(lateral)*(116+p.card.attributes.DEF*.48);
    this.act(p,'dive',diveDuration*STEP);
  }
  private keepDiving(p:Player){
    if(!p.dive)return false;
    const age=this.tick-p.dive.at;
    if(age>=diveDuration){p.dive=undefined;return false;}
    if(age>=14)p.vy*=.83;
    return true;
  }
  private acquire(p:Player,hands=false) {
    const restart=this.restartContact;
    if(restart){
      this.restartContact=undefined;
      if(restart.player===p.id){
        this.award('Indirect free kick',other(p.team),{x:p.x,y:p.y},'The taker touched the ball again before another player.',p);
        return;
      }
    }
    const stored=this.pass;
    if(stored&&p.id!==stored.from&&p.team===stored.team){
      const review=stored.offside.get(p.id);
      if(review){
        this.award('Offside',other(p.team),{x:p.x,y:p.y},'The attacker played the ball after being ahead of it and the second-last opponent at the teammate’s touch.',p,undefined,review);
        return;
      }
      if(!stored.scoringTouch){
        this.stats[p.team].complete++;
        if(this.config.practice)this.event('Training pass',p.team,p);
        this.lastPass={from:stored.from,to:p.id,tick:this.tick};
      }
    }
    if (this.shot && p.team !== this.shot.team && hands && this.shot.on) {
      this.stats[p.team].saves++;this.event(this.penaltyFlight?'Penalty saved':'Save',p.team,p);this.act(p,'catch',.42);
      this.penaltyFlight=undefined;
    }
    this.pass=undefined;this.shot=undefined;
    if (this.lastPass && this.players[this.lastPass.from].team !== p.team) this.lastPass=undefined;
    if(this.ball.owner!==p.id){
      this.cancelInput(0);
      this.cancelInput(1);
    }
    Object.assign(this.ball,{owner:p.id,last:p.id,z:0,vx:0,vy:0,vz:0});
    this.held=0;this.keeperHolding=hands?p.id:-1;
    p.stride=0;
    if (this.human[p.team]) this.selected[p.team]=p.id;
  }

  cancelInput(side:Side) {
    this.power[side]=0;
    this.chargeAction[side]=0;
    this.chargeOwner[side]=-1;
    this.shotMode[side]=undefined;
  }

  step(commands: [Input,Input] = this.input) {
    if (this.phase === 'Full-time') return;
    this.tick++;
    this.input=commands.map((command,side)=>{
      if(!command.cancel)return command;
      this.cancelInput(side as Side);
      if(this.setPiece?.view.side===side)this.setPiece.charged=false;
      return {...emptyInput,seq:command.seq};
    }) as [Input,Input];
    commands=this.input;
    if (this.phase !== 'In play') {
      this.dead -= STEP;
      if(this.setPiece){
        if(this.dead<=0)this.playSetPiece(commands);
        this.previous=commands.map(c=>c.bits);
        return;
      }
      if (this.dead <= 0) {
        if (this.phase === 'Goal' || this.phase === 'Half-time') this.begin('Kickoff',this.restart.team,MID,.7);
        else this.resume();
      }
      this.previous = commands.map(c => c.bits);
      return;
    }
    const keepers=([0,11] as const).map(id=>{
      const {x,y,dive}=this.players[id];return {x,y,dive};
    });
    if(this.shootout){
      if(!this.penaltyFlight||this.tick-this.penaltyFlight.since>60){this.finishShootoutKick('missed');return;}
      this.penaltyDefense(commands);
      for(const p of this.players)if((p.anim-=STEP)<=0)p.action='run';
      this.advanceBall(keepers);
      this.previous=commands.map(c=>c.bits);
      return;
    }
    if (!this.config.practice) this.elapsed+=STEP;
    const boundary=this.config.seconds*(this.half<=2?this.half/2:1+(this.half-2)/6);
    if (!this.config.practice&&!this.penaltyFlight&&this.elapsed + .0001 >= boundary) {
      this.elapsed=boundary;
      if(this.half===1||this.half===3){
        this.event(this.half===1?'Half-time':'Extra-time interval',0);
        this.half++;this.begin('Half-time',1,MID,1.7);
        for(const p of this.players)p.stamina=Math.min(100,p.stamina+18);
      }else if(this.half===2&&this.config.knockout&&this.score[0]===this.score[1]){
        this.half=3;this.event('Extra time',0);
        this.begin('Half-time',0,MID,1.7);
      }else if(this.half===4&&this.score[0]===this.score[1]){
        this.shootout={turn:0,results:[[],[]]};this.beginShootoutKick();
      }else {
        if(this.advantage){this.caution(this.players[this.advantage.offender],this.advantage.reason);this.advantage=undefined;}
        this.phase='Full-time';this.event('Full-time',0);
      }
      return;
    }
    this.penaltyDefense(commands);
    const owner=this.players[this.ball.owner];
    const advantage=this.advantage;
    if(advantage&&this.tick<advantage.expires&&owner&&owner.team!==advantage.victim){
      this.award(advantage.kind,advantage.victim,advantage.spot,advantage.reason);
      return;
    }
    if(this.practiceFeed&&this.tick>=this.practiceFeed.at){
      const receiver=this.players[this.practiceFeed.player];
      Object.assign(this.ball,{x:receiver.x+11,y:receiver.y,z:28,vz:42,vx:-14,vy:0,lock:.4,owner:-1});
      this.practiceFeed=undefined;
    }
    if(owner){
      this.stats[owner.team].poss+=STEP;this.held+=STEP;
      if(this.keeperHolding===owner.id&&this.held>=8){
        this.award('Corner',other(owner.team),{x:owner.team?FIELD.w-4:4,y:owner.y<MID.y?4:FIELD.h-4},
          'The goalkeeper controlled the ball with their hands for more than eight seconds.',owner,owner.team);
        return;
      }
    }
    for (const team of [0,1] as const) {
      if (!this.human[team]) continue;
      const c=commands[team], rising=c.bits & ~this.previous[team];
      if(this.penaltyFlight&&this.players[this.penaltyFlight.keeper].team===team)continue;
      if (rising & buttons.tactics) this.plans[team]=tactics[(tactics.indexOf(this.plans[team])+1)%tactics.length];
      if (rising & buttons.switch) {
        const controlled=this.selected[team];
        const ownBall=this.ball.owner>=0&&this.players[this.ball.owner]?.team===team;
        const goalSide=team?FIELD.w-this.ball.x:this.ball.x;
        const aim=Math.hypot(c.x,c.y)>.55?unit(c):undefined;
        const selected=this.players[controlled];
        const next=aim?this.players.filter(p=>p.team===team&&!p.out&&p.id!==controlled&&(p.role!=='GK'||goalSide<FIELD.boxDepth))
          .map(p=>{const d=delta(selected,p),v=unit(d);return {p,dot:aim.x*v.x+aim.y*v.y,range:Math.hypot(d.x,d.y)};})
          .filter(p=>p.dot>.3).sort((a,b)=>a.range+(1-a.dot)*190-b.range-(1-b.dot)*190)[0]?.p:
          ownBall&&this.ball.owner!==controlled?this.players[this.ball.owner]:undefined;
        const target=next??this.closest(team,this.ball,goalSide<FIELD.boxDepth,controlled);
        if (target) {
          this.cancelInput(team);
          this.selected[team]=target.id;
        }
      }
      if (this.players[this.selected[team]]?.out) this.selected[team]=this.closest(team,this.ball)?.id??team*11;
      const p=this.players[this.selected[team]];
      const before=p.anim;
      this.humanControl(p,c,rising);
      if(p.anim>before||((c.x||c.y)&&
        (Math.abs(clamp(p.x+p.vx*STEP,5,FIELD.w-5)-p.x)+Math.abs(clamp(p.y+p.vy*STEP,5,FIELD.h-5)-p.y)>.25)))this.activeTicks[team]++;
    }
    const carrier=this.players[this.ball.owner];
    this.pressers=[this.assignPress(0,carrier),this.assignPress(1,carrier)];
    for (const p of this.players) {
      if (p.out) continue;
      p.cooldown=Math.max(0,p.cooldown-STEP);
      p.contact=Math.max(0,p.contact-STEP);
      if ((p.anim-=STEP) <= 0) p.action='run';
      if(this.penaltyFlight?.keeper===p.id)continue;
      if (!this.human[p.team] || this.selected[p.team] !== p.id) this.bot(p,this.pressers[p.team]);
      p.x=clamp(p.x+p.vx*STEP,5,FIELD.w-5);p.y=clamp(p.y+p.vy*STEP,5,FIELD.h-5);
    }
    if (this.phase !== 'In play') return;
    this.separate();
    this.advanceBall(keepers);
    this.previous=commands.map(c => c.bits);
  }

  private drive(p:Player,v:Vec,sprint=false,close=false,face?:Vec) {
    const aim=unit(v);
    const {PAC,PHY,DRI} = p.card.attributes;
    const burst=sprint && p.stamina>4;
    const carrying=this.ball.owner===p.id;
    const profile=gameplayProfiles[this.config.gameplay];
    const heading=face??aim;
    if(heading.x||heading.y){
      const quickTurn=close&&carrying&&p.card.ability==='Turn and glide'?2.9:0;
      const wanted=unit(heading),step=((close?profile.closeTurn:burst?profile.sprintTurn:profile.turn)+(DRI-65)*.037+quickTurn)*STEP;
      const cosine=Math.cos(step),dot=p.dx*wanted.x+p.dy*wanted.y;
      if(dot>=cosine){p.dx=wanted.x;p.dy=wanted.y;}
      else {
        const sine=Math.sin(step)*(p.dx*wanted.y-p.dy*wanted.x<0?-1:1);
        const x=p.dx*cosine-p.dy*sine;
        p.dy=p.dy*cosine+p.dx*sine;p.dx=x;
      }
    }
    const speed=((burst?profile.sprint:profile.run)+(PAC-65)*(burst?.34:.26))*(close?(burst?.73:.64):1)*
      (carrying?.89+DRI*.0013:1)*(.79+p.stamina*.0021)*(offBalance(p)?.76:1);
    const effort=clamp(Math.hypot(v.x,v.y),0,1);
    const launch=burst&&Math.hypot(p.vx,p.vy)<64&&p.card.ability==='Burst down the wing'?37:0;
    const acceleration=profile.accel+(PAC-65)*.77+(carrying?(DRI-65)*.19:0)+launch;
    const brake=effort<.1||p.vx*aim.x+p.vy*aim.y<0;
    const maxChange=(brake?profile.brake:acceleration)*(face?1.17:1)*STEP;
    const x=aim.x*speed*effort-p.vx,y=aim.y*speed*effort-p.vy;
    const ratio=Math.min(1,maxChange/(Math.hypot(x,y)||1));
    p.vx+=x*ratio;p.vy+=y*ratio;
    const recovery=profile.recovery+(p.card.ability==='Relentless'?1.05:0);
    p.stamina=clamp(p.stamina+(burst&&effort>.12?-(profile.drain+(65-PHY)*.047):recovery)*STEP*(close?1.2:1),0,100);
  }
  private humanControl(p:Player,c:Input,rising:number) {
    const side=p.team, carrying=this.ball.owner===p.id;
    if(p.role==='GK'&&this.keepDiving(p))return;
    if(p.role==='GK'&&!carrying&&(rising&buttons.stand)){
      this.dive(p,c.y||c.x*.6,0);return;
    }
    const rival=this.players[this.ball.owner]?.team!==side&&this.ball.owner>=0;
    const jockey=rival&&Boolean(c.bits&(buttons.close|buttons.shield));
    if(jockey&&p.anim<.06)this.act(p,'jockey',.08);
    this.drive(p,c,Boolean(c.bits&buttons.sprint),Boolean(c.bits&(buttons.close|buttons.shield)),jockey?delta(p,this.ball):undefined);
    if(carrying&&rising&(c.modern?buttons.run:buttons.press)){
      const sign=side?-1:1;
      const mate=this.players.filter(a=>a.team===side&&a!==p&&!a.out&&a.role!=='GK'&&(a.x-p.x)*sign>-50)
        .sort((a,b)=>dist(a,p)-dist(b,p))[0];
      if(mate)this.runs[side]={id:mate.id,start:mate.x,expires:this.tick+125,curve:mate.y<MID.y?-1:1};
    }
    if (!carrying) {
      this.cancelInput(side);
      if (rising & (buttons.pass|buttons.shot|buttons.slide|buttons.stand|(c.modern?0:buttons.skill))) {
        const sliding=Boolean(rising&(c.modern?buttons.slide:buttons.shot|buttons.skill|buttons.slide));
        const ball=this.ball;
        if(ball.owner<0&&ball.z>6&&ball.z<33&&dist(p,ball)<24&&rising&buttons.shot&&p.cooldown<=0){
          const sign=p.team?-1:1;
          const bicycle=Boolean(c.bits&buttons.shield)&&p.dx*sign<-.35&&ball.z>12;
          const contact:Action=bicycle?'bicycle':ball.z>=20?'header':'volley';
          this.acquire(p);
          const aim=(bicycle&&!c.x&&!c.y)?{...c,x:sign}:c;
          this.strike(p,'shot',bicycle?.69:.55,aim,.7,contact);
          this.act(p,contact,bicycle?.85:.43);p.cooldown=bicycle?.48:.30;return;
        }
        if(rising&buttons.shot&&this.ball.owner<0&&this.ball.z<=6&&dist(p,this.ball)<20&&p.cooldown<=0&&c.modern){
          this.acquire(p);
          this.strike(p,'low',.48,c);
        }else if(!c.modern||rival&&(rising&(buttons.pass|buttons.slide|buttons.stand)))this.tackle(p,sliding,true,jockey);
      }
      return;
    }
    if (rising & buttons.skill && p.cooldown<=0) {
      const kind=c.skill??(c.bits&buttons.sprint?'rainbow':c.bits&buttons.shield?'heel':c.bits&buttons.close?'roll':'stepover');
      if(kind==='rainbow'||kind==='heel'||kind==='sombrero'){
        const cost=kind==='rainbow'?13:kind==='sombrero'?15:9,stars=kind==='rainbow'?4:kind==='sombrero'?5:3;
        if(p.card.stars>=stars&&p.stamina>=cost){
          p.stamina-=cost;p.cooldown=this.config.gameplay==='Arcade'?.74:1.08;
          this.skillTouch={player:p.id,at:this.tick+(kind==='rainbow'?12:8),kind,
            dir:kind==='sombrero'?{x:p.dx*.65-p.dy*.76,y:p.dy*.65+p.dx*.76}:{x:p.dx,y:p.dy}};
          this.act(p,kind,kind==='rainbow'?.68:.48);
        }else if(this.config.practice)this.event(p.card.stars<stars?'Needs '+stars+' skill stars':'Recover stamina',p.team,p);
        return;
      }
      const [stars,cost,forward,lateral,pose]=footwork[kind];
      if(p.card.stars<stars||p.stamina<cost){
        if(this.config.practice)this.event(p.card.stars<stars?'Needs '+stars+' skill stars':'Recover stamina',p.team,p);
        return;
      }
      this.act(p,pose,.34);p.stamina-=cost;p.cooldown=p.card.ability==='Quick Feet'?.47:.66;
      const direction=p.dx*c.y-p.dy*c.x<0?-1:1;
      p.vx=p.dx*forward-p.dy*lateral*direction;p.vy=p.dy*forward+p.dx*lateral*direction;
      if(kind==='fakeShot')this.cancelInput(side);
      if(this.config.practice)this.event(skillNames[kind],p.team,p);
    }
    const action=[buttons.shot,buttons.cross,buttons.through,buttons.pass].find(bit=>Boolean(rising&bit));
    if (action) {
      this.chargeAction[side]=action;
      this.chargeOwner[side]=p.id;
      this.chargeFlags[side]=c.bits;
      this.power[side]=.12;
      if(action===buttons.shot&&c.modern){
        const quick=this.tick-this.priorShot[side]<=16;
        this.shotMode[side]=c.shotMode??(quick?'low':'shot');
        this.priorShot[side]=this.tick;
      }
    }
    const charging=this.chargeAction[side];
    if (!charging) return;
    if(this.chargeOwner[side]!==p.id){this.cancelInput(side);return;}
    if(c.bits&charging){
      if(!c.modern)this.chargeFlags[side]=c.bits;
      this.power[side]=Math.min(1,this.power[side]+STEP*1.6);
    }
    else {
      const touch=c.touchKick;
      if(charging===buttons.shot&&touch==='fakeShot'){this.cancelInput(side);return;}
      let kind=this.kickKind(side)!;
      if(charging===buttons.shot&&(touch==='chip'||touch==='finesse'||touch==='power'))kind=touch;
      if(charging===buttons.pass&&(touch==='cross'||touch==='driven'))kind=touch;
      if(charging===buttons.through&&touch==='lob')kind=touch;
      if(charging===buttons.pass&&(touch==='passAndGo'||this.chargeFlags[side]&buttons.shield))this.runs[side]={id:p.id,start:p.x,expires:this.tick+105,curve:p.y<MID.y?-1:1};
      this.strike(p,kind,this.power[side],c);this.cancelInput(side);
    }
  }
  private kickKind(side:Side){
    const action=this.chargeAction[side],flags=this.chargeFlags[side];
    if(!action)return null;
    if(action===buttons.cross&&flags&buttons.shield)return 'lowCross';
    return this.shotMode[side]??chargeKind(action,flags,this.power[side]);
  }
  private assignPress(side:Side,owner?:Player){
    if(owner?.team===side||this.tick<this.restartGrace)return -1;
    const human=this.human[side],selected=human?this.selected[side]:-1;
    const called=human&&Boolean(this.input[side].bits&buttons.press);
    const nearest=this.closest(side,this.ball,false,called?selected:-1);
    if(!nearest||nearest.id===selected)return -1;
    const current=this.players[this.pressers[side]];
    if(current&&!current.out&&current.id!==selected&&
      dist(current,this.ball)<dist(nearest,this.ball)+24)return current.id;
    return nearest.id;
  }
  private bot(p:Player,nearest?:number) {
    const direction=p.team ? -1:1, b=this.ball, owner=this.players[b.owner];
    const mine=owner?.team===p.team;
    const ai=!this.human[p.team], difficulty=ai ? this.config.difficulty : 3;
    const profile=gameplayProfiles[this.config.gameplay];
    const plan=this.plans[p.team];
    const tune=this.management[p.team]?.tune;
    const pressing=tune?.press??0;
    const press=Boolean(this.input[p.team].bits&buttons.press);
    const enemyGoal={x:p.team?0:FIELD.w,y:MID.y};
    const gap=dist(p,b);
    if (p.role==='GK') {
      if(this.keepDiving(p))return;
      const goal=p.team?FIELD.w:0, depth=Math.abs(b.x-goal);
      const rushing=(!ai&&!mine&&Boolean(this.input[p.team].bits&(this.input[p.team].modern?buttons.rush:buttons.press)))||(depth<115&&gap<80&&!mine&&b.z<18);
      const depthTarget=rushing?clamp(depth,18,108):clamp(depth*.15,18,60);
      const nearPost=MID.y+(b.y-MID.y)*clamp(.80-depth/520,.10,.73);
      const shotToward=b.owner===-1&&Math.abs(b.vx)>125&&b.vx*direction<0;
      const arrival=shotToward?clamp((goal+direction*depthTarget-b.x)/b.vx,0,.46):0;
      const intercept=b.y+b.vy*arrival;
      const handArrival=(p.x+direction*10-b.x)/(b.vx||1);
      if(shotToward&&handArrival>.065&&handArrival<.22&&this.shot&&this.shot.team!==p.team&&
          this.tick-this.shot.at>=Math.max(5,14-this.config.difficulty*2)){
        const offset=b.y+b.vy*handArrival-p.y;
        if(Math.abs(offset)<46){
          this.dive(p,Math.abs(offset)<=8?0:clamp(offset/25,-1,1),this.saveHeight(handArrival));return;
        }
      }
      const target={x:goal+direction*depthTarget,y:clamp(shotToward?intercept:rushing?b.y:nearPost,MID.y-84,MID.y+84)};
      if (owner?.id===p.id) {
        if (this.held>.78) this.strike(p,'cross',.57,{...emptyInput,x:direction});
        else this.drive(p,{x:0,y:0});
      } else this.drive(p,dist(target,p)>5 ? delta(p,target) : {x:0,y:0},rushing);
      return;
    }
    if (owner?.id===p.id) {
      if (!ai) {
        this.drive(p,{x:0,y:0});
        return;
      }
      const distance=dist(p,enemyGoal), marker=this.closest(other(p.team),p);
      const think=profile.aiThink+Math.max(0,5-difficulty)*5;
      const nearMarker=marker&&dist(marker,p)<38;
      const lane=Math.abs(p.y-MID.y)<(difficulty>=3?133:101);
      if(this.held>(difficulty===0?.64:.34)&&distance<145+difficulty*21&&this.tick%think===p.id%think&&(lane||distance<97)){
        this.strike(p,difficulty>=4&&!nearMarker?'finesse':'shot',.57+(nearMarker?.06:.12),{...emptyInput,x:direction,y:(this.random()-.5)*(difficulty===0?1.28:.84)});
        return;
      }
      if(this.held>.72&&this.tick%(think+7)===p.id%(think+7)&&(this.held>3.4-(tune?.tempo??0)*.8||nearMarker)){
        const option=this.botOutlet(p,direction,Boolean(nearMarker));
        if(option){
          const leading=difficulty>=3&&option.lane>40&&(option.mate.vx*direction)>18&&(option.mate.x-p.x)*direction>56;
          const kind=leading?'through':option.distance>158?'driven':'pass';
          this.strike(p,kind,clamp((option.distance-88)/172,.24,.77),{...emptyInput,...unit(delta(p,option.mate))},0,undefined,option.mate);
          return;
        }
      }
      this.drive(p,delta(p,{x:enemyGoal.x,y:mix(MID.y,p.home.y,.23)}),distance>110&&p.stamina>30);
      return;
    }
    const run=this.runs[p.team];
    if(mine&&run?.id===p.id&&run.expires>this.tick&&Math.abs(p.x-run.start)<225){
      const line=this.attackLine(p.team);
      const progress=clamp(1-(run.expires-this.tick)/125,0,1);
      this.drive(p,delta(p,{x:clamp(direction*Math.min((p.x+direction*92)*direction,line-8),18,FIELD.w-18),
        y:clamp(p.home.y+run.curve*56*Math.sin(progress*Math.PI),24,FIELD.h-24)}),true);
      return;
    }
    if (!mine && p.id===nearest && (gap < (ai ? profile.pressReach+difficulty*13 : 110)+pressing*24 || press)) {
      if(!owner){
        this.drive(p,delta(p,b),press&&gap>45&&p.stamina>18);
        return;
      }
      const interval=94-difficulty*10;
      const slow=Math.hypot(owner.vx,owner.vy)<17;
      const exposed=dist(b,owner)>17.5&&this.held>.48;
      const window=(this.tick+p.id*13)%interval;
      const committing=(press||ai||pressing===1)&&(exposed||this.held>(slow?1.05:2.4)-difficulty*.14)&&window<19+pressing*5;
      const distance=committing?14:ai?32-difficulty*1.8:46;
      const approach=unit({x:p.x-owner.x-direction*9,y:p.y-owner.y});
      const target={x:owner.x+approach.x*distance+(committing?b.vx*.021:0),y:owner.y+approach.y*distance+(committing?b.vy*.021:0)};
      const error=dist(p,target);
      this.drive(p,error>4?delta(p,target):{x:0,y:0},(press||difficulty>=3||pressing===1)&&gap>64&&p.stamina>20,false,delta(p,b));
      if(committing&&gap<21&&p.cooldown<=0)this.tackle(p,false,false);
      return;
    }
    const shift=(b.x-MID.x)*(mine?.55:.36);
    const baseX=plan==='Low Block'?-52:plan==='High Press'?54:plan==='Counterattack'?(mine?30:-35):0;
    const planX=baseX+(tune?.depth??0)*48+(tune?.mentality??0)*21;
    const spread=(plan==='Wing Play'?1.21:1)*(1+(tune?.width??0)*.16);
    const depth=MID.x+(p.home.x-MID.x)*.59+shift+direction*(mine?-108+planX:-275+planX/2+p.chem*3);
    const x=mine?direction*Math.min(depth*direction,this.attackLine(p.team)-7):depth;
    const far=mine?58:76,focus=owner??b;
    const target={x:clamp(x,25,FIELD.w-25),y:clamp(MID.y+(p.home.y-MID.y)*spread+(b.y-MID.y)*.10,18,FIELD.h-18)};
    const lane=p.home.y<focus.y?-1:1;
    if(dist(target,focus)<far){
      target.y=clamp(focus.y+far*lane,18,FIELD.h-18);
      if(dist(target,focus)<far)target.x=clamp(focus.x-direction*far,25,FIELD.w-25);
    }
    const error=dist(p,target),effort=error>6?Math.max(44,error):Infinity;
    const aim={x:(target.x-p.x)/effort,y:(target.y-p.y)/effort};
    const room=dist(p,focus);
    // A moving carrier can enter a lane before its defender reaches the shape target.
    if(owner&&room<far){
      const away=unit({x:(p.x-focus.x)*.48,y:(p.y-focus.y)*.66+lane*far*.64});
      const weight=clamp((far-room)/28,0,.92);
      aim.x=mix(aim.x,away.x,weight);aim.y=mix(aim.y,away.y,weight);
    }
    this.drive(p,aim);
  }
  private botOutlet(p:Player,direction:number,underPressure:boolean){
    const line=this.attackLine(p.team)+5;
    const defenders=this.players.filter(opponent=>opponent.team!==p.team&&!opponent.out);
    let best:{mate:Player;distance:number;lane:number}|undefined;
    let rating=underPressure?2:31;
    for(const mate of this.players){
      if(mate.team!==p.team||mate===p||mate.role==='GK'||mate.out||mate.x*direction>line)continue;
      const path=delta(p,mate),distance=Math.hypot(path.x,path.y);
      if(distance<38||distance>246)continue;
      let lane=65;
      for(const defender of defenders){
        const ahead=(defender.x-p.x)*path.x+(defender.y-p.y)*path.y;
        const t=clamp(ahead/(distance*distance),.07,1);
        lane=Math.min(lane,Math.hypot(defender.x-p.x-path.x*t,defender.y-p.y-path.y*t));
      }
      if(lane<(underPressure?12:23))continue;
      const value=lane*.95+path.x*direction*.28-distance*.21;
      if(value>rating){rating=value;best={mate,distance,lane};}
    }
    return best;
  }

  private act(p:Player,action:Action,duration:number) {p.action=action;p.anim=duration;}
  private tackle(p:Player,slide:boolean,manual=true,poke=false) {
    if (p.cooldown>0) return;
    this.act(p,slide?'slide':'tackle',slide?.37:.18);p.cooldown=slide?.8:.43;
    const victim=this.players[this.ball.owner];
    const distance=dist(p,this.ball);
    if (slide) p.stamina=Math.max(0,p.stamina-6);
    if (!victim || victim.team===p.team || distance>(slide?39:manual?(poke?28:31):21)) return;
    const facing=unit(delta(p,victim));
    const fromBehind=facing.x*victim.dx+facing.y*victim.dy>.45;
    const shield=this.selected[victim.team]===victim.id&&Boolean(this.input[victim.team].bits&buttons.shield);
    const defense=p.card.attributes.DEF*.007+(p.card.ability==='Interceptor'?.06:0);
    const front=facing.x*p.dx+facing.y*p.dy;
    const chance=.16+defense+(slide?.18:0)+(manual?.12:0)+(poke?.05:0)+front*.13-(shield?.27:0)-(victim.action==='skill'?.38:0);
    if (this.config.classic && this.config.fouls && slide && (fromBehind || this.random()>.72+defense*.22)) {
      this.stats[p.team].fouls++;
      const impact=(p.vx-victim.vx)*facing.x+(p.vy-victim.vy)*facing.y;
      const severe=fromBehind&&distance<21&&impact>104;
      const reason=severe?'Excessive force from behind.':fromBehind?'Reckless slide from behind.':'Reckless challenge for the ball.';
      this.event('Foul',p.team,p,undefined,{reason});
      const inBox=Math.abs(victim.x-(p.team?FIELD.w:0))<FIELD.boxDepth&&Math.abs(victim.y-MID.y)<FIELD.boxHalfWidth;
      const spot=inBox?{x:p.team?FIELD.w-FIELD.penalty:FIELD.penalty,y:MID.y}:{x:victim.x,y:victim.y};
      const kind=inBox?'Penalty':'Free kick';
      const goalward=victim.team?-1:1;
      const clearLane=!this.players.some(rival=>!rival.out&&rival.id!==p.id&&rival.team===p.team&&
        (rival.x-victim.x)*goalward>0&&dist(rival,victim)<54);
      if(!severe&&!inBox&&!this.advantage&&p.yellow===0&&victim.vx*goalward>42&&clearLane){
        this.advantage={victim:victim.team,offender:p.id,spot,kind,reason,expires:this.tick+100};
        this.event('Advantage',victim.team,victim,undefined,{reason:'Play on while the fouled team keeps its attacking opportunity.'});
      }else{
        if(severe){p.out=true;this.event('Red card',p.team,p,undefined,{reason});}
        else this.caution(p,reason);
        this.award(kind,victim.team,spot,reason,victim);
      }
    } else if (this.random()<chance) {
      this.stats[p.team].tackles++;this.acquire(p);
      if(this.config.practice)this.event('Training tackle',p.team,p);
    }
  }

  private caution(p:Player,reason:string){
    p.yellow++;
    if(p.yellow>=2){p.out=true;this.event('Red card',p.team,p,undefined,{reason:'Second caution. '+reason});}
    else this.event('Yellow card',p.team,p,undefined,{reason});
  }
  private strike(p:Player,kind:string,power:number,c:Input,aerial=0,contact?:Action,outlet?:Player) {
    if (this.ball.owner!==p.id) return;
    const sign=p.team?-1:1;
    const goal={x:p.team?0:FIELD.w,y:MID.y};
    const attr=p.card.attributes;
    const aim=unit(c.x || c.y ? c : {x:p.dx,y:p.dy});
    const pressure=this.closest(other(p.team),p);
    const under=pressure ? clamp(1-dist(pressure,p)/58,0,1) : 0;
    if (['shot','chip','finesse','low','power'].includes(kind)) {
      const xg=clamp((1-dist(p,goal)/540)*.61-Math.abs(p.y-MID.y)/900 + attr.SHO*.002-under*.12,.01,.84);
      const tag=kind==='finesse'?-.73:.73;
      const target={x:goal.x+sign*52,y:MID.y+aim.y*(kind==='chip'?47:86)+tag*clamp(Math.abs(aim.y)*24,0,20)};
      const assistance=this.human[p.team]?(this.config.shooting??(this.config.assist?'Assisted':'Manual')):'Assisted';
      const assisted=assistance!=='Manual'&&(aim.x*sign>=0||Math.abs(aim.y)<.4);
      const towards=unit(delta(p,target));
      const v=assisted?(assistance==='Semi'?unit({x:mix(aim.x,towards.x,.55),y:mix(aim.y,towards.y,.55)}):towards):aim;
      const weakSide=Math.abs(aim.y)>.32 && ((aim.y>0)===(p.card.foot==='L'));
      const footError=weakSide?(5-p.card.weakFoot)*.023:0;
      const lineAngle=Math.abs(p.y-MID.y)/(Math.abs(p.x-goal.x)+88);
      const body=1-Math.max(0,v.x*p.dx+v.y*p.dy);
      const unstable=offBalance(p);
      const pressureError=p.card.ability==='Composed finishing'?.22:.32;
      const error=(this.random()-.5)*(.30-attr.SHO*.002+under*pressureError+Math.max(0,power-.83)*.28+footError
        +Math.min(.25,lineAngle*.09)+body*.09+(unstable?.22:0)+(kind==='power'?body*.16+under*.10:0));
      const direction=unit({x:v.x-v.y*error,y:v.y+v.x*error});
      const predicted=p.y+(goal.x-p.x)*direction.y/(direction.x || .0001);
      const on=direction.x*sign>0 && Math.abs(predicted-MID.y)<FIELD.mouth/2;
      this.stats[p.team].shots++;this.stats[p.team].target+=Number(on);this.stats[p.team].xg+=xg;
      this.shot={team:p.team,on,at:this.tick};this.recordKick(p,true);
      const boost=p.card.ability==='Power Finisher'?35:0;
      const velocity=kind==='chip'?211+power*35:175+attr.SHO*.74+power*151+boost*.29+(kind==='power'?22:0);
      this.kick(p,direction,velocity,kind==='chip'?170:aerial?74:kind==='low'?6:kind==='finesse'?24:26+power*40,kind==='finesse'?-aim.y*1.1:0,.19);
      if(!contact)this.act(p,'shot',.45);
      const label=contact==='bicycle'?'Bicycle kick':contact==='header'?'Header':contact==='volley'?'Volley':kind==='finesse'?'Finesse shot':'Shot';
      this.event(label,p.team,p);
      if(this.config.practice&&this.human[p.team]){
        const advice=unstable?'Stabilize before releasing':under>.44?'Defender pressure increased error':!on?'Aim across the goal':power<.28?'Hold Shoot a little longer':power>.91?'Release earlier for more control':weakSide?'Weak-foot strike':'Clean contact';
        this.events.at(-1)!.detail=advice;
      }
      return;
    }
    const long=kind==='cross'||kind==='lowCross'||kind==='lob', through=kind==='through'||kind==='lob'||kind==='dink';
    const range=long?132+power*252:through?135+power*190:88+power*172;
    const line=this.attackLine(p.team)+5;
    let best: Player | undefined, quality=-Infinity;
    if(!outlet)for (const mate of this.players) {
      if (mate.team!==p.team || mate.id===p.id || mate.out || mate.x*sign>line) continue;
      const v=unit(delta(p,mate)), d=dist(p,mate);
      const alignment=v.x*aim.x+v.y*aim.y;
      if(alignment<.55)continue;
      const q=alignment*2.7-Math.abs(range-d)/260-(mate.role==='GK'?.4:0);
      if (q>quality) {quality=q;best=mate;}
    }
    const assistance=this.human[p.team]?(this.config.passing??(this.config.assist?'Assisted':'Manual')):'Assisted';
    const receiver=outlet??(assistance!=='Manual'&&kind!=='dink'&&quality>.1?best:undefined);
    const vision=p.card.ability==='Visionary'?.43:.28;
    const magnet=!receiver?0:this.human[p.team]?(through?.17:long?.25:assistance==='Semi'?.39:.91):.92;
    const passX=p.x+aim.x*range,passY=p.y+aim.y*range;
    const end=receiver?{x:mix(passX,receiver.x+receiver.vx*vision+(through?48*sign:0),magnet),
      y:mix(passY,receiver.y+receiver.vy*vision,magnet)}:{x:passX,y:passY};
    const v=unit(delta(p,end));
    const wrongFoot=(Math.abs(aim.y)>.35&&((aim.y<0)===(p.card.foot==='R')))?(5-p.card.weakFoot)*.016:0;
    const body=1-Math.max(0,v.x*p.dx+v.y*p.dy);
    const error=(this.random()-.5)*(.17-attr.PAS*.00125+under*.11+body*.08+wrongFoot+(offBalance(p)?.18:0));
    this.recordKick(p,false);
    this.shot=undefined;this.stats[p.team].passes++;
    const speed=clamp(90+dist(end,p)*.52+power*73+attr.PAS*.42+(kind==='driven'?55:0),145,430);
    const whipped=kind==='cross'&&p.card.ability==='Whipped delivery';
    const bend=whipped?(p.y>MID.y?-1:1)*sign*(.9+power*.48):0;
    this.kick(p,unit({x:v.x-v.y*error,y:v.y+v.x*error}),speed+(whipped||kind==='lowCross'?16:0),kind==='lowCross'?19:long?(whipped?86:102)+power*115:kind==='dink'?83:through?17:7,bend,.14);
    if (receiver && !through && receiver.role!=='GK' && this.human[p.team]) this.selected[p.team]=receiver.id;
  }
  private recordKick(player:Player,scoringTouch:boolean){
    const direction=player.team?-1:1;
    const kind=this.setPiece?.view.kind;
    const candidates=new Map<number,OffsideReview>();
    if(this.config.classic&&this.config.offside&&kind!=='Throw-in'&&kind!=='Goal kick'&&kind!=='Corner'){
      const opponents=this.players.filter(p=>!p.out&&p.team!==player.team).sort((a,b)=>(b.x-a.x)*direction);
      const second=opponents[1],opponent=second?{x:second.x,y:second.y}:player.team?{x:0,y:MID.y}:{x:FIELD.w,y:MID.y};
      const line=Math.max(MID.x*direction,this.ball.x*direction,opponent.x*direction);
      for(const attacker of this.players){
        if(attacker.team!==player.team||attacker.id===player.id||attacker.out||attacker.x*direction<=line+.001)continue;
        candidates.set(attacker.id,{tick:this.tick,direction,line:line*direction,
          ball:{x:this.ball.x,y:this.ball.y},attacker:{x:attacker.x,y:attacker.y},opponent});
      }
    }
    this.pass={team:player.team,from:player.id,scoringTouch,offside:candidates};
  }
  private attackLine(team:Side){
    const sign=team?-1:1;
    if(!this.config.classic||!this.config.offside)return team?0:FIELD.w;
    const defenders=this.players.filter(x=>x.team!==team&&!x.out).map(x=>x.x*sign).sort((a,b)=>b-a);
    return Math.max(MID.x*sign,this.ball.x*sign,defenders[1]??(team?0:FIELD.w));
  }
  private kick(p:Player,dir:Vec,speed:number,height:number,spin:number,lock:number) {
    this.keeperHolding=-1;
    this.act(p,'kick',.25);p.cooldown=Math.max(p.cooldown,.24);
    const touching=dist(p,this.ball)<27;
    Object.assign(this.ball,{x:touching?this.ball.x:p.x+dir.x*10,y:touching?this.ball.y:p.y+dir.y*10,z:2,owner:-1,last:p.id,
      vx:dir.x*speed+p.vx*.10,vy:dir.y*speed+p.vy*.10,vz:height,spin,lock});
  }
  private separate() {
    for (let i=0;i<this.players.length;i++) {
      const a=this.players[i];if(a.out)continue;
      for(let j=i+1;j<this.players.length;j++) {
        const b=this.players[j];if(b.out)continue;
        let dx=b.x-a.x,dy=b.y-a.y;
        if(Math.abs(dx)+Math.abs(dy)<.001){dx= a.id%2===0?.02:0;dy=dx?0:.02;}
        const d2=dx*dx+dy*dy;
        if(d2>=289)continue;
        const d=Math.sqrt(d2), f=(17-d)/d*.46;
        const collision=(a.vx-b.vx)*dx/d+(a.vy-b.vy)*dy/d;
        if(a.team!==b.team&&d<14&&collision>62){
          if(this.ball.owner===a.id)this.shoulder(a,b,-dx/d,-dy/d,collision);
          else if(this.ball.owner===b.id)this.shoulder(b,a,dx/d,dy/d,collision);
        }
        a.x=clamp(a.x-dx*f,4,FIELD.w-4);a.y=clamp(a.y-dy*f,4,FIELD.h-4);
        b.x=clamp(b.x+dx*f,4,FIELD.w-4);b.y=clamp(b.y+dy*f,4,FIELD.h-4);
      }
    }
  }
  private shoulder(carrier:Player,rival:Player,nx:number,ny:number,closing:number){
    if(carrier.contact>0||carrier.role==='GK')return;
    const {PHY,DRI}=carrier.card.attributes;
    const shield=this.human[carrier.team]&&this.selected[carrier.team]===carrier.id&&Boolean(this.input[carrier.team].bits&buttons.shield);
    const balance=DRI*.41+PHY*.30+(shield?28:0);
    const body=(100+rival.card.attributes.PHY)/(100+PHY);
    const impact=closing*body*(this.config.gameplay==='Authentic'?1.1:1);
    if(impact<balance*.86)return;
    const left=carrier.dx*ny-carrier.dy*nx<0;
    carrier.contact=.72;this.act(carrier,left?'balanceLeft':'balanceRight',.39+Math.min(.19,impact/950));
    carrier.vx+=nx*impact*.22;carrier.vy+=ny*impact*.22;
    const exposure=dist(carrier,this.ball);
    if(!shield&&impact>balance*1.55+Math.max(0,18-exposure)*2){
      Object.assign(this.ball,{owner:-1,vx:carrier.vx*.52-nx*55,vy:carrier.vy*.52-ny*55,lock:.19});
    }
  }
  private advanceBall(keepers:KeeperStart[]) {
    const skill=this.skillTouch;
    if(skill&&this.tick>=skill.at){
      this.skillTouch=undefined;
      const p=this.players[skill.player];
      if(this.ball.owner===p.id&&p.action===skill.kind&&dist(p,this.ball)<28){
        this.kick(p,skill.dir,skill.kind==='rainbow'?112:skill.kind==='sombrero'?85:133,skill.kind==='rainbow'?153:skill.kind==='sombrero'?177:64,0,.24);
        this.act(p,skill.kind,skill.kind==='rainbow'?.51:.39);
        if(this.config.practice)this.event(skillNames[skill.kind],p.team,p);
      }
    }
    const b=this.ball,owner=this.players[b.owner],from={x:b.x,y:b.y,z:b.z};
    if(owner){
      const speed=Math.hypot(owner.vx,owner.vy),dribbling=owner.card.attributes.DRI;
      const wobble=offBalance(owner)?(owner.action==='balanceLeft'?-1:1):0;
      owner.stride+=speed*STEP;
      const close=this.human[owner.team]&&this.selected[owner.team]===owner.id&&Boolean(this.input[owner.team].bits&(buttons.close|buttons.shield));
      const touch=(7+speed*.083+(1+Math.sin(owner.stride*.15))*speed*.021)*(close?.73:1);
      const targetX=owner.x+owner.dx*touch-owner.dy*wobble*(99-dribbling)*.12;
      const targetY=owner.y+owner.dy*touch+owner.dx*wobble*(99-dribbling)*.12;
      const spring=10+dribbling*.12;
      b.vx=mix(b.vx,owner.vx*.92+(targetX-b.x)*spring,.35);
      b.vy=mix(b.vy,owner.vy*.92+(targetY-b.y)*spring,.35);
      b.x+=b.vx*STEP;b.y+=b.vy*STEP;
    }
    else {
      const oldVx=b.vx;
      const ground=this.config.gameplay==='Authentic'&&this.config.weather==='Rain'?.987:.982;
      const drag=b.z>2?.996:ground;
      b.vx=(b.vx-b.vy*b.spin*STEP)*drag;
      b.vy=(b.vy+oldVx*b.spin*STEP)*drag;
      b.spin*=.982;b.x+=b.vx*STEP;b.y+=b.vy*STEP;
      b.z+=b.vz*STEP;b.vz-=430*STEP;
      if(b.z<=0){b.z=0;b.vz=b.vz<-44?-b.vz*.43:0;}
      b.lock=Math.max(0,b.lock-STEP);
    }
    const exit=boundaryCrossing(from,b,FIELD.w,FIELD.h,BALL_RADIUS);
    if(!owner&&this.contactKeeper(from,keepers,exit?.at??Infinity))return;
    if(exit?.line==='goal'){
      const left=exit.x<0,defense:Side=left?0:1,team=other(defense);
      const z=mix(from.z,b.z,exit.at),width=Math.abs(exit.y-MID.y);
      const post=Math.abs(width-FIELD.mouth/2)<=BALL_RADIUS+2;
      if((post&&z<FIELD.bar+BALL_RADIUS)||(Math.abs(z-FIELD.bar)<=BALL_RADIUS&&width<FIELD.mouth/2)){
        b.owner=-1;b.x=left?1:FIELD.w-1;b.vx=-(b.vx||90)*.72;b.spin=-b.spin;this.event('Woodwork',team);
        if(!this.shootout)this.penaltyFlight=undefined;
        return;
      }
      const last=this.players[b.last],inside=width<FIELD.mouth/2&&z<FIELD.bar;
      const restart=this.restartContact;
      const disallowed=restart&&(restart.side!==team||restart.kind==='Offside'||restart.kind==='Indirect free kick'||restart.kind==='Throw-in');
      if(this.shootout){this.finishShootoutKick(inside?'goal':'missed');return;}
      if(inside&&!disallowed){
        const assist=last?.team===team&&this.lastPass?.to===b.last&&this.tick-this.lastPass.tick<750?this.players[this.lastPass.from]:undefined;
        this.score[team]++;this.event('Goal',team,last,assist);
        if(last)this.act(last,'celebrate',1.7);
        this.begin('Goal',other(team),MID,1.65);return;
      }
      if(this.penaltyFlight)this.event('Penalty missed',this.penaltyFlight.side,last);
      if(this.config.classic){
        const corner=inside&&disallowed?restart.side===defense:last?.team===defense;
        const reason=inside&&disallowed?'A goal cannot be scored directly from this restart.':'The entire ball crossed the goal line outside the goal.';
        if(corner)this.award('Corner',team,{x:left?4:FIELD.w-4,y:exit.y<MID.y?4:FIELD.h-4},reason,last,last?.team);
        else this.award('Goal kick',defense,{x:left?FIELD.sixDepth:FIELD.w-FIELD.sixDepth,y:MID.y},reason,last,last?.team);
        return;
      }
      b.owner=-1;b.x=left?2:FIELD.w-2;b.vx=(left?1:-1)*Math.max(55,Math.abs(b.vx)*.76);b.lock=.13;
    }
    if(exit?.line==='touch'){
      if(this.shootout){this.finishShootoutKick('missed');return;}
      const top=exit.y<0,last=this.players[b.last];
      if(this.config.classic){
        this.award('Throw-in',other(last?.team??0),{x:clamp(exit.x,0,FIELD.w),y:top?0:FIELD.h},
          'The entire ball crossed the touchline.',last,last?.team);
        return;
      }
      b.owner=-1;b.y=top?2:FIELD.h-2;b.vy=(top?1:-1)*Math.max(53,Math.abs(b.vy)*.77);b.lock=.13;
    }
    if(b.owner!==-1||b.lock>0||b.z>FIELD.bar+BALL_RADIUS)return;
    if(this.penaltyFlight)return;
    const speed=Math.hypot(b.vx,b.vy);
    const touch=this.players.find(p=>{
      if(p.out||p.role==='GK'||(p.id===b.last&&p.cooldown>.05))return false;
      const reach=9+p.card.attributes.DRI*.065;
      const jumping=this.wallJump?.player===p.id&&this.tick<this.wallJump.until;
      return dist(p,b)<reach&&b.z<(jumping?30:15);
    });
    if (!touch) return;
    if(speed<435+touch.card.attributes.DRI*2.1 || this.pass?.team===touch.team) {
      this.acquire(touch);
      if (this.phase==='In play' && speed>390 && this.random()>(touch.card.attributes.DRI/160+.38)) {
        b.owner=-1;b.lock=.17;b.vx=touch.dx*110;b.vy=touch.dy*110;
      }
    } else {
      this.restartContact=undefined;
      const v=unit(delta(touch,b));b.vx=v.x*speed*.44;b.vy=v.y*speed*.44;b.last=touch.id;b.lock=.15;
    }
  }
  private contactKeeper(from:Point3,keepers:KeeperStart[],limit:number){
    const b=this.ball,flight=this.penaltyFlight;
    let earliest=limit,hit:{p:Player;kind:'glove'|'body';center:Point3}|undefined;
    for(const side of [0,1] as const){
      const p=this.players[side*11];
      if(p.out||(flight&&p.id!==flight.keeper)||(p.id===b.last&&(p.cooldown>.05||b.lock>0))||
        Math.min(from.x,b.x)>p.x+38||Math.max(from.x,b.x)<p.x-38||
        Math.min(from.y,b.y)>p.y+39||Math.max(from.y,b.y)<p.y-39)continue;
      const canHandle=Math.abs(p.x-(side?FIELD.w:0))<FIELD.boxDepth&&Math.abs(p.y-MID.y)<FIELD.boxHalfWidth&&
        this.pass?.team!==side&&!(this.restartContact?.kind==='Throw-in'&&this.restartContact.side===side);
      const previous=keeperVolumes({...keepers[side],team:side},this.tick-1);
      for(const [index,volume] of keeperVolumes(p,this.tick).entries()){
        if(volume.kind==='glove'&&!canHandle)continue;
        const origin=previous[index]?.center??volume.center;
        const at=sweptContact(from,b,origin,volume,BALL_RADIUS);
        if(at!==undefined&&at<earliest){earliest=at;hit={p,kind:volume.kind,center:volume.center};}
      }
    }
    if(!hit)return false;
    const {p,kind,center}=hit;
    b.x=mix(from.x,b.x,earliest);b.y=mix(from.y,b.y,earliest);b.z=mix(from.z,b.z,earliest);
    const speed=Math.hypot(b.vx,b.vy),onTarget=this.shot?.on&&this.shot.team!==p.team;
    if(kind==='glove'&&speed<=223+p.card.attributes.DEF*.85&&b.z<=26){
      this.acquire(p,true);
      if(this.shootout)this.finishShootoutKick('saved');
      return true;
    }
    if(kind==='body'&&!flight&&speed<110&&b.z<10){this.acquire(p);return true;}
    const away=p.team?-1:1;
    const lateral=clamp((b.y-center.y)*.085+(p.dive?.direction??0)*.18,-.65,.65);
    Object.assign(b,{vx:away*Math.max(26,speed*(kind==='glove'?.43:.22)),
      vy:b.vy*.36+lateral*speed,vz:kind==='glove'?Math.max(28,-b.vz*.4):Math.max(9,b.vz*.24),last:p.id,lock:.12});
    this.restartContact=undefined;this.pass=undefined;this.shot=undefined;this.penaltyFlight=undefined;
    if(kind==='glove')this.act(p,'parry',.38);
    if(onTarget&&(kind==='glove'||flight)){
      this.stats[p.team].saves++;if(!this.shootout)this.event(flight?'Penalty saved':'Save',p.team,p);
    }
    if(this.shootout)this.finishShootoutKick(onTarget||kind==='glove'?'saved':'missed');
    return true;
  }
  snapshot():Snapshot {
    const management=this.management.some(Boolean)?[this.teamView(0),this.teamView(1)] as Snapshot['management']:undefined;
    const appearances=this.phase==='Full-time'&&this.management.some(state=>state?.used)?([0,1] as const).flatMap(team=>{
      const state=this.management[team],time=this.elapsed||1;
      return [...this.players.filter(p=>p.team===team).map(p=>({card:p.card.id,team,role:p.role,out:p.out,share:(time-p.enteredAt)/time})),
        ...(state?.replaced??[]).map(p=>({card:p.card,team,role:p.role,out:false,share:(p.leftAt-p.enteredAt)/time}))].filter(p=>p.share>0);
    }):undefined;
    return {tick:this.tick,phase:this.phase,half:this.half,clock:Math.min(this.half>2?7200:5400,this.elapsed*5400/this.config.seconds),score:[...this.score],
      players:this.players.map(p=>({id:p.id,team:p.team,role:p.role,card:p.card.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,dx:p.dx,dy:p.dy,
        stamina:Math.round(p.stamina),action:p.action,out:p.out,dive:p.dive&&{...p.dive}})),ball:{x:this.ball.x,y:this.ball.y,z:this.ball.z,owner:this.ball.owner},
      selected:[...this.selected],stats:this.stats.map(s=>({...s})) as Snapshot['stats'],events:this.events.slice(),power:[...this.power],
      charge:[this.kickKind(0),this.kickKind(1)],restart:this.setPiece?.view&&{...this.setPiece.view},shootout:this.shootout,
      penaltyLive:this.penaltyFlight?.side,management,appearances,
      keeperCountdown:this.ball.owner===this.keeperHolding&&this.keeperHolding>=0&&this.held>=3?Math.max(1,Math.ceil(8-this.held)):undefined,
      tactics:[...this.plans],ack:this.input.map(c=>c.seq) as Snapshot['ack'],config:this.config};
  }
}
