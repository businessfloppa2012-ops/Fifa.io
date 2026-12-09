import type {Phase,Side} from './match.ts';

export type Point={x:number;y:number};
export type SetPiecePhase=Extract<Phase,'Throw-in'|'Corner'|'Goal kick'|'Offside'|'Free kick'|'Penalty'|'Indirect free kick'>;
export const setPieces:readonly SetPiecePhase[]=['Throw-in','Corner','Goal kick','Offside','Free kick','Penalty','Indirect free kick'];
export const isSetPiece=(phase:Phase):phase is SetPiecePhase=>setPieces.some(kind=>kind===phase);
export type RestartView={kind:SetPiecePhase;side:Side;spot:Point;taker:number;ready:boolean};
export type OffsideReview={
  tick:number;direction:1|-1;line:number;ball:Point;opponent:Point;attacker:Point;
};
export type RefereeDecision={
  reason:string;restart?:{kind:SetPiecePhase;side:Side;spot:Point};lastTouch?:Side;review?:OffsideReview;
};
export const restartName=(kind:SetPiecePhase)=>kind==='Offside'?'Indirect free kick':kind==='Corner'?'Corner kick':kind==='Penalty'?'Penalty kick':kind;

export function boundaryCrossing(from:Point,to:Point,width:number,height:number,radius:number){
  const first=(start:number,end:number,limit:number)=>end===start?0:Math.max(0,Math.min(1,(limit-start)/(end-start)));
  const x=to.x< -radius?first(from.x,to.x,-radius):to.x>width+radius?first(from.x,to.x,width+radius):Infinity;
  const y=to.y< -radius?first(from.y,to.y,-radius):to.y>height+radius?first(from.y,to.y,height+radius):Infinity;
  if(!Number.isFinite(Math.min(x,y)))return;
  const at=Math.min(x,y);
  return {line:x<=y?'goal':'touch',at,x:from.x+(to.x-from.x)*at,y:from.y+(to.y-from.y)*at} as const;
}
