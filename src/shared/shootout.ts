import type {Side} from './match.ts';

export type PenaltyResult='goal'|'saved'|'missed';
export type ShootoutView={turn:Side;results:[PenaltyResult[],PenaltyResult[]];winner?:Side;taker?:number};
export const shootoutGoals=(shots:readonly PenaltyResult[])=>shots.filter(s=>s==='goal').length;

export function recordPenalty(state:ShootoutView,result:PenaltyResult):ShootoutView{
  const results:ShootoutView['results']=[[...state.results[0]],[...state.results[1]]];
  results[state.turn].push(result);
  const [home,away]=results.map(shootoutGoals),[left,right]=results.map(shots=>shots.length);
  let winner:Side|undefined;
  if(left+right<10){
    if(home>away+Math.max(0,5-right))winner=0;
    else if(away>home+Math.max(0,5-left))winner=1;
  }else if(left===right&&home!==away)winner=home>away?0:1;
  return {turn:state.turn===0?1:0,results,winner};
}
