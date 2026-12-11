import {clubs} from '../shared/roster.ts';
import {careerForm,facilityCosts,fixtureDifficulty,leagueTable,schedule} from '../shared/season.ts';
import {difficultyNames} from '../shared/tempo.ts';
import type {Career,Facility} from '../shared/season.ts';
import {btn,coins,esc,section} from './ui.ts';

export const facilities=[{id:'training',name:'Training ground',description:'Each level adds one point to the post-match morale adjustment.'},
  {id:'medical',name:'Medical centre',description:'Each level recovers three extra fitness points between matches. Upgrading recovers four immediately.'}] as const;

export function badge(id:number){const club=clubs[id];return `<i class="club-badge" style="--stripe:${club.main};--kit-shadow:${club.shade}" aria-hidden="true">${club.short}</i>`;}
export function metrics(c:Career){
  const rank=leagueTable(c).findIndex(row=>row.id===0)+1;
  return `<div class="career-metrics"><div><span>Form</span><strong class="career-form">${careerForm(c).slice(-5).map(letter=>`<i class="form-${letter}">${letter}</i>`).join('')||'—'}</strong></div><div><span>Position</span><strong>${rank} / ${clubs.length}</strong></div><div><span>Morale</span><strong>${c.morale}%</strong><div class="retro-bar"><i style="width:${c.morale}%"></i></div></div><div><span>Fitness</span><strong>${c.fitness}%</strong><div class="retro-bar fitness"><i style="width:${c.fitness}%"></i></div></div></div>`;
}
export function standings(c:Career,embedded=false){
  const table=`<div class="panel table-box career-table">${embedded?'<h2>League standings</h2>':''}<table><thead><tr><th scope="col">#</th><th scope="col">Club</th><th scope="col">P</th><th scope="col">W</th><th scope="col">D</th><th scope="col">L</th><th scope="col">GD</th><th scope="col">PTS</th></tr></thead><tbody>${leagueTable(c).map((row,index)=>`<tr ${row.id===0?'class="career-home"':''}><td>${index+1}</td><th scope="row">${esc(row.club.name)}</th><td>${row.played}</td><td>${row.won}</td><td>${row.drawn}</td><td>${row.lost}</td><td>${row.difference>0?'+':''}${row.difference}</td><td><strong>${row.points}</strong></td></tr>`).join('')}</tbody></table></div>`;
  return embedded?table:section('Standings',`Season ${c.number} · Aurora League`,btn('Back to season','nav:season'))+table;
}
export function nextFixture(c:Career){
  const day=c.rounds.length,fixture=schedule[day];
  if(!fixture)return `<section class="panel next-fixture"><h2>Season complete</h2><p>${leagueTable(c)[0].id===0?'Northstar are champions.':'The final standings are in.'}</p>${btn('Start next season','new-season','primary','play')}</section>`;
  return `<section class="panel next-fixture"><div class="fixture-heading"><span>SEASON ${c.number}</span><strong>MATCHDAY ${day+1} / ${schedule.length}</strong></div><div class="fixture-clubs"><div>${badge(fixture.home)}<strong>${esc(clubs[fixture.home].name)}</strong></div><span>v</span><div>${badge(fixture.away)}<strong>${esc(clubs[fixture.away].name)}</strong></div></div><p>AI difficulty · ${difficultyNames[fixtureDifficulty(c,day)]}</p>${btn('Match preview','setup:season','primary','play')}</section>`;
}
export function seasonView(c:Career){
  const games=schedule.map(({home,away},i)=>{
    const rival=home===0?away:home,result=c.rounds[i]?.[0];
    return `<li class="${i===c.rounds.length?'current':''}"><span>MD ${i+1}</span>${badge(rival)}<strong>${home===0?'H':'A'} · ${clubs[rival].short}</strong><small>${result?result.score.join('–'):i===c.rounds.length?'Next':'Scheduled'}</small></li>`;
  }).join('');
  return section('Season',`Aurora League · Season ${c.number}`,`<div class="row">${btn('Standings','nav:standings')}${btn('Front office','nav:club','secondary','settings')}</div>`)+
    `<ol class="fixture-strip" aria-label="Fixture schedule">${games}</ol><div class="career-layout">${nextFixture(c)}${standings(c,true)}</div>${metrics(c)}`;
}
export function clubView(c:Career,coinsBalance:number|null){
  return section('Front office','Facilities and fitness for your local season.',btn('Season','nav:season','secondary','play'))+
    `<div class="office-balance"><div><span>Season budget</span><strong>${coins(c.funds)}</strong></div><div><span>Club coins</span><strong>${coinsBalance===null?'—':coins(coinsBalance)}</strong></div><div><span>League titles</span><strong>${c.titles}</strong></div></div>${metrics(c)}<div class="office-grid">${facilities.map(facility=>facilityTile(c,facility)).join('')}</div>`;
}
function facilityTile(c:Career,f:{id:Facility;name:string;description:string}){
  const level=c.facilities[f.id],cost=facilityCosts[level];
  return `<section class="panel facility"><h2>${f.name}</h2><p>${f.description}</p><div class="retro-bar" role="meter" aria-label="${f.name} level" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${level}"><i style="width:${level/3*100}%"></i></div><p>Level ${level} / 3</p>${cost===undefined?'':`<button class="btn primary" data-act="facility:${f.id}" ${c.funds<cost?'disabled':''}>Upgrade · ${coins(cost)}</button>`}</section>`;
}
