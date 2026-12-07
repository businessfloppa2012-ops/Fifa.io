import {Match} from '../src/shared/match.ts';
import {performance} from 'node:perf_hooks';
import {packState} from '../src/shared/wire.ts';
const count=Number(process.argv[2]??20);
if(!Number.isInteger(count)||count<1||count>100)throw new Error('Use a match count from 1 to 100.');
const matches=Array.from({length:count},(_,i)=>new Match({seconds:300},undefined,[false,false],i+1));
let bytes=0, snapshots=0;
const durations:number[]=[];
for(let tick=0;tick<900;tick++){
  const at=performance.now();
  for(const match of matches){
    match.step();
    if(tick%4===0){bytes+=Buffer.byteLength(JSON.stringify(packState(match.snapshot())));snapshots++;}
  }
  durations.push(performance.now()-at);
}
durations.sort((a,b)=>a-b);
const pct=(p:number)=>Number(durations[Math.floor(p*(durations.length-1))].toFixed(2));
console.log(JSON.stringify({matches:count,ticks:durations.length,p50Ms:pct(.5),p95Ms:pct(.95),p99Ms:pct(.99),
  averageSnapshotBytes:Math.round(bytes/snapshots),estimatedBytesPerSecondPerClient:Math.round(15*bytes/snapshots),rssMiB:Math.round(process.memoryUsage().rss/2**20)},null,2));
