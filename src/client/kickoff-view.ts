import {byId} from '../shared/roster.ts';
import type {Card} from '../shared/roster.ts';
import type {Profile} from '../shared/economy.ts';
import {draftBucket,draftOdds,draftPools,drawBands,fullKickoff,kickoffState,missionDone,missions,starterCoins} from '../shared/kickoff.ts';
import type {DraftPool} from '../shared/kickoff.ts';
import {btn,coins,esc,icon,playerCard,section} from './ui.ts';

export const lessons=[
  {id:'move',title:'Find space',tip:'Move your footballer ten yards.',drill:'free'},
  {id:'sprint',title:'Break into a sprint',tip:'Hold Sprint while moving to cover more ground.',drill:'free'},
  {id:'pass',title:'Make a pass',tip:'Aim at a teammate and complete a ground pass.',drill:'passing'},
  {id:'goal',title:'Score a goal',tip:'Aim away from the goalkeeper, charge and release.',drill:'shooting'},
] as const;
export type Lesson=typeof lessons[number];
export type AcademyPath='full'|'quick';
export const quickLessons=lessons.filter(lesson=>lesson.id!=='sprint');

export function welcomeView(profile:Profile|null,path:AcademyPath|undefined,step:number,progression:string){
  const begun=profile?.kickoff?.starter===true;
  const track=path==='quick'?quickLessons:lessons;
  const next=track[step];
  return section('Club Kickoff','Build your first team and get ready for matchday.')+progression+`<div class="kickoff-layout">
    <section class="panel kickoff-card"><h2>Training ground</h2><p>Optional practice with temporary players. Your progress saves in this browser.</p>
    <div class="row academy-options">${btn(path==='full'?'Full Academy':'Start Academy','academy-path:full',path==='full'?'primary':'secondary')}
    ${btn('Quick Start','academy-path:quick',path==='quick'?'primary':'secondary')}
    ${profile&&!begun?btn('Skip for now','skip-academy','glass'):''}</div>
    ${path?`<ol class="lesson-list">${track.map((lesson,i)=>`<li class="${i<step?'complete':''}"><span>${i<step?'✓':i+1}</span><div><strong>${lesson.title}</strong><small>${lesson.tip}</small></div>${i<=step?btn(i<step?'Replay':'Start practice','lesson:'+lesson.id,i===step?'primary':'secondary'):''}</li>`).join('')}</ol>
    ${next?'':`<p class="lesson-finished">Training ground complete</p>`}`:''}</section>
    <aside class="panel kickoff-card" id="starter-squad" tabindex="-1"><h2>Starter Squad Pack</h2><p>11 starters, three reserves and ${starterCoins} coins.</p>
    <div class="starter-illustration">${icon('pack',68)}</div>
    ${profile?(begun?btn('View My Squad','nav:squad','primary','shirt'):btn('Open starter pack','starter','primary','pack')):''}
    ${btn('Kickoff Missions','nav:missions','secondary','target')}</aside></div>`;
}

export function missionsView(profile:Profile|null,progression:string){
  const done=missions.map(m=>profile&&missionDone(m.id,profile));
  const cleared=done.filter(Boolean).length, next=done.findIndex(value=>!value);
  const state=profile?.kickoff;
  const chapter=profile?.claims.includes('kickoff-chapter');
  const weekly=state?.weeklyMatches??0;
  return section('Kickoff Missions','Earn coins and vouchers as your club develops.')+progression+`<div class="kickoff-layout">
    <section class="panel kickoff-card"><div class="mission-steps" aria-label="Kickoff mission shortcuts">${missions.map((m,i)=>
      `<button class="${done[i]?'complete':''}" data-act="mission-step:${m.id}" aria-label="${esc(m.title)}" ${i===next?'aria-current="step"':''}>${done[i]?'✓':i+1}</button>`).join('')}</div>
    <ol class="lesson-list mission-list">${missions.map((m,i)=>{
      const claimed=profile?.claims.includes(m.id)||done[i]&&!m.amount;
      return `<li class="${done[i]?'complete':''}" id="${m.id}"><span aria-hidden="true">${done[i]?'✓':i+1}</span>
      <div><strong>${m.title}</strong><small>${m.tip}</small></div>
      <div class="mission-action">${m.amount?`<small class="mission-reward">+${m.amount} coins${m.id==='kickoff-match'?' + 1 voucher':''}</small>`:''}
      ${claimed?'<span>Claimed</span>':done[i]?btn('Claim','kickoff-claim:'+m.id,'primary'):btn('Go',m.go)}</div></li>`;
    }).join('')}</ol></section>
    <aside class="kickoff-summary">
      <section class="panel kickoff-card"><h2>Chapter reward</h2><p>500 coins + 1 Draft Voucher</p>
        <progress max="${missions.length}" value="${cleared}">${cleared} / ${missions.length}</progress>
        <small>${cleared} / ${missions.length} complete</small>
        ${chapter?'<strong>Claimed</strong>':profile&&fullKickoff(profile)?btn('Claim chapter reward','kickoff-claim:kickoff-chapter','primary'):''}</section>
      <section class="panel kickoff-card"><h2>Weekly voucher</h2>
        <p>Complete three eligible matches of at least four minutes each. Resets Mondays at 00:00 UTC.</p>
        <progress max="3" value="${Math.min(3,weekly)}"></progress><small>${Math.min(3,weekly)} / 3 complete</small>
        ${state?.weeklyClaimed?'<strong>Claimed</strong>':weekly>=3?btn('Claim weekly voucher','kickoff-claim:kickoff-weekly','primary'):btn('Play for Club','setup:solo')}</section>
    </aside></div>`;
}

export function draftView(pool:DraftPool,profile:Profile|null,progression:string){
  const selection=draftPools.find(entry=>entry.id===pool)!;
  const state=profile?.kickoff??kickoffState();
  const odds=draftOdds(state.guarantees);
  return section('Draft Hub','Use vouchers earned in Kickoff Missions.')+progression+`<div class="draft-layout">
    <nav class="panel draft-nav" aria-label="Draft pools">${draftPools.map(p=>`<button class="btn ${p.id===pool?'primary':'secondary'}" data-act="draft-pool:${p.id}" aria-pressed="${p.id===pool}">${p.name}</button>`).join('')}</nav>
    <section class="panel draft-stage"><div class="draft-header"><div><h2>${selection.name}</h2><p>${selection.description}</p></div><b>${state.vouchers} ${state.vouchers===1?'voucher':'vouchers'}</b></div>
    <div class="draft-bands">${[4,3,2].map(band=>{
      const bucket=draftBucket(pool,band),name=drawBands[band].name;
      const preview=bucket.find(c=>c.art)??bucket[0], chance=odds[band-2];
      return `<article class="draft-band"><header><strong>${name}</strong><b>${chance}%</b></header>
        ${playerCard(preview,0,true)}
        <details><summary>${bucket.length} possible cards</summary>
          <ul>${bucket.map(c=>`<li>${esc(c.name)} <span>${c.position} · ${c.overall}</span></li>`).join('')}</ul>
        </details></article>`;
    }).join('')}</div>
    <div class="draft-guarantees">${[['Epic or better',state.guarantees.withoutEpic,5],['Legendary',state.guarantees.withoutLegendary,20]].map(([label,progress,total])=>
      `<div><small>${label} · ${Number(progress)+1} / ${total} until guaranteed draw at ${total}</small><progress max="${total}" value="${progress}"></progress></div>`).join('')}</div>
    <p>Guarantees carry across these three pools. A qualifying pull resets its counter.</p>
    <div class="row">${state.vouchers?btn('Draft · 1 voucher','confirm-draft:'+pool,'primary','cards'):btn('Earn a voucher','nav:missions','primary','target')}</div>
    </section></div>${openingHistory(profile,'draft')}`;
}
export function openingHistory(profile:Profile|null,kind:'draft'|'pack'){
  const entries=profile?.kickoff?.openings.filter(o=>kind==='pack'?o.kind!=='draft':o.kind==='draft')??[];
  if(!entries.length)return '';
  return `<details class="panel opening-history"><summary>Opening history</summary>${entries.map(opening=>`<div>
    <span>${new Date(opening.date).toLocaleDateString()} · ${opening.cards.length} ${opening.cards.length===1?'card':'cards'}</span>
    ${btn('View cards','opening:'+opening.id)}</div>`).join('')}</details>`;
}
export const cardList=(ids:string[])=>ids.map(id=>byId.get(id)).filter((c):c is Card=>Boolean(c));
