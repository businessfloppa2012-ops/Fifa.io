import {clubs} from './roster.ts';

export type Score=[number,number];
type Fixture={home:number;away:number};
type Result=Fixture&{score:Score};
export type Facility='training'|'medical';
export const facilityCosts=[400,700,1100] as const;
const calendar:readonly (readonly Fixture[])[]=[
  [{home:0,away:1},{home:2,away:3}], [{home:2,away:0},{home:3,away:1}], [{home:0,away:3},{home:1,away:2}],
  [{home:1,away:0},{home:3,away:2}], [{home:0,away:2},{home:1,away:3}], [{home:3,away:0},{home:2,away:1}],
];
export const schedule=calendar.map(round=>round[0]);
export interface Career {
  number:number;rounds:Result[][];funds:number;morale:number;fitness:number;facilities:Record<Facility,number>;titles:number;seed?:number;
}
export const initialCareer=(seed=0x2026):Career=>({number:1,rounds:[],funds:550,morale:65,fitness:100,facilities:{training:0,medical:0},titles:0,seed});
export function fixtureDifficulty(state:Career,round:number){
  let hash=(state.seed??0x2026)^Math.imul(state.number,0x9e3779b9)^Math.imul(round+1,0x7feb352d);
  hash=Math.imul(hash^(hash>>>16),0x846ca68b);hash=Math.imul(hash^(hash>>>15),0x7feb352d);
  const roll=((hash^(hash>>>16))>>>0)/0x100000000;
  const weights=round<2?[.5,.9,1]:round<4?[.15,.60,.95]:[.05,.25,.75];
  const tier=weights.findIndex(limit=>roll<limit);
  return tier<0?4:tier+1;
}
export const matchCredit=(score:Score)=>score[0]>score[1]?230:score[0]===score[1]?150:100;
const limit=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export function advanceCareer(state:Career,number:number,round:number,teamScore:Score):Career{
  if(state.number!==number||state.rounds.length!==round||!calendar[round])return state;
  const [fixture,other]=calendar[round];
  const score:Score=fixture.home===0?teamScore:[teamScore[1],teamScore[0]];
  const mix=(number*97+(round+1)*37)*29;
  const rounds=[...state.rounds,[{...fixture,score},{...other,score:[(mix>>>4)%4,(mix>>>8)%4] as Score}]];
  const morale=limit(state.morale+(teamScore[0]>teamScore[1]?7:teamScore[0]===teamScore[1]?1:-5)+state.facilities.training,40,100);
  const fitness=limit(state.fitness-7+state.facilities.medical*3,70,100);
  const next={...state,rounds,morale,fitness,funds:state.funds+matchCredit(teamScore)};
  if(rounds.length===calendar.length&&leagueTable(next)[0].id===0)next.titles++;
  return next;
}
export function upgradeFacility(state:Career,facility:Facility):Career{
  const level=state.facilities[facility],cost=facilityCosts[level];
  if(cost===undefined||state.funds<cost)return state;
  return {...state,funds:state.funds-cost,facilities:{...state.facilities,[facility]:level+1},
    fitness:facility==='medical'?Math.min(100,state.fitness+4):state.fitness};
}
export function nextCampaign(state:Career):Career{
  if(state.rounds.length!==calendar.length)return state;
  return {...state,number:state.number+1,rounds:[],fitness:100,morale:Math.max(65,state.morale)};
}
export function leagueTable(state:Career){
  const stats=clubs.map((club,id)=>({id,club,played:0,won:0,drawn:0,lost:0,for:0,against:0,difference:0,points:0}));
  for(const games of state.rounds)for(const {home,away,score:[h,a]} of games){
    for(const [id,goals,allowed] of [[home,h,a],[away,a,h]]){
      const row=stats[id];row.played++;row.for+=goals;row.against+=allowed;row.difference+=goals-allowed;
      if(goals>allowed){row.won++;row.points+=3;}else if(goals===allowed){row.drawn++;row.points++;}else row.lost++;
    }
  }
  return stats.sort((a,b)=>b.points-a.points||b.difference-a.difference||b.for-a.for||a.id-b.id);
}
export function careerForm(state:Career){
  return state.rounds.map(([{home,score}])=>{
    const [a,b]=home===0?score:[score[1],score[0]];
    return a>b?'W':a===b?'D':'L';
  });
}
