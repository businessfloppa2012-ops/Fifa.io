import type {Snapshot} from './match.ts';
import {chargeKinds} from './tempo.ts';
import type {KeeperDive} from './keeper.ts';

const phases=['Kickoff','In play','Goal','Throw-in','Corner','Goal kick','Offside','Free kick','Penalty','Half-time','Full-time','Indirect free kick'] as const;
const poses=['run','kick','slide','dive','skill','celebrate','balanceLeft','balanceRight','jockey',
  'roll','rainbow','heel','volley','header','bicycle','catch','parry','shot','tackle','roulette','elastico','dragBack','fakeShot','croqueta','sombrero','throw'] as const;
const roles=['GK','CB','FB','CM','WG','ST'] as const;
const statKeys=['poss','shots','target','passes','complete','tackles','saves','fouls','xg'] as const;
type WirePlayer=[number,number,number,number,number,number,number,number,number,number,number];
function quant(value:number,scale=1){return Math.round(value*scale);}
function unquantStats(list:number[]):Snapshot['stats'][number]{
  const [poss,shots,target,passes,complete,tackles,saves,fouls,xg]=list.map(n=>n/100);
  return {poss,shots,target,passes,complete,tackles,saves,fouls,xg};
}
export function packState(s:Snapshot){
  return [
    s.tick,phases.indexOf(s.phase),quant(s.clock,10),s.half,s.score,
    s.players.map((p):WirePlayer=>[Number(p.card.slice(1)),roles.indexOf(p.role),quant(p.x),quant(p.y),quant(p.vx),quant(p.vy),quant(p.dx,10),quant(p.dy,10),p.stamina,poses.indexOf(p.action),Number(p.out)]),
    [quant(s.ball.x),quant(s.ball.y),quant(s.ball.z),s.ball.owner],s.selected,
    [statKeys.map(k=>quant(s.stats[0][k],100)),statKeys.map(k=>quant(s.stats[1][k],100))] as const,
    s.events.filter(e=>!['Shot','Aerial shot','Finesse shot'].includes(e.type)).slice(-24),
    s.power.map(x=>quant(x,100)),s.tactics,s.ack,s.config,s.charge?.map(kind=>kind?chargeKinds.indexOf(kind):-1),s.restart,s.shootout,s.keeperCountdown,
    s.players[0]?.dive||s.players[11]?.dive?[s.players[0]?.dive??null,s.players[11]?.dive??null] as [KeeperDive|null,KeeperDive|null]:undefined,
    s.penaltyLive,
    s.management,
  ] as const;
}
export type WireState=ReturnType<typeof packState>;
export function unpackState(w:WireState):Snapshot{
  const [tick,phase,clock,half,score,players,ball,selected,stats,events,power,tactics,ack,config,charge,restart,shootout,keeperCountdown,dives,penaltyLive,management]=w;
  return {tick,phase:phases[phase],clock:clock/10,half,score,players:players.map((p,id)=>{
    const [card,role,x,y,vx,vy,dx,dy,stamina,pose,out]=p;
    return {id,team:id<11?0:1,card:'f'+card,role:roles[role],x,y,vx,vy,dx:dx/10,dy:dy/10,stamina,action:poses[pose]??'run',out:Boolean(out),
      dive:id===0?dives?.[0]??undefined:id===11?dives?.[1]??undefined:undefined};
  }),ball:{x:ball[0],y:ball[1],z:ball[2],owner:ball[3]},selected,
    stats:[unquantStats(stats[0]),unquantStats(stats[1])],
  events,power:[power[0]/100,power[1]/100],charge:charge?[chargeKinds[charge[0]]??null,chargeKinds[charge[1]]??null]:undefined,tactics,ack,config,restart,shootout,keeperCountdown,
  penaltyLive:penaltyLive??undefined,management:management??undefined};
}
