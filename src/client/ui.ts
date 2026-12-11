import {attributes,clubs,rarities,rarityColors} from '../shared/roster.ts';
import {localFeatured,showcase,spotlight} from './appearance.ts';
import type {Card} from '../shared/roster.ts';
import type {Config} from '../shared/match.ts';
import {difficultyNames,gameplayProfiles,matchDurations} from '../shared/tempo.ts';

const paths:Record<string,string>={
 play:'<path d="m8 5 12 7-12 7z"/>', grid:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18m-9-9v18"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>',
 squad:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
 cards:'<rect x="7" y="3" width="12" height="16" rx="2"/><path d="M4 7v12a3 3 0 0 0 3 3h8m-4-13h4m-4 4h4"/>',
 pack:'<path d="m12 3 9 5-9 5-9-5 9-5zM3 8v9l9 5 9-5V8m-9 5v9M7.5 5.5l9 5v4"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 trophy:'<path d="M8 21h8m-4-4v4M7 3h10v8a5 5 0 0 1-10 0V3zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="7"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', chevron:'<path d="m9 6 6 6-6 6"/>',
 coin:'<circle cx="12" cy="12" r="9"/><path d="m12 7 4.5 5-4.5 5-4.5-5z"/>',
 bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>', lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 game:'<path d="M7 6h10c2 0 3.5 2 4 4l1 5c.5 3-2 4-4 2l-3-2H9l-3 2c-2 2-4.5 1-4-2l1-5c.5-2 2-4 4-4zM6 10h5m-2.5-2.5v5m7.5-2.5h.01m2.99 2h.01"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
 shop:'<path d="M5 8h14l2 13H3L5 8zM9 9V6a3 3 0 0 1 6 0v3"/>', shirt:'<path d="m7 4-5 3 3 6 3-1v8h8v-8l3 1 3-6-5-3a5 5 0 0 1-10 0z"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1"/>',
 check:'<path d="m5 12 4 4L19 6"/>', copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
 pause:'<path d="M9 5v14m6-14v14"/>', signal:'<path d="M4 19v-3m5 3v-6m5 6v-9m5 9V5"/>',
 home:'<path d="m3 11 9-8 9 8v9h-6v-6H9v6H3z"/>',
 keyboard:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h1m3 0h1m3 0h1m3 0h1M8 14h8"/>',
};
export function icon(name:string,size=20) {return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]??paths.info}</svg>`;}
export function esc(v:unknown) {return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));}
export const nav = [
 {group:'MATCHDAY',items:[['home','Home','home'],['play','Play','play'],['season','Season','target'],['standings','Standings','trophy'],['online','Online','globe'],['academy','Football Academy','info'],['welcome','Club Kickoff','flag']]},
 {group:'MY CLUB',items:[['squad','My Squad','squad'],['collection','Roster','cards'],['recruit','Recruitment','search'],['club','Front office','settings'],['packs','Packs','pack'],['draft','Draft Hub','cards'],['objectives','Objectives','target'],['shop','Stadiums','shop']]},
 {group:'SYSTEM',items:[['profile','Profile','user'],['leaderboard','Leaderboards','trophy'],['settings','Settings','settings'],['credits','Credits','info']]},
];
export function coins(n:number) {return new Intl.NumberFormat('en-US').format(n);}
export function section(title:string,description:string,action='') {return `<div class="page-head"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;}
export function btn(label:string, action:string, style='secondary',symbol='') {return `<button class="btn ${style}" data-act="${action}">${symbol?icon(symbol,18):''}${label}</button>`;}
export function option(value:string|number,label:string,current:string|number){return `<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;}
export function field(label:string,content:string){return `<label class="field"><span>${label}</span>${content}</label>`;}
export function matchOptions(config:Config,privateRoom=false,locked=false){
  const clubSelect=(side:'home'|'away',id:number)=>locked?`<input value="${esc(clubs[id].name)}" readonly>`:`<select name="${side}">${clubs.map((c,i)=>option(i,c.name,id)).join('')}</select>`;
  return `<div class="form-grid">
  ${field('Home club',clubSelect('home',config.teams[0]))}
  ${field('Away club',clubSelect('away',config.teams[1]))}
  ${field('Rules',`<select name="rules">${option('arcade','Arcade · rebound walls',config.classic?'classic':'arcade')}${option('classic','Classic · stoppages and cards',config.classic?'classic':'arcade')}</select>`)}
  ${field('Match length',`<select name="seconds" aria-label="Match length">${matchDurations.map(n=>option(n,n<60?n+' sec total':n/60+' min total',config.seconds)).join('')}</select>`)}
  ${privateRoom?field('Custom total (seconds)',`<input type="number" name="customSeconds" min="30" max="1200" step="30" placeholder="Optional">`):''}
  ${field('AI difficulty',`<select name="difficulty">${difficultyNames.map((n,i)=>option(i,n,config.difficulty)).join('')}</select>`)}
  ${field('Gameplay',`<select name="gameplay">${Object.keys(gameplayProfiles).map(v=>option(v,v,config.gameplay)).join('')}</select>`)}
  ${field('Stadium',`<select name="stadium">${['Night Park','Sunset Bowl'].map(s=>option(s,s,config.stadium)).join('')}</select>`)}
  ${field('Weather',`<select name="weather">${['Clear','Rain','Snow'].map(s=>option(s,s,config.weather)).join('')}</select>`)}
  ${field('Offside & fouls',`<select name="offsideFouls">${option('both','Both classic rules','both')}${option('offside','Offside only','both')}${option('fouls','Fouls only','both')}${option('none','Neither','both')}</select>`)}
  </div>`;
}

export function playerCard(card:Card,amount=0,small=false) {
  return `<button class="player-card rarity-${card.rarity.toLowerCase()} ${small?'compact':''}" style="--rare:${rarityColors[rarities.indexOf(card.rarity)]}" data-act="card:${card.id}" aria-label="${esc(card.name)} card">
    <div class="player-art"><div class="player-rating"><b>${card.overall}</b><span>${card.position}</span></div>${showcase[card.id]?`<img src="${showcase[card.id].portrait}" alt="" loading="lazy">`:`<canvas data-portrait="${card.look}" width="32" height="32" aria-hidden="true"></canvas>`}${amount>1?`<span class="quantity">×${amount}</span>`:''}</div>
    <div class="player-meta"><span>${card.rarity} · ${esc(card.edition)}</span><strong>${esc(card.name)}</strong><small>${esc(card.club)}</small></div>
    ${small?'':`<div class="player-attributes">${attributes.map(a=>`<span>${a}<b>${card.attributes[a]}</b></span>`).join('')}</div>`}
  </button>`;
}

export function modes(heroOnly?:boolean) {
  const hero=`<section class="hero">
    <div class="hero-art"></div><div class="hero-fade"></div>
    <div class="hero-content"><h1>RETRO<br><em>LEAGUE</em></h1>
    <p>11-a-side football · Club seasons · Online play</p>
    <div class="hero-actions">${btn('Play Kickoff','setup:kickoff','primary','play')}${btn('Online Play','nav:online','glass','globe')}</div></div>
    <div class="hero-caption"><span></span> NIGHT PARK</div>
  </section>`;
  const actions=`<div class="section-line"><h2>Play modes</h2></div>
  <div class="mode-grid play-mode-grid">
    ${mode('season','Season','Take Northstar through a full league season.','trophy','lime','nav:season')}
    ${mode('online','Online','Challenge players or invite a friend.','globe','violet','nav:online')}
    ${mode('practice','Practice Arena','Sharpen your touch, passing and finishing.','target','cyan','practice')}
    ${mode('local','Local Multiplayer','Share the pitch on one device.','game','gold','setup:local')}
    ${localFeatured()?mode('featured','Featured Players','Try the existing practice profiles.','squad','lime','featured'):''}
  </div>
  <div class="section-line"><h2>My club</h2></div>
  <div class="club-grid">
    <button class="club-tile" data-act="nav:squad"><div class="club-symbol lime">${icon('squad',22)}</div><div><b>My Squad</b><small>Set up your starting XI</small></div>${icon('chevron',18)}</button>
    <button class="club-tile" data-act="nav:packs"><div class="club-symbol violet">${icon('pack',22)}</div><div><b>Packs</b><small>Find your next signing</small></div>${icon('chevron',18)}</button>
    <button class="club-tile" data-act="nav:recruit"><div class="club-symbol cyan">${icon('search',22)}</div><div><b>Recruit</b><small>Find a footballer for your squad</small></div>${icon('chevron',18)}</button>
  </div><section class="player-spotlight"><h2>International stars</h2><div class="spotlight-grid">${spotlight.map(c=>{
    return `<button data-act="card:${c.id}" class="spotlight-player"><img loading="lazy" src="${showcase[c.id].body}" alt=""><span>${esc(c.country)} · ${c.number}</span><strong>${esc(c.name)}</strong></button>`;
  }).join('')}</div></section>`;
  return heroOnly===true?hero:heroOnly===false?actions:hero+actions;
}
export function mode(id:string,name:string,details:string,i:string,color:string,action:string){
  return `<button class="mode-card ${color} mode-${id}" data-act="${action}"><div class="mode-lines" aria-hidden="true"></div><span class="mode-icon">${icon(i,24)}</span><span class="mode-name">${name}</span><span class="mode-text">${details}</span><span class="mode-arrow">${icon('arrow',18)}</span></button>`;
}
export function requestId(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&0x0f)|0x40;
  bytes[8]=(bytes[8]&0x3f)|0x80;
  const hex=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
