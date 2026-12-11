import {shape} from '../shared/match.ts';
import {byId,formations} from '../shared/roster.ts';
import type {Profile} from '../shared/economy.ts';
import {benchSize,blankPlan,roleLabels,substitutionLimit,substitutionWindows,teamSetup} from '../shared/team.ts';
import type {MatchTeamView} from '../shared/team.ts';
import type {Side,Snapshot} from '../shared/match.ts';
import {btn,esc,field,option,section} from './ui.ts';

export const teamPages=['plans','bench','roles'] as const;
export type TeamPage=typeof teamPages[number];

export function editTeamView(profile:Profile,page:TeamPage,index:number){
  const {squad,inventory}=profile,team=teamSetup(profile.team,squad.ids,inventory);
  const title=section('Team management','Set your matchday bench, Game Plans and set-piece takers.',btn('Back to My Team','nav:squad'),'team-heading');
  const tools=`<div class="team-tabs" aria-label="Team management pages">${['Game Plans','Bench','Player roles'].map((label,i)=>
    `<button class="btn ${teamPages[i]===page?'primary':'secondary'}" data-act="team-page:${teamPages[i]}" aria-pressed="${teamPages[i]===page}">${label}</button>`).join('')}</div>`;
  if(page==='bench'){
    const active=squad.ids.map(id=>byId.get(id)?.playerId);
    const choices=Object.keys(inventory).flatMap(id=>{
      const card=byId.get(id);
      return card&&!active.includes(card.playerId)?[card]:[];
    }).sort((a,b)=>Number(team.bench.includes(b.id))-Number(team.bench.includes(a.id))||b.overall-a.overall);
    return title+tools+`<form class="panel team-panel" data-form="team-bench">
      <h2>Matchday bench</h2><p>Pick up to ${benchSize} reserves. Only these players can come on during a match.</p>
      <div class="bench-choices">${choices.map(card=>`<label class="team-choice">
        <input type="checkbox" name="reserve" value="${card.id}" ${team.bench.includes(card.id)?'checked':''}>
        <strong>${esc(card.name)}</strong><span>${card.position} · ${card.overall} OVR</span></label>`).join('')||'<p>Your club has no available reserves.</p>'}</div>
      <button class="btn primary" type="submit">Save bench</button></form>`;
  }
  if(page==='roles')return title+tools+`<form class="panel team-panel" data-form="team-roles"><h2>Set-piece takers and captain</h2>
    <p>The match chooses an eligible taker automatically if your selected player is off the pitch.</p><div class="form-grid">
      ${Object.entries(roleLabels).map(([key,label])=>field(label,`<select name="${key}" aria-label="${label}">
        ${option('','Automatic',team.roles[key as keyof typeof roleLabels]??'')}${squad.ids.map((id,i)=>{
          const c=byId.get(id);
          if(!c||key!=='captain'&&i===0)return '';
          return option(id,`${c.name} · ${key==='penalty'?`SHO ${c.attributes.SHO}`:key==='captain'?c.position:`PAS ${c.attributes.PAS}`}`,team.roles[key as keyof typeof roleLabels]??'');
        }).join('')}</select>`)).join('')}</div><button class="btn primary" type="submit">Save roles</button></form>`;
  const p=team.plans[index]??blankPlan(squad.formation,index);
  const listed=(key:string,labels:string[],selected:number,offset=1)=>`<select name="${key}">${labels.map((label,i)=>option(i-offset,label,selected)).join('')}</select>`;
  return title+tools+`<div class="gameplan-layout"><form class="panel team-panel" data-form="game-plan" data-slot="${index}">
    <h2>Game Plans</h2><p>Save up to three plans and apply them from the Team button during a match.</p>
    <div class="team-tabs" aria-label="Plan slots">${team.plans.map((plan,i)=>
      `<button type="button" class="btn ${i===index?'primary':'secondary'}" data-act="plan-slot:${i}" aria-pressed="${i===index}">${esc(plan?.name??'Slot '+(i+1))}</button>`).join('')}</div>
    <div class="form-grid">${field('Plan name',`<input name="planName" maxlength="24" value="${esc(p.name)}" required>`)}
      ${field('Formation',`<select data-plan-formation name="formation" aria-label="Game Plan formation">${Object.keys(formations).map(f=>option(f,f,p.formation)).join('')}</select>`)}
      ${field('Mentality',listed('mentality',['Ultra Defensive','Defensive','Balanced','Attacking','Ultra Attacking'],p.mentality,2))}
      ${field('Width',listed('width',['Narrow','Standard','Wide'],p.width))}
      ${field('Defensive line',listed('depth',['Deep','Standard','High'],p.depth))}
      ${field('Pressing',listed('press',['Conserve','Balanced','Aggressive'],p.press))}
      ${field('Build-up',listed('tempo',['Patient','Balanced','Direct'],p.tempo))}
    </div><p>A high line leaves space behind. An aggressive press commits players sooner and uses more sprint stamina.</p>
    <div class="row"><button class="btn primary" type="submit">Save Game Plan</button>
    ${team.plans[index]?`<button class="btn secondary" type="button" data-act="plan-remove:${index}">Remove plan</button>`:''}</div></form>
    <div class="panel team-panel"><h2>Formation preview</h2><div class="pitch-box gameplan-preview" data-plan-preview>${planPitch(p.formation)}</div></div></div>`;
}
export function planPitch(formation:Profile['squad']['formation']){
  return `<div class="pitch-line"></div><div class="pitch-circle"></div>${shape(formation).map((p,i)=>
    `<span style="--sx:${9+p.y*82}%;--sy:${92-p.x*95}%">${formations[formation][i]}</span>`).join('')}`;
}

export function matchTeamPanel(snapshot:Snapshot,side:Side,team:MatchTeamView,message:string){
  const name=(id:string)=>byId.get(id)?.name??id;
  const safe=team.pending.length+team.used<substitutionLimit;
  const waiting=new Set(team.pending.map(p=>p.incoming));
  const reserves=team.bench.map(id=>byId.get(id)).filter(card=>card&&!waiting.has(card.id));
  const players=snapshot.players.filter(p=>p.team===side&&!p.out&&!team.pending.some(q=>q.out===p.id)&&
    reserves.some(c=>(p.role==='GK')===(c?.position==='GK')));
  return `<div class="match-dialog team-match-dialog"><h2>Team management</h2><p>Current formation · <strong>${team.formation}</strong></p>
    <div class="row team-match-plans">${team.plans.map((plan,index)=>plan?
      `<button class="btn ${team.active===index?'primary':'secondary'}" data-game="apply-plan:${index}" aria-pressed="${team.active===index}">${esc(plan.name)} <small>${plan.formation}</small></button>`:'').join('')}
      ${team.active!==null?`<button class="btn" data-game="apply-plan:-1">Restore starting setup</button>`:''}</div>
    <h3>Substitutions</h3><p>${team.used} / ${substitutionLimit} used · ${team.windows} / ${substitutionWindows} windows. Queued changes enter at a stoppage.</p>
    ${team.pending.map(p=>`<p class="pending-sub">${esc(name(p.incoming))} for ${esc(name(snapshot.players[p.out].card))}
      ${btn('Cancel','cancel-sub:'+p.out,'secondary')}</p>`).join('')}
    ${safe&&players.length?`<form class="form-grid" data-match-sub>
      ${field('Replace',`<select name="out" aria-label="Replace">${players.map(p=>`<option value="${p.id}" data-keeper="${p.role==='GK'}">${esc(name(p.card))} · ${p.role} · ${Math.round(p.stamina)}% stamina</option>`).join('')}</select>`)}
      ${field('Bring on',`<select name="in" aria-label="Bring on">${reserves.map(c=>c?`<option value="${c.id}" data-keeper="${c.position==='GK'}">${esc(c.name)} · ${c.position}</option>`:'').join('')}</select>`)}
      <button class="btn primary" type="submit">Queue substitution</button></form>`:'<p>No eligible bench changes available.</p>'}
    <p data-team-feedback role="status">${esc(message)}</p><div class="row">${btn('Back to match','close-team','primary','play')}</div></div>`;
}
