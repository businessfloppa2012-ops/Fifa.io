import {bindingLabel} from './input.ts';
import type {Bindings} from './input.ts';
import {btn,esc,icon,section} from './ui.ts';
import {offsideDiagram} from './match-presentation.ts';

const ifab='https://www.theifab.com/laws/latest/';
const lessons=[
  ['Movement','game','Find a passing lane. Use the joystick on touch or the left stick on a controller.','practice'],
  ['Shooting','target','Hold shoot to charge. Release before full power for extra control.','practice'],
  ['Skill moves','bolt','Use your assigned skill keys or swipe Sprint & Skill. Advanced moves require the appropriate skill rating.','practice'],
  ['Offside','signal','A player can stand in an offside position. Play stops once they become involved after a teammate plays the ball.','academy-demo:offside'],
  ['Penalties','target','Aim, charge and strike. On defense, move along the goal line and time your dive.','academy:penalty'],
  ['Free kicks','target','The attacking team can pass, cross or shoot. An indirect kick needs a second touch before a goal.','academy:free-kick'],
  ['Defending','squad','Jockey to hold your shape, use the standing tackle in reach and slide only when you can reach the ball cleanly.','practice'],
  ['Football rules','cards','Learn the restart after the entire ball crosses a line. Use the decision selector below.','academy-demo:decisions'],
] as const;
const previews=[
  ['Ball out','The whole ball crossed the touchline.','Opponents of the last player to touch it take a throw-in.'],
  ['Corner kick','A defender touched it last before the ball crossed their own goal line outside the goal.','The attacking team takes a corner.'],
  ['Goal kick','An attacker touched it last before the ball crossed the goal line outside the goal.','The defending team takes a goal kick.'],
  ['Offside','An attacker became involved after being ahead of the ball and the second-last opponent at a teammate’s touch.','The defending team takes an indirect free kick.'],
  ['Yellow card','The referee cautioned a player for a reckless challenge.','A second caution in the same match results in dismissal.'],
  ['Red card','The player was dismissed.','Their team plays with fewer players.'],
  ['Penalty','The defending team committed a direct-free-kick offence in its own penalty area.','The attacking team takes a penalty from the mark.'],
] as const;
export function academyView(keys:Bindings){
  const key=(name:keyof Bindings)=>bindingLabel(keys[name]);
  return section('Football Academy','Learn why play stops and practise the restart.',btn('Guided practice','welcome','primary','play'))+`<div class="academy-grid">${lessons.map(([title,symbol,desc,action])=>`<article class="panel academy-lesson">${icon(symbol,23)}<h2>${title}</h2><p>${desc}</p>${btn(action==='practice'?'Open Practice Arena':action.startsWith('academy-demo:')?'Open demonstration':'Practise',action)}</article>`).join('')}</div>
  <section class="panel academy-demo" id="academy-offside"><h2>Time the pass</h2><p>Move the attacker at the moment of the teammate’s touch. The diagram assumes the attacker then plays the ball.</p>
  <label>Attacker’s position <input type="range" min="450" max="1000" value="810" aria-label="Attacker position at the pass" data-academy-line></label>
  <div data-academy-review>${academyOffside(810)}</div>
  <a href="${ifab}offside/" target="_blank" rel="noopener">IFAB Law 11</a></section>
  <section class="panel academy-demo" id="academy-decisions"><h2>Referee decisions</h2><label>Decision <select data-academy-decision aria-label="Decision">${previews.map(([title],i)=>`<option value="${i}">${title}</option>`).join('')}</select></label>
  <div data-academy-preview>${academyDecision(0)}</div><div class="row">${btn('Defend a penalty','academy:penalty-defense')}${btn('Practise a corner','academy:corner')}${btn('Practise a throw-in','academy:throw-in')}${btn('Play a penalty shootout','shootout','primary')}</div>
  <p>Move with ${key('up')}${key('left')}${key('down')}${key('right')}. ${key('shot')} shoots and ${key('pass')} passes. Touch and gamepad controls also work in the drills.</p>
  <a href="${ifab}" target="_blank" rel="noopener">IFAB Laws of the Game</a></section>`;
}
export function academyOffside(x:number){
  const review={tick:0,direction:1 as const,line:748,opponent:{x:748,y:433},ball:{x:630,y:330},attacker:{x,y:393}};
  return `${offsideDiagram(review)}<output>${x>748?'Offside if the attacker now plays the ball.':'Onside. Level with or behind the line is legal.'}</output>`;
}
export function academyDecision(i:number){
  const [title,reason,next]=previews[i]??previews[0];
  return `<div class="academy-call"><strong>${esc(title)}</strong><p>${esc(reason)}</p><b>${esc(next)}</b></div>`;
}
