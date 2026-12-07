import {autoLineup, byId, chemistry, clubs, formations, roster, starter, tactics} from './roster.ts';
import type {Card, Formation, Position, Tactic} from './roster.ts';

export const FIELD = {w:1050,h:680,mouth:146,bar:33};
export const STEP = 1 / 60;
export const buttons = {sprint:1,pass:2,shot:4,through:8,cross:16,switch:32,skill:64,press:128,close:256,shield:512,tactics:1024};
export const emptyInput = {x:0,y:0,bits:0,seq:0};
export type Input = typeof emptyInput;
export type Side = 0 | 1;
export type Phase = 'Kickoff' | 'In play' | 'Goal' | 'Throw-in' | 'Corner' | 'Goal kick' | 'Offside' | 'Free kick' | 'Penalty' | 'Half-time' | 'Full-time';
type Action = 'run' | 'kick' | 'slide' | 'dive' | 'skill' | 'celebrate';
type Vec = {x:number;y:number};
export interface Config {seconds:number;difficulty:number;classic:boolean;practice:boolean;local:boolean;teams:[number,number];weather:'Clear'|'Rain'|'Snow';stadium:'Night Park'|'Sunset Bowl'; offside:boolean; fouls:boolean; assist:boolean;}
export const defaultConfig: Config = {seconds:120,difficulty:2,classic:false,practice:false,local:false,teams:[0,1],weather:'Clear',stadium:'Night Park',offside:true,fouls:true,assist:true};
export interface Sheet {formation:Formation;tactic:Tactic;ids:string[];}
export const defaultSheet: Sheet = {formation:'4-3-3',tactic:'Balanced',ids:starter};
interface Player extends Vec {id:number; card:Card; role:Position; team:Side; vx:number; vy:number; dx:number; dy:number; home:Vec; stamina:number; action:Action; anim:number; cooldown:number; yellow:number; out:boolean; chem:number;}
interface Ball extends Vec {z:number;vx:number;vy:number;vz:number;spin:number;owner:number;last:number;lock:number;}
interface Stats {poss:number;shots:number;target:number;passes:number;complete:number;tackles:number;saves:number;fouls:number;xg:number;}
interface Event {tick:number;type:string;team:Side;player?:string;assist?:string;score:[number,number];}
interface ViewPlayer extends Vec {vx:number;vy:number;dx:number;dy:number;id:number;card:string;role:Position;team:Side;stamina:number;action:Action;out:boolean;}
export interface Snapshot {
  tick:number; phase:Phase; clock:number; half:number; score:[number,number]; players:ViewPlayer[];
  ball:Pick<Ball,'x'|'y'|'z'|'owner'>; selected:[number,number]; stats:[Stats,Stats]; events:Event[];
  power:[number,number]; tactics:[Tactic,Tactic]; ack:[number,number]; config:Config;
}
const MID = {x:FIELD.w/2,y:FIELD.h/2};
const stats = ():Stats => ({poss:0,shots:0,target:0,passes:0,complete:0,tackles:0,saves:0,fouls:0,xg:0});
export const clamp = (n:number,a:number,b:number) => Math.min(b,Math.max(a,n));
const delta = (a:Vec,b:Vec) => ({x:b.x-a.x,y:b.y-a.y});
const dist = (a:Vec,b:Vec) => Math.hypot(a.x-b.x,a.y-b.y);
function unit(v:Vec):Vec {const h = Math.hypot(v.x,v.y); return h ? {x:v.x/h,y:v.y/h} : {x:0,y:0};}
const mix = (a:number,b:number,t:number) => a+(b-a)*t;
const other = (side:Side):Side => side === 0 ? 1 : 0;
export function getClub(config:Config, side:Side) {return clubs[config.teams[side]] ?? clubs[side];}

export function shape(formation: Formation): Vec[] {
  const rows = formation.split('-').map(Number);
  return [{x:.065,y:.5}, ...rows.flatMap((count,row) => Array.from({length:count},(_,i) =>
    ({x:mix(.23,.79,row/(rows.length-1)),y:(i+1)/(count+1)})))];
}
const opponents = autoLineup(roster.filter(card => card.overall >= 69 && card.overall <= 78)).map(card => card.id);
export class Match {
  config: Config;
  tick = 0;
  half = 1;
  elapsed = 0;
  phase: Phase = 'Kickoff';
  score: [number,number] = [0,0];
  players: Player[];
  ball: Ball = {...MID,z:0,vx:0,vy:0,vz:0,spin:0,owner:-1,last:-1,lock:0};
  selected: [number,number] = [9,20];
  stats: [Stats,Stats] = [stats(),stats()];
  events: Event[] = [];
  plans: [Tactic,Tactic];
  human: [boolean,boolean];
  power: [number,number] = [0,0];
  input: [Input,Input] = [{...emptyInput},{...emptyInput}];
  activeTicks: [number,number] = [0,0];
  private previous = [0,0];
  private chargeAction = [0,0];
  private dead = 0;
  private restart: {phase:Phase;team:Side;spot:Vec} = {phase:'Kickoff',team:0,spot:MID};
  private pass: {team:Side;from:number;target:number;offside:boolean;tick:number} | undefined;
  private lastPass: {from:number;to:number;tick:number} | undefined;
  private shot: {team:Side;on:boolean} | undefined;
  private held = 0;
  private seed: number;

  constructor(config: Partial<Config> = {}, sheets?: [Sheet,Sheet], human?: [boolean,boolean], seed = 0x861c) {
    this.config = {...defaultConfig,...config};
    this.human = human ?? [true,this.config.local];
    const selectedSheets = sheets ?? [defaultSheet,{...defaultSheet,ids:opponents}];
    this.plans = [selectedSheets[0].tactic,selectedSheets[1].tactic];
    this.seed = seed || 1;
    this.players = ([0,1] as Side[]).flatMap(team => {
      const sheet = selectedSheets[team], spots = shape(sheet.formation);
      const cards = spots.map((_,i) => byId.get(sheet.ids[i]) ?? byId.get(starter[i])!);
      const links = chemistry(cards,sheet.formation);
      return spots.map((spot,i):Player => {
        const home = {x:FIELD.w*(team ? 1-spot.x : spot.x),y:FIELD.h*spot.y};
        return {...home,home,id:team*11+i,team,card:cards[i],role:formations[sheet.formation][i],vx:0,vy:0,dx:team?-1:1,dy:0,
          stamina:100,action:'run',anim:0,cooldown:0,yellow:0,out:false,chem:links[i]};
      });
    });
    this.begin('Kickoff',0,MID,this.config.practice?0:.85);
    if (this.config.practice) {this.human[1] = true; this.resume();}
  }

  private random() {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return (this.seed >>> 0) / 4294967296;
  }
  private event(type:string,team:Side,player?: Player,assist?: Player) {
    this.events.push({type,team,tick:this.tick,player:player?.card.name,assist:assist?.card.name,score:[...this.score]});
    if (this.events.length > 64) this.events.shift();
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
  private begin(phase:Phase,team:Side,spot:Vec,seconds=.62) {
    this.phase=phase; this.restart={phase,team,spot}; this.dead=seconds;
    this.pass=undefined; this.lastPass=undefined; this.shot=undefined;
    Object.assign(this.ball,{owner:-1,last:-1,z:0,vx:0,vy:0,vz:0,spin:0,lock:0});
    if (phase !== 'Goal') Object.assign(this.ball,spot);
    this.power=[0,0]; this.chargeAction=[0,0];
  }
  private resume() {
    const {phase,team,spot} = this.restart;
    if (phase === 'Kickoff') {
      for (const p of this.players) {
        Object.assign(p,p.home,{vx:0,vy:0,action:'run',anim:0});
        if (p.team !== team && Math.abs(p.y-MID.y)<100) {
          p.x = p.team ? Math.max(MID.x+105,p.x) : Math.min(MID.x-105,p.x);
        }
      }
    }
    const taker = phase === 'Goal kick' ? this.players[team*11] : this.closest(team,spot);
    this.phase = 'In play';
    if (!taker) return;
    const d = team ? -1 : 1;
    Object.assign(taker,{x:clamp(spot.x-d*10,5,FIELD.w-5),y:clamp(spot.y,5,FIELD.h-5),vx:0,vy:0,dx:d,dy:0});
    this.acquire(taker);
  }
  private acquire(p:Player) {
    const stored = this.pass;
    if (stored && p.id !== stored.from && p.team === stored.team) {
      if (stored.offside && p.id === stored.target) {
        this.event('Offside',p.team,p);
        this.begin('Offside',other(p.team),{x:p.x,y:p.y});
        return;
      }
      this.stats[p.team].complete++;
      this.lastPass={from:stored.from,to:p.id,tick:this.tick};
    }
    if (this.shot && p.team !== this.shot.team && p.role === 'GK' && this.shot.on) {
      this.stats[p.team].saves++; this.event('Save',p.team,p); this.act(p,'dive',.32);
    }
    this.pass=undefined;this.shot=undefined;
    if (this.lastPass && this.players[this.lastPass.from].team !== p.team) this.lastPass=undefined;
    Object.assign(this.ball,{owner:p.id,last:p.id,z:0,vx:0,vy:0,vz:0});
    this.held=0;
    if (this.human[p.team]) this.selected[p.team]=p.id;
  }

  step(commands: [Input,Input] = this.input) {
    if (this.phase === 'Full-time') return;
    this.tick++;
    this.input=commands;
    if (this.phase !== 'In play') {
      this.dead -= STEP;
      if (this.dead <= 0) {
        if (this.phase === 'Goal' || this.phase === 'Half-time') this.begin('Kickoff',this.restart.team,MID,.7);
        else this.resume();
      }
      this.previous = commands.map(c => c.bits);
      return;
    }
    if (!this.config.practice) this.elapsed+=STEP;
    const boundary = this.config.seconds * this.half/2;
    if (!this.config.practice && this.elapsed + .0001 >= boundary) {
      this.elapsed=boundary;
      if (this.half === 1) {
        this.half=2;this.event('Half-time',0);
        this.begin('Half-time',1,MID,1.7);
        for (const p of this.players) p.stamina=Math.min(100,p.stamina+18);
      } else {this.phase='Full-time';this.event('Full-time',0);}
      return;
    }
    const owner=this.players[this.ball.owner];
    if (owner) {this.stats[owner.team].poss+=STEP;this.held+=STEP;}
    const nearest = ([0,1] as Side[]).map(team =>
      this.closest(team,this.ball,false,this.human[team] && commands[team].bits&buttons.press ? this.selected[team] : -1)?.id);
    for (const team of [0,1] as const) {
      if (!this.human[team]) continue;
      const c=commands[team], rising=c.bits & ~this.previous[team];
      if (rising & buttons.tactics) this.plans[team]=tactics[(tactics.indexOf(this.plans[team])+1)%tactics.length];
      if (rising & buttons.switch) {
        const next=this.closest(team,this.ball,true,this.selected[team]);
        if (next) this.selected[team]=next.id;
      }
      if (this.players[this.selected[team]]?.out) this.selected[team]=nearest[team] ?? team*11;
      const p=this.players[this.selected[team]];
      this.humanControl(p,c,rising);
      if (rising || ((c.x || c.y) &&
        (Math.abs(clamp(p.x+p.vx*STEP,5,FIELD.w-5)-p.x)+Math.abs(clamp(p.y+p.vy*STEP,5,FIELD.h-5)-p.y)>.25))) this.activeTicks[team]++;
    }
    for (const p of this.players) {
      if (p.out) continue;
      p.cooldown=Math.max(0,p.cooldown-STEP);
      if ((p.anim-=STEP) <= 0) p.action='run';
      if (!this.human[p.team] || this.selected[p.team] !== p.id) this.bot(p,nearest[p.team]);
      p.x=clamp(p.x+p.vx*STEP,5,FIELD.w-5);p.y=clamp(p.y+p.vy*STEP,5,FIELD.h-5);
    }
    if (this.phase !== 'In play') return;
    this.separate();
    this.advanceBall();
    this.previous=commands.map(c => c.bits);
  }

  private drive(p:Player,v:Vec,sprint=false,close=false) {
    const aim=unit(v);
    if (aim.x || aim.y) {p.dx=aim.x;p.dy=aim.y;}
    const {PAC,PHY,DRI} = p.card.attributes;
    const burst=sprint && p.stamina>4;
    const carrying=this.ball.owner===p.id;
    const speed=(92+PAC*.72)*(burst?1.48:1)*(close?.64:1)*(carrying ? .83+DRI*.0016 : 1)*(.76+p.stamina*.0024);
    const power = p.action==='slide' && p.anim>.03 ? 1.25 : p.action==='skill' ? 1.27 : 1;
    const agility=clamp((7+(carrying?DRI:PAC)*.15)*STEP,0,1);
    p.vx=mix(p.vx,aim.x*speed*power,agility);p.vy=mix(p.vy,aim.y*speed*power,agility);
    const recovery=p.card.ability==='Relentless' ? 6.4 : 5;
    p.stamina=clamp(p.stamina+(burst && (aim.x || aim.y) ? -(20-PHY*.1) : recovery)*STEP*(close?1.2:1),0,100);
  }
  private humanControl(p:Player,c:Input,rising:number) {
    this.drive(p,c,Boolean(c.bits&buttons.sprint),Boolean(c.bits&(buttons.close|buttons.shield)));
    const side=p.team, carrying=this.ball.owner===p.id;
    if (!carrying) {
      this.power[side]=0;this.chargeAction[side]=0;
      if (rising & (buttons.pass|buttons.shot|buttons.skill)) {
        const sliding=Boolean(rising&(buttons.shot|buttons.skill));
        const ball=this.ball;
        if (ball.owner<0 && ball.z>6 && ball.z<42 && dist(p,ball)<25 && rising&buttons.shot && p.cooldown<=0) {
          this.acquire(p);this.strike(p,'shot',.55,c,.7);return;
        }
        this.tackle(p,sliding);
      }
      return;
    }
    if (rising & buttons.skill && p.cooldown<=0 && p.stamina>=9) {
      if (c.bits&buttons.sprint && p.card.stars>=4) {
        p.stamina-=13;p.cooldown=1;
        this.kick(p,{x:p.dx,y:p.dy},185,137,0,.24);
        if(this.config.practice)this.event('Rainbow flick',p.team,p);
        return;
      }
      const quick=p.card.ability==='Quick Feet';
      const roll=Boolean(c.bits&buttons.close);
      this.act(p,'skill',roll?.25:.36);p.stamina-=roll?7:9;p.cooldown=quick?.58:.7;
      if(roll){
        const direction = c.y<0?-1:1;
        p.vx=-p.dy*149*direction;p.vy=p.dx*149*direction;
      }
      if(this.config.practice)this.event(roll?'Ball roll':'Stepover',p.team,p);
    }
    if (rising & buttons.through) {
      this.strike(p,c.bits&buttons.sprint?'lob':'through',.55,c);return;
    }
    const action=rising & (buttons.shot|buttons.cross|buttons.pass);
    if (action) {this.chargeAction[side]=action;this.power[side]=.12;}
    const charging=this.chargeAction[side];
    if (!charging) return;
    if (c.bits&charging) this.power[side]=Math.min(1,this.power[side]+STEP*1.6);
    else {
      const kind=charging&buttons.shot ? c.bits&buttons.shield?'chip':c.bits&buttons.close?'finesse':'shot' :
        charging&buttons.cross?'cross':c.bits&buttons.sprint?'driven':'pass';
      this.strike(p,kind,this.power[side],c);this.chargeAction[side]=0;this.power[side]=0;
    }
  }
  private bot(p:Player,nearest?:number) {
    const direction=p.team ? -1:1, b=this.ball, owner=this.players[b.owner];
    const mine=owner?.team===p.team;
    const ai=!this.human[p.team], difficulty=ai ? this.config.difficulty : 3;
    const plan=this.plans[p.team];
    const press=Boolean(this.input[p.team].bits&buttons.press);
    const enemyGoal={x:p.team?0:FIELD.w,y:MID.y};
    const gap=dist(p,b);
    if (p.role==='GK') {
      const goal=p.team?FIELD.w:0, depth=Math.abs(b.x-goal);
      const rushing=(!ai&&press)||(depth<115&&gap<80&&!mine&&b.z<18);
      const target={x:goal+direction*(rushing?clamp(depth,0,108):clamp(depth*.17,18,67)),y:clamp(b.y,MID.y-94,MID.y+94)};
      if (owner?.id===p.id) {
        if (this.held>.78) this.strike(p,'cross',.57,{...emptyInput,x:direction});
        else this.drive(p,{x:0,y:0});
      } else this.drive(p,dist(target,p)>5 ? delta(p,target) : {x:0,y:0},rushing);
      return;
    }
    if (owner?.id===p.id) {
      if (!ai) {this.selected[p.team]=p.id;return;}
      const distance=dist(p,enemyGoal), marker=this.closest(other(p.team),p);
      if (this.held>.22 && distance<150+difficulty*21 && this.tick%13===0) {
        this.strike(p,difficulty>=4?'finesse':'shot',.52+difficulty*.045,{...emptyInput,x:direction,y:(this.random()-.5)*.9});
      } else if (this.held>.58 && this.tick%19===0 && (this.held>1.8 || (marker && dist(marker,p)<37))) {
        this.strike(p,difficulty>2?'through':'pass',.43,{...emptyInput,x:direction,y:(this.random()-.5)*1.8});
      } else this.drive(p,delta(p,{x:enemyGoal.x,y:mix(MID.y,p.home.y,.23)}),distance>110 && p.stamina>30);
      return;
    }
    if (!mine && p.id===nearest && (gap < (ai ? 145+difficulty*20 : 155) || press)) {
      const aim={x:b.x+b.vx*.03*difficulty,y:b.y+b.vy*.03*difficulty};
      this.drive(p,delta(p,aim),(ai||press)&&gap>27);
      if (owner && gap<25 && ai && this.tick%(8+Math.max(0,5-difficulty)*3)===0) this.tackle(p,false);
      return;
    }
    const shift=(b.x-MID.x)*(mine?.36:.20);
    const planX=plan==='Low Block'?-52:plan==='High Press'?54:plan==='Counterattack'?(mine?30:-35):0;
    const spread=plan==='Wing Play'?1.21:1;
    const x=p.home.x+shift+direction*(mine?35+planX:planX/2+p.chem*3);
    const target={x:clamp(x,25,FIELD.w-25),y:clamp(MID.y+(p.home.y-MID.y)*spread+(b.y-MID.y)*.18,18,FIELD.h-18)};
    this.drive(p,dist(p,target)>8 ? delta(p,target):{x:0,y:0},false);
  }

  private act(p:Player,action:Action,duration:number) {p.action=action;p.anim=duration;}
  private tackle(p:Player,slide:boolean) {
    if (p.cooldown>0) return;
    this.act(p,slide?'slide':'kick',slide?.37:.18);p.cooldown=slide?.8:.43;
    const victim=this.players[this.ball.owner];
    const distance=dist(p,this.ball);
    if (slide) p.stamina=Math.max(0,p.stamina-6);
    if (!victim || victim.team===p.team || distance>(slide?39:25)) return;
    const facing=unit(delta(p,victim));
    const fromBehind=facing.x*victim.dx+facing.y*victim.dy>.45;
    const shield=Boolean(this.input[victim.team].bits&buttons.shield);
    const defense=p.card.attributes.DEF*.007+(p.card.ability==='Interceptor'?.06:0);
    const chance=.25+defense+(slide?.18:0)-(shield?.27:0)-(victim.action==='skill'?.38:0);
    if (this.config.classic && this.config.fouls && slide && (fromBehind || this.random()>.72+defense*.22)) {
      this.stats[p.team].fouls++;
      this.event('Foul',p.team,p);
      p.yellow++;
      if (p.yellow>=2) {p.out=true;this.event('Red card',p.team,p);} else this.event('Yellow card',p.team,p);
      const inBox=Math.abs(victim.x-(p.team?FIELD.w:0))<157 && Math.abs(victim.y-MID.y)<170;
      this.begin(inBox?'Penalty':'Free kick',victim.team,inBox?{x:p.team?FIELD.w-110:110,y:MID.y}:{x:victim.x,y:victim.y},1.3);
      this.event(inBox?'Penalty':'Free kick',victim.team,victim);
    } else if (this.random()<chance) {
      this.stats[p.team].tackles++;this.acquire(p);
    }
  }

  private strike(p:Player,kind:string,power:number,c:Input,aerial=0) {
    if (this.ball.owner!==p.id) return;
    const sign=p.team?-1:1;
    const goal={x:p.team?0:FIELD.w,y:MID.y};
    const attr=p.card.attributes;
    const aim=unit(c.x || c.y ? c : {x:p.dx,y:p.dy});
    const pressure=this.closest(other(p.team),p);
    const under=pressure ? clamp(1-dist(pressure,p)/58,0,1) : 0;
    if (['shot','chip','finesse'].includes(kind)) {
      const xg=clamp((1-dist(p,goal)/540)*.61-Math.abs(p.y-MID.y)/900 + attr.SHO*.002-under*.12,.01,.84);
      const tag=kind==='finesse'?-.73:.73;
      const target={x:goal.x+sign*52,y:MID.y+aim.y*(kind==='chip'?47:86)+tag*clamp(Math.abs(aim.y)*24,0,20)};
      const assisted=(this.config.assist || !this.human[p.team]) && (aim.x*sign>=0 || Math.abs(aim.y)<.4);
      const v=assisted ? unit(delta(p,target)) : aim;
      const weakSide=Math.abs(aim.y)>.32 && ((aim.y>0)===(p.card.foot==='L'));
      const footError=weakSide?(5-p.card.weakFoot)*.023:0;
      const error=(this.random()-.5)*(.30-attr.SHO*.002+under*.32+Math.max(0,power-.83)*.28+footError);
      const direction=unit({x:v.x-v.y*error,y:v.y+v.x*error});
      const predicted=p.y+(goal.x-p.x)*direction.y/(direction.x || .0001);
      const on=direction.x*sign>0 && Math.abs(predicted-MID.y)<FIELD.mouth/2;
      this.stats[p.team].shots++;this.stats[p.team].target+=Number(on);this.stats[p.team].xg+=xg;
      this.shot={team:p.team,on};this.pass=undefined;
      const boost=p.card.ability==='Power Finisher'?35:0;
      const velocity=kind==='chip'?375:365+attr.SHO*2.2+power*260+boost;
      this.kick(p,direction,velocity,kind==='chip'?170:aerial?74:kind==='finesse'?24:26+power*40,kind==='finesse'?-aim.y*1.1:0,.23);
      this.event(aerial?'Aerial shot':kind==='finesse'?'Finesse shot':'Shot',p.team,p);
      return;
    }
    const long=['cross','lob'].includes(kind), through=['through','lob'].includes(kind);
    const range=long?260:115+power*130;
    let best: Player | undefined, quality=-Infinity;
    for (const mate of this.players) {
      if (mate.team!==p.team || mate.id===p.id || mate.out) continue;
      const v=unit(delta(p,mate)), d=dist(p,mate);
      const q=(v.x*aim.x+v.y*aim.y)*2.7-Math.abs(range-d)/260-(mate.role==='GK'?.4:0);
      if (q>quality) {quality=q;best=mate;}
    }
    const receiver=(this.config.assist||!this.human[p.team]) && quality>.1 ? best : undefined;
    const vision=p.card.ability==='Visionary'?.43:.28;
    const end=receiver ? {x:receiver.x+receiver.vx*vision+(through?48*sign:0),y:receiver.y+receiver.vy*vision} :
      {x:p.x+aim.x*range,y:p.y+aim.y*range};
    const v=unit(delta(p,end)), error=(this.random()-.5)*(.19-attr.PAS*.0014+under*.11);
    const defenders=this.players.filter(x=>x.team!==p.team&&!x.out).map(x=>x.x*sign).sort((a,b)=>b-a);
    const offside=Boolean(receiver && this.config.classic && this.config.offside &&
      receiver.x*sign>Math.max(MID.x*sign,p.x*sign,defenders[1]??Infinity)+5);
    this.pass={team:p.team,from:p.id,target:receiver?.id ?? -1,offside,tick:this.tick};
    this.shot=undefined;this.stats[p.team].passes++;
    const speed=clamp(165+dist(end,p)*.92+attr.PAS*.65+(kind==='driven'?90:0),220,670);
    this.kick(p,unit({x:v.x-v.y*error,y:v.y+v.x*error}),speed,long?150+(dist(end,p)*.22):through?20:7,0,.22);
    if (receiver && receiver.role!=='GK' && this.human[p.team]) this.selected[p.team]=receiver.id;
  }
  private kick(p:Player,dir:Vec,speed:number,height:number,spin:number,lock:number) {
    this.act(p,height>105?'skill':'kick',.25);p.cooldown=Math.max(p.cooldown,.24);
    Object.assign(this.ball,{x:p.x+dir.x*12,y:p.y+dir.y*12,z:2,owner:-1,last:p.id,vx:dir.x*speed,vy:dir.y*speed,vz:height,spin,lock});
  }
  private separate() {
    for (let i=0;i<this.players.length;i++) {
      const a=this.players[i];if(a.out)continue;
      for(let j=i+1;j<this.players.length;j++) {
        const b=this.players[j];if(b.out)continue;
        const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;
        if(d2>=196 || d2<.001)continue;
        const d=Math.sqrt(d2), f=(14-d)/d*.46;
        a.x=clamp(a.x-dx*f,4,FIELD.w-4);a.y=clamp(a.y-dy*f,4,FIELD.h-4);
        b.x=clamp(b.x+dx*f,4,FIELD.w-4);b.y=clamp(b.y+dy*f,4,FIELD.h-4);
      }
    }
  }
  private advanceBall() {
    const b=this.ball, owner=this.players[b.owner];
    if(owner){b.x=owner.x+owner.dx*12;b.y=owner.y+owner.dy*12;}
    else {
      const oldVx=b.vx;
      b.vx=(b.vx-b.vy*b.spin*STEP)*(b.z>2?.996:.982);
      b.vy=(b.vy+oldVx*b.spin*STEP)*(b.z>2?.996:.982);
      b.spin*=.982;b.x+=b.vx*STEP;b.y+=b.vy*STEP;
      b.z+=b.vz*STEP;b.vz-=430*STEP;
      if(b.z<=0){b.z=0;b.vz=b.vz<-44?-b.vz*.43:0;}
      b.lock=Math.max(0,b.lock-STEP);
    }
    if (b.x<0 || b.x>FIELD.w) {
      const post=Math.abs(Math.abs(b.y-MID.y)-FIELD.mouth/2)<6;
      if ((post && b.z<FIELD.bar+3) || (Math.abs(b.z-FIELD.bar)<3 && Math.abs(b.y-MID.y)<FIELD.mouth/2)) {
        b.owner=-1;b.x=clamp(b.x,1,FIELD.w-1);b.vx=-(b.vx||90)*.72;b.spin=-b.spin;this.event('Woodwork',b.x>1?0:1);return;
      }
      if (Math.abs(b.y-MID.y)<FIELD.mouth/2 && b.z<FIELD.bar) {
        const team:Side=b.x>FIELD.w?0:1;
        const p=this.players[b.last];
        this.score[team]++;this.event('Goal',team,p,this.lastPass && this.lastPass.to===b.last && this.tick-this.lastPass.tick<750?this.players[this.lastPass.from]:undefined);
        if(p)this.act(p,'celebrate',1.7);
        this.begin('Goal',other(team),MID,1.65);return;
      }
      if (this.config.classic) {
        const defense:Side=b.x<0?0:1, attack=other(defense);
        if(this.players[b.last]?.team===defense) {
          this.event('Corner',attack);
          this.begin('Corner',attack,{x:b.x<0?9:FIELD.w-9,y:b.y<MID.y?9:FIELD.h-9});
        } else {this.event('Goal kick',defense);this.begin('Goal kick',defense,{x:b.x<0?58:FIELD.w-58,y:MID.y});}
        return;
      }
      b.owner=-1;b.x=clamp(b.x,2,FIELD.w-2);b.vx=(b.x<3?1:-1)*Math.max(55,Math.abs(b.vx)*.76);b.lock=.13;
    }
    if (b.y<0 || b.y>FIELD.h) {
      if(this.config.classic) {
        const team=other(this.players[b.last]?.team??0);
        this.event('Throw-in',team);this.begin('Throw-in',team,{x:clamp(b.x,14,FIELD.w-14),y:b.y<0?8:FIELD.h-8});return;
      }
      b.owner=-1;b.y=clamp(b.y,2,FIELD.h-2);b.vy=(b.y<3?1:-1)*Math.max(53,Math.abs(b.vy)*.77);b.lock=.13;
    }
    if(b.owner!==-1 || b.lock>0 || b.z>34) return;
    const speed=Math.hypot(b.vx,b.vy);
    const touch=this.players.find(p=>!p.out && dist(p,b)<(p.role==='GK' ? 21+p.card.attributes.DEF*.07+(p.card.ability==='Reflex Master'?3:0) : 9+p.card.attributes.DRI*.065) &&
      (p.role==='GK' || b.z<15) && !(p.id===b.last && p.cooldown>.05));
    if (!touch) return;
    if(touch.role==='GK' || speed<435+touch.card.attributes.DRI*2.1 || this.pass?.team===touch.team) {
      this.acquire(touch);
      if (this.phase==='In play' && touch.role !== 'GK' && speed>390 && this.random()>(touch.card.attributes.DRI/160+.38)) {
        b.owner=-1;b.lock=.17;b.vx=touch.dx*110;b.vy=touch.dy*110;
      }
    } else {
      const v=unit(delta(touch,b));b.vx=v.x*speed*.44;b.vy=v.y*speed*.44;b.last=touch.id;b.lock=.15;
    }
  }
  snapshot():Snapshot {
    return {tick:this.tick,phase:this.phase,half:this.half,clock:Math.min(5400,this.elapsed*5400/this.config.seconds),score:[...this.score],
      players:this.players.map(p=>({id:p.id,team:p.team,role:p.role,card:p.card.id,x:p.x,y:p.y,vx:p.vx,vy:p.vy,dx:p.dx,dy:p.dy,
        stamina:Math.round(p.stamina),action:p.action,out:p.out})),ball:{x:this.ball.x,y:this.ball.y,z:this.ball.z,owner:this.ball.owner},
      selected:[...this.selected],stats:this.stats.map(s=>({...s})) as Snapshot['stats'],events:this.events.slice(),power:[...this.power],
      tactics:[...this.plans],ack:this.input.map(c=>c.seq) as Snapshot['ack'],config:this.config};
  }
}
