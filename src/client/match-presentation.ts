import {FIELD,getClub} from '../shared/match.ts';
import type {MatchEvent,Snapshot} from '../shared/match.ts';
import {restartName} from '../shared/match-rules.ts';
import type {OffsideReview} from '../shared/match-rules.ts';
import {shootoutGoals} from '../shared/shootout.ts';
import {byId} from '../shared/roster.ts';
import {showcase} from './appearance.ts';
import {esc} from './ui.ts';

const team=(s:Snapshot,id:0|1)=>getClub(s.config,id).name;
export function decisionMarkup(event:MatchEvent,s:Snapshot){
  const result=event.decision!;
  const last=result.lastTouch===undefined?'':'Last touch · '+team(s,result.lastTouch);
  const next=result.restart?team(s,result.restart.side)+' · '+restartName(result.restart.kind):'';
  const card=event.type==='Yellow card'||event.type==='Red card';
  const title=event.type==='Throw-in'?'Ball out':event.type==='Offside'?'Offside':result.restart?restartName(result.restart.kind):event.type;
  const portrait=card&&event.card?showcase[event.card]?.portrait:undefined;
  return `<span class="ref-signal ${card?(event.type==='Red card'?'is-red':'is-yellow'):''}">${portrait?`<img src="${esc(portrait)}" alt="">`:''}</span>
    <div><strong>${esc(title)}</strong>${last||event.player?`<small>${esc(last||[event.number,event.player].filter(Boolean).join(' · '))}</small>`:''}
    <p>${esc(result.reason)}</p>${next?`<b>${esc(next)}</b>`:''}</div>`;
}

export function offsideDiagram(review:OffsideReview){
  const plot=(v:{x:number;y:number})=>[Math.round((review.direction===1?v.x:FIELD.w-v.x)/3.5),Math.round(v.y/5+8)];
  const [ax,ay]=plot(review.attacker),[dx,dy]=plot(review.opponent),[bx,by]=plot(review.ball);
  const [line]=plot({x:review.line,y:0});
  return `<svg class="offside-diagram" viewBox="0 0 360 180" role="img" aria-label="Pitch at the moment of the teammate’s touch. ${(review.attacker.x-review.line)*review.direction>0?'The attacker is ahead of the offside line.':'The attacker is onside.'}">
    <rect x="1" y="1" width="358" height="178" rx="3" fill="#236548" stroke="#c6e2ba"/>
    <path d="M180 1v178M359 40h-47v100h47" stroke="#b3cda1" fill="none"/>
    <circle cx="180" cy="90" r="24" fill="none" stroke="#b3cda1"/>
    <path d="M${line} 1v178" stroke="#ffd978" stroke-width="2" stroke-dasharray="4 4"/>
    <circle cx="${dx}" cy="${dy}" r="5" fill="#f7a1b2" stroke="#173146"/>
    <circle cx="${ax}" cy="${ay}" r="6" fill="#79ddff" stroke="#152239" stroke-width="2"/>
    <circle cx="${bx}" cy="${by}" r="3.5" fill="#fff7df" stroke="#152239"/>
  </svg><div class="rule-legend"><span>● Attacker</span><span>● Second-last opponent</span><span>● Ball</span><span>┆ Offside line</span></div>`;
}

const shown=new Set(['Goal','Offside','Indirect free kick','Free kick','Penalty','Penalty taken','Penalty scored','Penalty saved','Penalty missed','Yellow card','Red card',
  'Throw-in','Goal kick','Corner','Half-time','Extra time','Extra-time interval','Full-time','Shootout victory','Save','Advantage','Woodwork','Substitution']);
export function matchTimeline(s:Snapshot){
  const items=s.events.filter(event=>shown.has(event.type));
  return `<div class="final-score"><span>${esc(team(s,0))}</span><strong>${s.score.join(' : ')}</strong><span>${esc(team(s,1))}</span></div>
    ${items.length?`<ol class="match-events">${items.map(event=>`<li><time>${event.minute??'–'}′</time>
      <div><strong>${esc(event.type)}</strong><small>${esc([team(s,event.team),event.player].filter(Boolean).join(' · '))}</small>
      ${event.decision?.reason||event.type==='Substitution'&&event.detail?`<p>${esc(event.decision?.reason??event.detail)}</p>`:''}
      ${event.decision?.review?`<details><summary>View the moment of the pass</summary>${offsideDiagram(event.decision.review)}</details>`:''}</div>
    </li>`).join('')}</ol>`:'<p>The match timeline is empty.</p>'}`;
}

export function shootoutBoard(s:Snapshot,side:0|1){
  const series=s.shootout;
  if(!series)return '';
  const label={goal:'Scored',saved:'Saved',missed:'Missed'};
  const taker=series.taker!==undefined?byId.get(s.players[series.taker]?.card):undefined;
  const notes=series.winner!==undefined?team(s,series.winner)+' wins':series.turn===side?'You are taking the penalty':'You are controlling the goalkeeper';
  return `<div class="shootout-card"><div class="shootout-title">Penalty shootout</div>
    ${series.results.map((results,i)=>`<div class="shootout-row"><b>${esc(getClub(s.config,i as 0|1).short)}</b><strong>${shootoutGoals(results)}</strong>
    <div>${Array.from({length:Math.max(5,results.length)},(_,index)=>{const outcome=results[index];return `<span class="${outcome??'waiting'}" aria-label="${outcome?label[outcome]:'Remaining'}" title="${outcome?label[outcome]:'Remaining'}">${outcome==='goal'?'✓':outcome==='saved'?'S':outcome==='missed'?'×':'–'}</span>`;}).join('')}</div></div>`).join('')}
    <small>${esc(notes)}${taker&&series.winner===undefined?' · '+esc(taker.number+' '+taker.name):''}</small></div>`;
}
