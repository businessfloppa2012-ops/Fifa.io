import '@fontsource-variable/inter';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import './style.css';
import './retro.css';
import './clubhouse.css';
import {io} from 'socket.io-client';
import {defaultConfig,defaultSheet,opponentSheet,shape} from '../shared/match.ts';
import type {Config,PassingAssist,Side} from '../shared/match.ts';
import {unpackState} from '../shared/wire.ts';
import type {WireState} from '../shared/wire.ts';
import {attributes,autoLineup,byId,chemistry,clubs,formations,rarities,roster,starter,tactics} from '../shared/roster.ts';
import type {Card,Formation,Tactic} from '../shared/roster.ts';
import {featuredCardId,featuredPlayers} from '../shared/featured.ts';
import type {FeaturedPlayer} from '../shared/featured.ts';
import {division,objectives,packById,packs,price} from '../shared/economy.ts';
import type {Profile} from '../shared/economy.ts';
import {Sound} from './audio.ts';
import {academyDecision,academyOffside,academyView} from './academy.ts';
import {playerLabelModes,MatchScreen} from './game.ts';
import type {LocalPresentation,Settings} from './game.ts';
import {bindingLabel,bindingName,bindings,controlsVersion as controlVersion,defaultTouchSkills,migrateBindings} from './input.ts';
import {skillNames,skills} from '../shared/actions.ts';
import type {Skill} from '../shared/actions.ts';
import {cameras,portrait} from './render.ts';
import {meterPositions,trainerModes} from './trainer.ts';
import {btn,coins,esc,field,icon,matchOptions,mode,option,playerCard,requestId,section} from './ui.ts';
import {advanceCareer,careerForm,fixtureDifficulty,initialCareer,matchCredit,nextCampaign,schedule,upgradeFacility} from '../shared/season.ts';
import {difficultyNames} from '../shared/tempo.ts';
import type {Career,Facility} from '../shared/season.ts';
import {badge,clubView,seasonView,standings} from './season-view.ts';
import {localFeatured,showcase,spotlight} from './appearance.ts';
import {inspectSprite,previewSkill,skillPreviewMarkup,spriteInspectorMarkup} from './sprite-inspector.ts';
import {developed,materialCost,materialPreview,rankPreview,ranks,train,trainingCap,trainingLevel,trainingMaterials,trainingPoints,trainings,untrained} from '../shared/development.ts';
import type {Training} from '../shared/development.ts';
import {cardList,draftView,lessons,missionsView,openingHistory,quickLessons,welcomeView} from './kickoff-view.ts';
import type {AcademyPath} from './kickoff-view.ts';
import {draftOdds,draftPools,drawBands,missionDone,missions,ratingBucket,starterCoins} from '../shared/kickoff.ts';
import type {DraftPool} from '../shared/kickoff.ts';
import {playWalkout} from './pack-walkout.ts';
import {browserClaim,browserClaimKickoff,browserConfigureTeam,browserPurchase,browserRank,browserResult,browserSquad,browserStarter,browserTrainMaterials,browserUpgrade,createBrowserClub,readBrowserClub} from './browser-club.ts';
import {editTeamView,planPitch,teamPages} from './team-view.ts';
import type {TeamPage} from './team-view.ts';
import {roleLabels,teamSetup} from '../shared/team.ts';
import type {MatchTeamView} from '../shared/team.ts';

const app=document.querySelector<HTMLElement>('#app')!;
const modal=document.createElement('dialog');
modal.className='modal';document.body.append(modal);
const toaster=document.createElement('div');toaster.className='toast-stack';toaster.setAttribute('aria-live','polite');document.body.append(toaster);
const stored=<T>(key:string,fallback:T):T=>{try{return JSON.parse(localStorage.getItem(key)??'null')??fallback;}catch{return fallback;}};
const defaults:Settings={zoom:100,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,contrast:false,quality:'Auto',playerSize:112,
  volume:45,music:false,aimGuide:true,touch:100,opacity:80,sensitivity:100,fps:60,mobileFps:60,mobileQuality:'Auto',playerLabels:'Nearby',trainer:'Beginner',meter:'HUD',autoPlay:false,
  assist:true,keys:{...bindings},camera:'Broadcast',controlVersion,touchSkills:{...defaultTouchSkills},mirrorTouch:false,swapPadKick:false};
const saved=stored('football-settings',defaults);
const settings={...defaults,...saved,keys:migrateBindings(saved.keys,saved.controlVersion),controlVersion,
  touchSkills:{...defaultTouchSkills,...saved.touchSkills}};
let passing=stored<PassingAssist>('football-passing',settings.assist?'Assisted':'Manual');
let shooting=stored<PassingAssist>('football-shooting',settings.assist?'Assisted':'Manual');
let selectedStadium=stored<Config['stadium']>('football-stadium','Night Park');
let setup:Config={...defaultConfig,stadium:selectedStadium};
let draftPool:DraftPool='open';
let screen=new URL(location.href).searchParams.has('room')?'online':'home';
const destinations=[
  {id:'home',label:'Home',icon:'home',sections:['home']},
  {id:'play',label:'Play',icon:'play',sections:['play','season','standings','online','academy','welcome']},
  {id:'squad',label:'Club',icon:'shirt',sections:['squad','team','collection','stars','club','shop']},
  {id:'missions',label:'Events',icon:'target',sections:['missions','objectives']},
  {id:'packs',label:'Store',icon:'pack',sections:['packs','draft','recruit']},
];
const hubSections=[
  {label:'Club pages',items:[['squad','My Team'],['collection','Players'],['club','Front office'],['shop','Stadiums']]},
  {label:'Event pages',items:[['missions','Kickoff Missions'],['objectives','Objectives']]},
  {label:'Store pages',items:[['packs','Packs'],['draft','Drafts'],['recruit','Recruitment']]},
];
const careerKey='retro-league-career-v1';
const careerSeed=crypto.getRandomValues(new Uint32Array(1))[0];
function careerState(){
  const saved=stored<Career|null>(careerKey,null);
  const career=saved&&Array.isArray(saved.rounds)&&saved.facilities&&Number.isFinite(saved.funds)?saved:initialCareer(careerSeed);
  if(!saved)try{saveCareer(career);}catch{/* The current session can still play. */}
  return career;
}
function saveCareer(career:Career){localStorage.setItem(careerKey,JSON.stringify(career));}
let capabilities={online:false,progression:false,ranked:false,version:'0.1.0'};
let service:'checking'|'up'|'down'='checking';
let profile:Profile|null=null;
let squad={name:'First XI',...defaultSheet,ids:[...starter]};
let game:MatchScreen|undefined;
let teamPage:TeamPage='plans',planSlot=0;
let editSlot=-1;
let compare:string|undefined;
let leaders:{username:string;rating:number;best:number}[]=[];
let leaderError='';
let lobby:{code:string;mode:string;players:{name:string;ready:boolean;connected:boolean;formation:string}[];started:boolean;finished:boolean}|undefined;
let seat:{code:string;side:Side|null;token?:string;mode:string}|undefined;
let queued='';
let returning=false;
let buying=false;
let filter={search:'',position:'',rarity:'',nation:'',league:'',sort:'rating',page:0};
const sound=new Sound();sound.volume=settings.volume/100;
const socket=io({autoConnect:false,transports:['websocket','polling'],timeout:8000});

function setProfile(value:Profile|null,resetSquad=true){
  profile=value;
  if(resetSquad)squad=value?{...value.squad,ids:[...value.squad.ids]}:{name:'First XI',...defaultSheet,ids:[...starter]};
}
function academyKey(){
  return 'retro-league-academy:'+((browserClub()?'local':profile?.username)??'visitor');
}
function academyProgress(){
  const legacy=stored<number>('retro-league-intro-step',0);
  return stored<{path?:AcademyPath;full:number;quick:number}>(academyKey(),{path:legacy>0?'full':undefined,full:legacy,quick:0});
}
function toast(message:string,error=false){
  const n=document.createElement('div');n.className='toast'+(error?' error':'');n.textContent=message;
  toaster.append(n);setTimeout(()=>n.remove(),4300);
}
async function api<T>(path:string,body?:Record<string,unknown>,signal?:AbortSignal):Promise<T>{
  const res=await fetch('/api/'+path,body===undefined?{signal}:{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const payload=await res.json().catch(()=>({error:'Retro League server is unavailable.'}));
  if(!res.ok)throw new Error(payload.error??'Request could not be completed.');
  return payload as T;
}
async function fresh(reset=false){
  const r=await api<{profile:Profile|null}>('me');setProfile(r.profile,reset);
  if(!game && !modal.open)render();
}
const browserClub=()=>service==='up'&&!capabilities.progression;
const mayProgress=()=>Boolean(profile);
const ownedCard=(id:string)=>{
  const card=byId.get(id);
  return card?developed(card,profile?.development[id]):undefined;
};
function onlineEvent(event:string,data:Record<string,unknown>={}){
  return new Promise<Record<string,unknown>>(async(resolve,reject)=>{
    if(!socket.connected){
      const connected=await new Promise<boolean>(done=>{
        const timer=setTimeout(()=>{socket.off('connect',ready);done(false);},9500);
        function ready(){clearTimeout(timer);done(true);}
        socket.once('connect',ready);socket.connect();
      });
      if(!connected)return reject(new Error('Online service is unavailable. Try again shortly.'));
    }
    socket.timeout(9000).emit(event,data,(err:Error|undefined,result:Record<string,unknown>)=>{
      if(err||result?.error)reject(new Error(String(result?.error??'The connection timed out.')));else resolve(result);
    });
  });
}
function forgetSeat(){
  seat=undefined;lobby=undefined;queued='';returning=false;sessionStorage.removeItem('football-seat');
}
socket.on('seat',info=>{
  seat=info;queued='';returning=false;
  if(info.token)sessionStorage.setItem('football-seat',JSON.stringify({code:info.code,token:info.token}));
});
socket.on('lobby',state=>{
  lobby=state;
  game?.connection(state.players.some((p:{connected:boolean})=>!p.connected)&&!state.finished?'Waiting for opponent to reconnect…':'');
  if(!game && screen==='online')render();
});
socket.on('state',(packet:WireState)=>{
  if(!seat)return;
  const state=unpackState(packet);
  if(!game && returning && state.phase==='Full-time')return;
  if(!game){
    const current=seat;
    const name:{[k:string]:string}={private:'Private match',casual:'Casual match',ranked:'Ranked Rivals',solo:'Play for Club'};
    game=new MatchScreen(settings,sound,()=>{
      game=undefined;returning=current.mode==='private'&&Boolean(lobby?.finished);
      if(!returning && current.mode!=='solo')forgetSeat();
      if(current.mode==='solo')forgetSeat();
      navigate(current.mode==='solo'?'play':'online');
    },state.config,undefined,{side:current.side,label:current.side===null?'Spectating':name[current.mode],
      send:input=>{if(socket.connected)socket.emit('input',input);},
      manage:async command=>(await onlineEvent('team-command',{...command})).team as MatchTeamView|null,
      leave:()=>{socket.emit('leave',{});forgetSeat();}});
    sound.play('Kickoff');
  }
  game.update(state);
});
socket.on('disconnect',()=>{
  game?.connection('Reconnecting to the match…');
  if(queued&&!seat){queued='';if(!game)render();}
});
socket.on('connect',()=>{
  const ticket=sessionStorage.getItem('football-seat');
  if(!ticket)return;
  let entry:Record<string,unknown>;
  try{entry=JSON.parse(ticket);}catch{return;}
  void onlineEvent('resume',entry).then(()=>game?.connection('')).catch(e=>{forgetSeat();game?.destroy();game=undefined;toast(e.message,true);render();});
});
socket.on('ended',(message:string)=>{
  const hadRoom=Boolean(seat||queued||game);forgetSeat();
  if(game){game.destroy();game=undefined;}
  if(hadRoom){toast(message);render();}
});
socket.on('recorded',async()=>{
  const previous=profile;
  try{
    await fresh();
    const change=(profile?.xp??0)-(previous?.xp??0),money=(profile?.coins??0)-(previous?.coins??0);
    game?.rewards(change>0?'Club reward · +'+money+' coins · +'+change+' XP':'This match did not meet the activity requirement for rewards.');
  }catch{game?.rewards('Check match history for your reward.');}
});
socket.on('record-failed',()=>game?.rewards('The server could not save this result.'));
setInterval(()=>{
  if(!game||!socket.connected||!seat)return;
  const start=performance.now();
  socket.timeout(3000).emit('ping-time',{},(err:Error|undefined)=>{if(!err)game?.latency(performance.now()-start);});
},3500);

function hydrate(){
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-portrait]').forEach(el=>portrait(el,Number(el.dataset.portrait)));
}
function render(){
  if(!game)sound.menu(settings.music);
  document.body.classList.toggle('reduced',!settings.motion);
  document.body.classList.toggle('contrast',settings.contrast);
  const name=profile&&(browserClub()?'Local Club':profile.guest?'Guest Club':profile.username)||'Guest';
  const hub=hubSections.find(section=>section.items.some(([id])=>id===screen));
  const rating=squad.ids.length===11&&profile?Math.round(squad.ids.reduce((sum,id)=>sum+(ownedCard(id)?.overall??0),0)/11):0;
  app.innerHTML=`<div class="shell">
    <header class="topbar">
      <div class="clubhouse-brand"><strong>RETRO LEAGUE</strong><small>${profile?'My Club'+(rating?' · '+rating+' OVR':''):'Clubhouse'}</small></div>
      <div class="account-bar"><button class="wallet" data-act="nav:packs" aria-label="Club coins">${icon('coin',16)}<strong>${profile?coins(profile.coins):'—'}</strong></button><button class="wallet voucher-wallet" data-act="nav:draft" aria-label="Draft vouchers">${icon('cards',16)}<strong>${profile?.kickoff?.vouchers??0}</strong></button><button class="wallet rank-wallet" data-act="resources" aria-label="Rank Points">${icon('bolt',15)}<strong>${profile?.rankPoints??0}</strong></button>
      <button class="icon-btn club-avatar" aria-label="${esc(name+(profile?' Level '+(1+Math.floor(profile.xp/350)):' Club profile'))}" data-act="nav:profile">${icon('user',18)}</button><button class="icon-btn club-gear" data-act="settings" aria-label="Settings">${icon('settings',18)}</button></div>
    </header>
    <main class="content" id="content">${hub?`<nav class="hub-nav" aria-label="${hub.label}">${hub.items.map(([id,title])=>
      `<button class="btn ${screen===id?'primary':'secondary'}" data-act="nav:${id}" ${screen===id?'aria-current="page"':''}>${title}</button>`).join('')}</nav>`:''}${view()}</main>
    <nav class="clubhouse-nav" aria-label="Clubhouse tabs">${destinations.map(tab=>
      `<button data-act="nav:${tab.id}" ${tab.sections.includes(screen)?'aria-current="page"':''}>${icon(tab.icon,18)}<span>${tab.label}</span></button>`).join('')}</nav>
  </div>`;
  hydrate();
}
function navigate(to:string){
  if(to!==screen)filter={search:'',position:'',rarity:'',nation:'',league:'',sort:'rating',page:0};
  screen=to;render();window.scrollTo({top:0,behavior:'instant'});
  if(to==='leaderboard'&&capabilities.progression)void loadLeaders();
}
function callout(title:string,text:string,action=''){
  return `<div class="callout"><div class="mode-icon">${icon('shirt',21)}</div><div><strong>${title}</strong><p>${text}</p></div>${action}</div>`;
}
function progression(){
  if(mayProgress())return profile&&!profile.kickoff?.starter?callout('Your club is ready to sign players','Open the free Starter Squad Pack to unlock club matches.',btn('Club Kickoff','welcome','primary','pack')):'';
  if(browserClub())return callout('Start a local club','Packs, squads and footballer training save in this browser.',btn('Create local club','guest','primary','shirt'));
  if(!capabilities.progression)return callout('Club service unavailable','Kickoff and Practice Arena are available.');
  return callout('Start your club','Create a free guest club and claim a Starter Squad Pack.',btn('Create guest club','guest','primary','shirt'));
}
function view():string{
  switch(screen){
    case 'home':return homeView();
    case 'play':return playView();
    case 'season':return seasonView(careerState());
    case 'standings':return standings(careerState());
    case 'club':return clubView(careerState(),profile?.coins??null);
    case 'online':return onlineView();
    case 'squad':return squadView();
    case 'team':return profile?.squad.ids.length===11?editTeamView(profile,teamPage,planSlot):squadView();
    case 'collection':return collectionView(false);
    case 'stars':return section('International stars','Inspect players or practise with them.',btn('Back to Players','nav:collection'))+
      `<div class="spotlight-grid">${spotlight.map(card=>`<button data-act="card:${card.id}" class="spotlight-player">
        <img loading="lazy" src="${showcase[card.id].body}" alt=""><span>${esc(card.country)} · ${card.number}</span><strong>${esc(card.name)}</strong></button>`).join('')}</div>`;
    case 'recruit':return collectionView(true);
    case 'packs':return packView();
    case 'objectives':return objectiveView();
    case 'missions':return missionsView(profile,progression());
    case 'draft':return draftView(draftPool,profile,progression());
    case 'welcome':{
      const {path,full,quick}=academyProgress();
      return welcomeView(profile,path,path==='quick'?quick:full,profile?'':progression());
    }
    case 'leaderboard':return leaderboardView();
    case 'profile':return profileView();
    case 'academy':return academyView(settings.keys);
    case 'shop':return shopView();
    case 'credits':return section('Credits','An independent football game.')+`<article class="panel prose"><h2>Retro League</h2><p>Created and owned by Ryan Edwards.</p><h3>Artwork and audio</h3><p>Original fictional clubs, generated showcase artwork, individually drawn animation frames and synthesized game sound.</p><h3>Technology</h3><p>Canvas 2D, TypeScript, Vite, Express, Socket.IO and libSQL. Inter and Pixelify Sans use the SIL Open Font License.</p></article>`;
    default:return playView();
  }
}
function homeView(){
  const c=careerState(),day=c.rounds.length,fixture=schedule[day],started=profile?.kickoff?.starter===true;
  const rival=fixture&&clubs[fixture.home===0?fixture.away:fixture.home];
  const done=profile?missions.filter(mission=>missionDone(mission.id,profile!)).length:0;
  return `<div class="home-choices"><section class="panel home-fixture"><div>
    <span class="eyebrow">${started?`Season ${String(c.number).padStart(2,'0')}${fixture?' · Match '+String(day+1).padStart(2,'0'):''}`:'Club Kickoff'}</span>
    <h1>${started?fixture?'Play next match':'Season complete':'Start your club'}</h1>
    <p>${started?rival?esc(rival.name)+' · '+difficultyNames[fixtureDifficulty(c,day)]:'The final standings are ready.':'Claim a starter squad and get ready for your first match.'}</p>
    ${btn(started?(fixture?'Continue':'View season'):'Get started',started?(fixture?'setup:season':'nav:season'):'welcome','primary')}
    </div><img alt="" src="${showcase[starter[9]]?.body??''}"></section>
    <div class="home-secondary">${mode('team','My Team','Manage your squad','shirt','cyan','nav:squad')}
    ${mode('store','Store','Packs and drafts','pack','violet','nav:packs')}</div></div>
    <button class="home-progress" data-act="nav:missions"><span>Kickoff Missions</span><progress value="${done}" max="${missions.length}"></progress><span>${done} / ${missions.length}</span></button>`;
}
function playView(){
  return section('Play','Choose how you want to play.')+`<div class="mode-grid play-mode-grid">
    ${mode('quick','Quick Match','Play a match with the teams and rules you choose.','play','cyan','setup:kickoff')}
    ${mode('season','Season','Play the Aurora League schedule.','trophy','lime','nav:season')}
    ${profile?mode('solo','Play for Club','Earn coins and training XP with your starting eleven.','shirt','gold','setup:solo'):''}
    ${capabilities.online?mode('online','Online Play','Find a casual opponent or invite a friend.','globe','violet','nav:online'):''}
    ${mode('academy','Football Academy','Learn controls, skills and football rules.','target','gold','nav:academy')}
    ${mode('practice','Practice Arena','Work on passing, shooting and set pieces.','target','cyan','practice')}
    ${mode('local','Local Multiplayer','Share the pitch on one device.','game','violet','setup:local')}
    ${mode('shootout','Penalty Shootout','Take penalties and play in goal.','target','gold','shootout')}
    ${localFeatured()?mode('featured','Featured Players','Practice with illustrated footballers.','star','cyan','featured'):''}</div>`;
}
function onlineView(){
  const invite=new URL(location.href).searchParams.get('room')??'';
  const code=lobby?.code??'';
  return section('Online Play','Find an opponent or share a private pitch.',`<div class="status ${service}"><i></i> ${service==='up'?'Service online':service==='down'?'Service unavailable':'Connecting'}</div>`)+
  (lobby?`<div class="panel lobby"><span class="eyebrow">PRIVATE ROOM</span><h2>Room ${code}</h2><div class="row">${btn('Copy invite link','invite','secondary','copy')}${btn('Leave room','leave-online','secondary')}</div>
    <div class="lobby-seats">${[0,1].map(i=>{const p=lobby?.players[i];return `<div><span class="avatar">${icon('user',16)}</span><div><strong>${p?esc(p.name):'Open seat'}</strong><small>${p?esc(p.formation):'Invite a friend'}</small></div><span class="seat-status">${p?(p.connected?(p.ready?'Ready':'Waiting'):'Reconnecting'):'Open'}</span></div>`;}).join('')}</div>
    ${seat?.side!==null?btn(lobby.players[seat?.side??0]?.ready?'Unready':lobby.finished?'Ready for rematch':'Ready up','ready-online','primary','check'):''}</div>`:
  queued?`<div class="panel queue"><span class="spinner"></span><h2>Searching for an opponent</h2><p>${esc(queued)}</p>${btn('Cancel search','leave-online')}</div>`:
  `<div class="mode-grid online-grid">
    ${mode('casual','Casual Match','Find an opponent for an unranked match.','globe','cyan','queue:casual')}
    ${capabilities.ranked?mode('ranked','Ranked Rivals','Play Classic rules and climb the divisions.','trophy','violet','queue:ranked'):''}
    ${mode('private','Private Match','Create a room and share the invite code.','lock','lime','setup:private')}
  </div>
  <section class="panel join-box"><div><h2>Join a private room</h2><p>Enter the six-character code from your invite.</p></div><form data-form="join" class="row"><label class="sr-only" for="room-code">Room code</label><input id="room-code" name="code" placeholder="ROOM CODE" value="${esc(invite.slice(0,6))}" required minlength="6" maxlength="6" pattern="[A-Fa-f0-9]{6}" autocomplete="off">
  <button class="btn primary" type="submit">Join room</button><button class="btn secondary" type="submit" name="watch" value="yes">Spectate</button></form></section>`);
}
function squadView(){
  if(squad.ids.length!==11)return section('My Squad','Your starting squad has room for 11 footballers.')+progression();
  const cards=squad.ids.map(id=>ownedCard(id)!);
  const links=chemistry(cards,squad.formation);
  const bench=profile?teamSetup(profile.team,profile.squad.ids,profile.inventory).bench:[];
  return section('My Squad','Choose your starting XI, formation and tactics.',btn('Save squad','save-squad','primary','check'))+progression()+`<div class="squad-layout">
  <div class="panel squad-field"><div class="pitch-box"><div class="pitch-line"></div><div class="pitch-circle"></div>
  ${shape(squad.formation).map((pos,i)=>{const role=formations[squad.formation][i],card=cards[i];
    return `<button class="squad-slot" draggable="true" style="--sx:${9+pos.y*82}%;--sy:${92-pos.x*95}%" data-slot="${i}" data-act="slot:${i}" aria-label="Change ${esc(card.name)}" title="${role} · ${card.position===role?'Natural position':card.secondary.includes(role)?'Secondary position':'Out of position'}"><b>${card.overall}</b><small>${role}</small><span>${esc(card.name.split(' ').slice(-1)[0])}</span></button>`;}).join('')}
  </div></div>
  <aside class="panel squad-tools"><h2>Squad settings</h2><div class="form-grid">
  ${field('Squad name',`<input id="squad-name" maxlength="24" value="${esc(squad.name)}">`)}
  ${field('Formation',`<select id="formation" aria-label="Formation">${Object.keys(formations).map(f=>option(f,f,squad.formation)).join('')}</select>`)}
  ${field('Tactic',`<select id="squad-tactic">${tactics.map(t=>option(t,t,squad.tactic)).join('')}</select>`)}
  </div><div class="squad-metrics"><div><span>Rating</span><strong>${Math.round(cards.reduce((sum,c)=>sum+c.overall,0)/11)}</strong></div><div><span>Chemistry</span><strong>${links.reduce((sum,c)=>sum+c,0)}/33</strong></div></div>
  <p>Each player earns up to three chemistry points for their preferred position, a club link and a shared league or country.</p>
  ${btn('Auto-select XI','auto-squad','secondary','bolt')}
  ${profile?btn('Game Plans and bench','team-page:plans'):''}
  ${starter.every(id=>!profile||profile.inventory[id])?btn('Load International XI','international-squad','secondary','shirt'):''}
  ${mayProgress()?btn('Play for Club','setup:solo','primary','play'):''}
  </aside></div>${profile?`<section class="panel squad-reserves"><h2>Reserves</h2><div>${bench.map(id=>playerCard(ownedCard(id)!,profile?.inventory[id],true)).join('')||'<p>Your matchday bench is empty.</p>'}</div></section>`:''}`;
}
function owned(){return profile?Object.keys(profile.inventory).map(ownedCard).filter((c):c is Card=>!!c):starter.map(id=>byId.get(id)!);}
function collectionView(recruit:boolean){
  return section(recruit?'Recruitment':'Players',recruit?'Sign footballers with earned club coins.':'Browse your footballers and inspect their attributes.',
    recruit?'':btn('International stars','nav:stars','secondary','shirt'))+progression()+`<div class="filters">
    ${field('Search',`<input id="card-search" placeholder="Player or club" value="${esc(filter.search)}">`)}
    ${field('Position',`<select data-filter="position">${option('','All positions',filter.position)}${['GK','CB','FB','CM','WG','ST'].map(x=>option(x,x,filter.position)).join('')}</select>`)}
    ${field('Rarity',`<select data-filter="rarity">${option('','All rarities',filter.rarity)}${rarities.map(x=>option(x,x,filter.rarity)).join('')}</select>`)}
    ${recruit?field('Nationality',`<select data-filter="nation">${option('','All countries',filter.nation)}${[...new Set(roster.map(c=>c.country))].sort().map(x=>option(x,x,filter.nation)).join('')}</select>`):''}
    ${recruit?field('League',`<select data-filter="league">${option('','All leagues',filter.league)}${[...new Set(roster.map(c=>c.league))].sort().map(x=>option(x,x,filter.league)).join('')}</select>`):''}
    ${field('Sort by',`<select data-filter="sort">${option('rating','Overall',filter.sort)}${option('name','Name',filter.sort)}${option('price','Price (low to high)',filter.sort)}${attributes.map(x=>option(x,x,filter.sort)).join('')}</select>`)}
    </div><div id="card-results">${cardResults(recruit)}</div>`;
}
function cardResults(recruit:boolean){
  const q=filter.search.trim().toLowerCase();
  const cards=(recruit?roster.filter(c=>c.art):owned()).filter(c=>(!filter.position||c.position===filter.position)&&(!filter.rarity||c.rarity===filter.rarity)&&
    (!filter.nation||c.country===filter.nation)&&(!filter.league||c.league===filter.league)&&(!q||(c.name+' '+c.club+' '+c.country).toLowerCase().includes(q)))
    .sort((a,b)=>filter.sort==='name'?a.name.localeCompare(b.name):filter.sort==='price'?price(a.rarity)-price(b.rarity):attributes.includes(filter.sort as keyof Card['attributes'])?b.attributes[filter.sort as keyof Card['attributes']]-a.attributes[filter.sort as keyof Card['attributes']]:b.overall-a.overall);
  const start=filter.page*18;
  return `<div class="result-line"><span>${cards.length} footballers</span>${compare?'<span>Choose a second card to compare.</span>':''}</div>
  ${cards.length?`<div class="card-grid">${cards.slice(start,start+18).map(c=>`<div>${playerCard(c,profile?.inventory[c.id],true)}${recruit?`<div class="card-cost">${icon('coin',15)} ${coins(price(c.rarity))}</div>`:''}</div>`).join('')}</div>`:'<div class="panel empty">No footballers match those filters.</div>'}
  ${cards.length>18?`<div class="paginate"><button class="btn secondary" data-act="page:-1" ${filter.page===0?'disabled':''}>Previous</button><span>${filter.page+1} / ${Math.ceil(cards.length/18)}</span><button class="btn secondary" data-act="page:1" ${start+18>=cards.length?'disabled':''}>Next</button></div>`:''}`;
}
function packView(){
  return section('Packs','See the odds before you open a pack with earned coins.')+progression()+openingHistory(profile,'pack')+`<div class="pack-grid">${packs.map(p=>`<article class="panel pack-panel ${p.theme}"><div class="pack-graphic"><div class="pack-box">${icon('pack',50)}<span>RETRO LEAGUE</span></div></div><div class="pack-info"><h2>${p.name}</h2><p>${p.count} footballer cards per pack</p><details><summary>Per-card probabilities</summary><div class="pack-odds">${p.odds.map((chance,i)=>chance?`<span>${drawBands[i].name} <b>${chance}%</b></span>`:'').join('')}</div></details>
  ${btn(coins(p.price),'confirm-pack:'+p.id,'primary','coin')}</div></article>`).join('')}</div>`;
}
function objectiveView(){
  return section('Objectives','Earn coins and XP by playing and growing your collection.')+progression()+`<div class="objective-list">${objectives.map(o=>{
    const value=profile?.[o.metric]??0, claimed=profile?.claims.includes(o.id);
    return `<article class="panel objective"><div class="mode-icon lime">${icon('target',23)}</div><div><h3>${o.title}</h3><p>${o.detail}</p><div class="progress"><i style="width:${Math.min(100,value/o.goal*100)}%"></i></div></div><div><b>${coins(o.reward)} coins</b><small>${Math.min(value,o.goal)} / ${o.goal}</small></div><button class="btn ${value>=o.goal&&!claimed?'primary':'secondary'}" data-act="claim:${o.id}" ${value<o.goal||claimed?'disabled':''}>${claimed?'Claimed':'Claim'}</button></article>`;
  }).join('')}</div>`;
}
async function loadLeaders(){
  try{leaders=(await api<{entries:typeof leaders}>('leaderboard')).entries;leaderError='';}catch(e){leaderError=(e as Error).message;}
  if(screen==='leaderboard'&&!game)render();
}
function leaderboardView(){
  return section('Leaderboards','Global Ranked Rivals standings.')+`<div class="panel table-box"><table><thead><tr><th>Place</th><th>Player</th><th>Division</th><th>Rating</th><th>Best</th></tr></thead><tbody>${leaders.map((l,i)=>`<tr><td>${i+1}</td><td>${esc(l.username)}</td><td>${division(l.rating)}</td><td>${l.rating}</td><td>${l.best}</td></tr>`).join('')}</tbody></table>${leaders.length?'':`<p class="empty">${esc(leaderError||(!capabilities.progression?'Ranked play requires a configured account database.':'No ranked results yet. Play Ranked Rivals to earn your place.'))}</p>`}</div>`;
}
function profileView(){
  const name=browserClub()?'Local Club':profile?.guest?'Guest Club':profile?.username??'Guest';
  const heading=section('Profile','Manage your account and review your match history.',profile&&!profile.guest?btn('Sign out','logout'):'');
  if(!profile)return heading+progression()+(capabilities.progression?`<div class="panel prose"><h2>Have an account?</h2><div class="row">${btn('Sign in','auth:login','primary','user')}${btn('Create account','auth:register')}</div></div>`:'');
  return heading+`<div class="panel profile-card"><span class="avatar large">${icon('user',30)}</span><div><h2>${esc(name)}</h2><p>Level ${1+Math.floor(profile.xp/350)} · ${profile.xp} XP · ${browserClub()?'Saved on this browser':division(profile.rating)+' '+profile.rating}</p></div>${profile.guest&&!browserClub()?btn('Secure this club','auth:register','primary','lock'):''}</div>
  <div class="profile-metrics">${[['Played',profile.played],['Wins',profile.wins],['Draws',profile.draws],['Goals',profile.goals],['Collection',profile.collected+' / '+roster.length],['Personal best',profile.best]].map(([k,v])=>`<div class="panel"><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>
  <div class="panel table-box"><h2>Match history</h2>${profile.history.length?`<table><thead><tr><th>Mode</th><th>Score</th><th>Coins</th><th>XP</th><th>Rating</th></tr></thead><tbody>${profile.history.map(m=>`<tr><td>${m.mode==='solo'?'Play for Club':'Ranked Rivals'}</td><td>${m.for} – ${m.against}</td><td>+${m.coins}</td><td>+${m.xp}</td><td>${m.rating||'–'}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Eligible matches will appear here.</p>'}</div>`;
}
const settingsSections=[
  ['gameplay','Gameplay','Camera, assistance and Auto Play.'],
  ['controls','Controls','Keyboard, touch, skills and gamepad.'],
  ['audio','Audio','Volume and menu music.'],
  ['display','Display & Accessibility','Graphics quality, frame rate and readability.'],
  ['account','Account','Profile and where your club is saved.'],
] as const;
function openSettings(category=''){
  const selected=settingsSections.find(([id])=>id===category);
  if(!selected){
    show('Settings',`<div class="settings-list">${settingsSections.map(([id,name,detail])=>
      `<button class="settings-link" data-act="settings:${id}"><span><strong>${name}</strong><small>${detail}</small></span>${icon('chevron',18)}</button>`).join('')}</div>`);
    return;
  }
  const range=(key:string,value:number,min:number,max:number)=>`<input type="range" data-setting="${key}" value="${value}" min="${min}" max="${max}"><output>${value}%</output>`;
  const select=(key:string,values:readonly (string|number)[],value:string|number)=>`<select data-setting="${key}">${values.map(v=>option(String(v),typeof v==='number'&&key.toLowerCase().endsWith('fps')?v+' FPS':String(v),String(value))).join('')}</select>`;
  const toggle=(key:string,value:boolean,on='On',off='Off')=>`<select data-setting="${key}">${option('true',on,String(value))}${option('false',off,String(value))}</select>`;
  let body='';
  switch(category){
    case 'gameplay':body=`
      ${field('Match camera',select('camera',cameras,settings.camera))}
      ${field('Camera zoom',range('zoom',settings.zoom,90,125))}
      ${field('Shot assistance',select('shooting',['Assisted','Semi','Manual'],shooting))}
      ${field('Passing assistance',select('passing',['Assisted','Semi','Manual'],passing))}
      ${field('Match trainer',select('trainer',trainerModes,settings.trainer))}
      ${field('Power meter',select('meter',meterPositions,settings.meter))}
      ${field('Auto Play in offline Kickoff',toggle('autoPlay',settings.autoPlay,'After 10 seconds idle'))}
      ${field('Aim guide',toggle('aimGuide',settings.aimGuide))}`;break;
    case 'display':body=`
      ${field('PC graphics quality',select('quality',['Auto','Low','Medium','High'],settings.quality))}
      ${field('PC frame-rate limit',select('fps',[60,30],settings.fps))}
      ${field('Phone/tablet graphics quality',select('mobileQuality',['Auto','Low','Medium','High'],settings.mobileQuality))}
      ${field('Phone/tablet frame-rate limit',select('mobileFps',[60,30],settings.mobileFps))}
      ${field('Player size',range('playerSize',settings.playerSize,90,145))}
      ${field('Player labels',select('playerLabels',playerLabelModes,settings.playerLabels))}
      ${field('Motion effects',toggle('motion',settings.motion,'Enabled','Reduced'))}
      ${field('Team visibility',toggle('contrast',settings.contrast,'High contrast','Club kit colors'))}`;break;
    case 'audio':body=field('Audio volume',range('volume',settings.volume,0,100))+field('Menu music',toggle('music',settings.music));break;
    case 'controls':body=`
      ${field('Touch button size',range('touch',settings.touch,80,120))}
      ${field('Touch opacity',range('opacity',settings.opacity,45,100))}
      ${field('Touch joystick side',toggle('mirrorTouch',settings.mirrorTouch,'Right','Left'))}
      ${field('Controller sensitivity',range('sensitivity',settings.sensitivity,50,150))}
      ${field('Controller kick buttons',toggle('swapPadKick',settings.swapPadKick,'A / Cross shoots','B / Circle shoots'))}`;break;
  }
  const controls=category==='controls'?`<div class="settings-list"><button class="settings-link" data-act="settings-skills"><span><strong>Skill Moves</strong><small>Set keyboard and touch slots.</small></span>${icon('chevron',18)}</button></div>
    <details class="controls-panel"><summary>Keyboard and mouse bindings</summary><div class="row">${btn('Reset bindings','reset-keys')}</div>
    <div class="bindings">${Object.entries(settings.keys).map(([key,value])=>`<button class="keybind" data-act="bind:${key}"><span>${esc(bindingName(key as keyof typeof bindings))}</span><kbd>${esc(bindingLabel(value))}</kbd></button>`).join('')}</div></details>`:'';
  const account=category==='account'?`<p>${capabilities.progression?'Club progress is saved to your account.':'Club progress is saved in this browser. Cloud saves are unavailable.'}</p>
    <div class="row">${btn('Profile','nav:profile','primary','user')}${capabilities.ranked?btn('Leaderboard','nav:leaderboard'):''}${btn('Credits','nav:credits')}</div>`:'';
  show(selected[1],`${btn('Back to settings','settings','glass')}<div class="form-grid settings-fields">${body}</div>${controls}${account}`,category==='controls'||category==='display');
}
function openSkills(){
  const touch=Object.entries(settings.touchSkills).map(([dir,value])=>field(dir==='tap'?'Tap Sprint & Skill':'Swipe '+dir,
    `<select data-touch-skill="${dir}">${skills.map(skill=>option(skill,skillNames[skill],value)).join('')}</select>`)).join('');
  const keyboard=(Object.keys(skillNames) as Skill[]).map(skill=>`<button class="keybind" data-act="bind:${skill}"><span>${skillNames[skill]}</span><kbd>${esc(bindingLabel(settings.keys[skill]))}</kbd></button>`).join('');
  show('Skill Moves',`${btn('Back to controls','settings:controls','glass')}<div class="skill-settings"><section>${skillPreviewMarkup(settings.touchSkills.tap)}<h3>Touch gestures</h3><div class="form-grid">${touch}</div>
    ${btn('Restore touch defaults','reset-touch-skills','secondary')}</section><section><h3>Keyboard slots</h3><div class="bindings">${keyboard}</div></section></div>
    <p>Gamepad uses the right stick. A skill requires the footballer to have the ball and meet its skill rating.</p><div class="row">${btn('Try in Practice Arena','practice','primary','play')}</div>`,true);
  previewSkill(modal,byId.get(starter[9])!,settings.motion);
}
function shopView(){
  return section('Shop','Preview and select your home stadium.')+`<div class="mode-grid">
  ${mode('night','Night Park','Cool floodlights and a teal pitch.','home','cyan','stadium:Night Park')}
  ${mode('sunset','Sunset Bowl','Warm lighting and a classic grass finish.','home','lime','stadium:Sunset Bowl')}
  ${mode('packs','Footballer Packs','Browse packs with disclosed coin prices and odds.','pack','violet','nav:packs')}
  </div><div class="panel prose"><h2>Selected stadium</h2><p>${esc(selectedStadium)}</p>${btn('Preview on the pitch','practice','primary','play')}</div>`;
}
function show(title:string,body:string,wide=false){
  modal.classList.toggle('wide',wide);
  modal.innerHTML=`<div class="modal-top"><h2>${esc(title)}</h2><button class="icon-btn" data-act="modal-close" aria-label="Close dialog">${icon('close')}</button></div>${body}`;
  if(!modal.open)modal.showModal();
  hydrate();
}
function closeModal(){if(modal.open)modal.close();editSlot=-1;}
function cardDetail(id:string){
  const c=ownedCard(id);if(!c)return;
  if(editSlot>=0){
    const role=formations[squad.formation][editSlot];
    if((role==='GK')!==(c.position==='GK'))return;
    const present=squad.ids.findIndex(value=>byId.get(value)?.playerId===c.playerId);
    if(present>=0)[squad.ids[editSlot],squad.ids[present]]=[squad.ids[present],squad.ids[editSlot]];
    else squad.ids[editSlot]=id;
    closeModal();render();return;
  }
  if(compare&&compare!==id){
    const other=ownedCard(compare);compare=undefined;
    if(other){
      show('Compare footballers',`<div class="compare-cards">${playerCard(other)}${playerCard(c)}</div><div class="stat-table">${attributes.map(a=>`<div><b>${other.attributes[a]}</b><span>${a}</span><b>${c.attributes[a]}</b></div>`).join('')}</div>`,true);return;
    }
  }
  const quantity=profile?.inventory[id]??0;
  const metrics=[['Nation',c.country],['Club',c.club],['Club league',c.league],['Club shirt',c.clubNumber??'—'],['Series',c.edition],['Preferred foot',c.foot==='L'?'Left':'Right'],['Skill moves',c.stars+' / 5'],['Weak foot',c.weakFoot+' / 5'],['Playing style',c.ability],['Secondary role',c.secondary.join(', ')||'—'],['Card shirt',c.number]];
  const art=showcase[c.id];
  const names=['Pace','Shooting','Passing','Dribbling','Defending','Physical'];
  show(c.name,`<div class="detail-grid">${art?`<figure class="player-showcase"><img src="${art.body}" alt="${esc(c.name)} in a pixel-art kit"><figcaption>${c.position} · No. ${c.number}</figcaption></figure>`:playerCard(c,quantity,true)}<div><div class="detail-data">${metrics.map(([k,v])=>`<div><small>${k}</small><strong>${esc(v)}</strong></div>`).join('')}</div><div class="attribute-list">${attributes.map((key,i)=>`<div><span>${names[i]}</span><div class="retro-bar" role="meter" aria-label="${names[i]}" aria-valuemin="0" aria-valuemax="99" aria-valuenow="${c.attributes[key]}"><i style="width:${c.attributes[key]}%"></i></div><strong>${c.attributes[key]}</strong></div>`).join('')}</div></div></div><div class="row">
  ${c.art?btn('Train with '+c.name.split(' ').at(-1),'practice-card:'+id,'primary','play')+
    (c.clubSource?btn('Train in club colors','practice-card:'+id+':club','secondary'):'')+btn('Preview animations','sprite:'+id,'secondary'):''}
  ${screen==='recruit'&&!quantity?btn('Recruit · '+coins(price(c.rarity)),'confirm-recruit:'+id,'secondary','coin'):''}
  ${quantity?btn('Develop footballer','training:'+id,'primary','bolt')+btn('Rank Up','rank:'+id):''}${quantity>1?btn('Exchange duplicate','confirm-exchange:'+id,'secondary','coin'):''}
  ${quantity?btn(profile?.team?.protected.includes(id)?'Allow as training material':'Protect from training','protect-card:'+id):''}
  ${screen==='recruit'||screen==='collection'?btn(compare===id?'Cancel comparison':'Compare','compare:'+id):''}</div>`,true);
}
function developmentView(id:string){
  const base=byId.get(id),card=ownedCard(id);
  if(!base||!card||!profile?.inventory[id])return;
  const state=profile.development[id]??untrained;
  const names=['Pace','Shooting','Passing','Dribbling','Defending','Physical','Weak foot','Skill moves'];
  show('Develop '+card.name,`<div class="detail-grid">${playerCard(card,profile.inventory[id],true)}<div>
    <p>${card.position} · Training level ${trainingLevel(state)} / ${trainingCap(state.rank??0)} · ${state.xp} XP</p>
    <p><strong>${trainingPoints(state)} attribute points available</strong></p>
    <div class="row">${btn('Add training materials','materials:'+id,'primary','bolt')}${btn('Rank Up','rank:'+id)}</div>
    <div class="stat-table">${trainings.map((key,i)=>{
      const value=key==='skills'?card.stars:key==='foot'?card.weakFoot:card.attributes[key];
      const allowed=train(base,state,key);
      return `<div><b>${value}</b><span>${names[i]}</span><button class="btn" data-act="upgrade:${id}:${key}" ${allowed?'':'disabled'} aria-label="Upgrade ${names[i]}">+1</button></div>`;
    }).join('')}</div></div></div>`,true);
}
function materialsView(id:string){
  if(!profile||!profile.inventory[id])return;
  const card=byId.get(id)!;
  const state=profile.development[id]??untrained;
  const choices=trainingMaterials(profile,id);
  show('Training materials',`<form data-form="train-preview" data-card="${id}" class="team-panel">
    <h3>${esc(card.name)}</h3><p>Level ${trainingLevel(state)} / ${trainingCap(state.rank??0)} · ${state.xp} XP</p>
    <p>Choose up to three unused cards from the same position group. Each costs ${materialCost} coins to spend.</p>
    <div class="bench-choices">${choices.map(({id,xp})=>{
      const item=byId.get(id)!;
      return `<label class="team-choice"><input type="checkbox" name="material" value="${id}">
        <strong>${esc(item.name)}</strong><span>${item.position} · ${item.overall} OVR · up to ${xp} XP</span></label>`;
    }).join('')||'<p>No eligible cards. Players in the starting XI, bench and protected list are kept safe.</p>'}</div>
    <p data-training-preview aria-live="polite">Select a training card to preview XP and cost.</p>
    <div class="row"><button class="btn primary" type="submit" disabled>Review training</button>
      <button class="btn secondary" type="button" data-act="training:${id}">Back to development</button></div></form>`,true);
}
function updateMaterialPreview(form:HTMLFormElement){
  if(!profile)return;
  const message=form.querySelector<HTMLElement>('[data-training-preview]')!;
  const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const materials=new FormData(form).getAll('material');
  submit.disabled=true;
  if(!materials.length){message.textContent='Select a training card to preview XP and cost.';return;}
  try{
    const preview=materialPreview(profile,form.dataset.card!,materials);
    submit.disabled=preview.cost>profile.coins;
    message.textContent=`+${preview.gain} XP · Level ${preview.level} · ${preview.cost} coins${submit.disabled?' · Insufficient coins':''}`;
  }catch(err){message.textContent=err instanceof Error?err.message:'Choose eligible training cards.';}
}
async function saveTeamSettings(change:Record<string,unknown>){
  const next=browserClub()?await browserConfigureTeam(change):(await api<{profile:Profile}>('team-setup',change)).profile;
  setProfile(next,false);render();
}
function rankView(id:string){
  const base=byId.get(id),card=ownedCard(id);
  if(!base||!card||!profile?.inventory[id])return;
  const state=profile.development[id]??untrained,p=rankPreview(state),balance=profile.rankPoints??0;
  const ready=p&&p.level>=p.required&&balance>=p.cost;
  if(!p){show('Rank Up',`<p>${esc(card.name)} has reached Gold rank.</p>${playerCard(card,0,true)}`);return;}
  const next=developed(base,{...state,rank:p.next});
  show('Rank Up',`<div class="rank-preview">
    <div><h3>${ranks[p.current]} · ${card.overall} OVR</h3>${playerCard(card,0,true)}</div>
    <div><h3>Requirements</h3><p>Training level ${p.level} / ${p.required}</p><p>Rank Points ${balance} / ${p.cost}</p>
      <p>Training cap ${trainingCap(p.current)} → ${trainingCap(p.next)}</p></div>
    <div><h3>${ranks[p.next]} · ${next.overall} OVR</h3>${playerCard(next,0,true)}</div>
    </div><div class="row"><button class="btn primary" data-act="rank-confirm:${id}:${p.current}" ${ready?'':'disabled'}>Rank Up · ${p.cost} points</button></div>`,true);
}
function setupDialog(kind:string){
  const title={kickoff:'Match preview',season:'Season match preview',private:'Create a private room',local:'Local Multiplayer',solo:'Play for Club'}[kind]??'Match setup';
  const c=careerState(),fixture=kind==='season'?schedule[c.rounds.length]:undefined;
  if(kind==='season'&&!fixture)return;
  const config:Config=fixture?{...setup,teams:[fixture.home,fixture.away],difficulty:fixtureDifficulty(c,c.rounds.length)}:setup;
  const local=kind!=='private'&&kind!=='solo';
  show(title,`<form data-form="setup" data-kind="${kind}">${local?`<div class="preview-score" data-preview>${previewClubs(config.teams,fixture?careerForm(c).slice(-3).join(' '):'')}</div>`:''}${matchOptions(config,kind==='private',fixture!==undefined)}${kind==='private'?field('Match type',`<select name="matchType"><option value="match">Full match</option><option value="knockout">Knockout match</option><option value="shootout">Penalty shootout</option></select>`):''}${local?`<div class="form-grid">${field('Home kit',kitSelect('homeKit'))}${field('Away kit',kitSelect('awayKit'))}</div>`:''}${kind==='local'?'<p>Player 2 uses a second gamepad or the number pad (8 / 4 / 2 / 6 to move, 1 to pass, 3 to shoot).</p>':''}
  <div class="row modal-actions"><button class="btn primary" type="submit">${icon(kind==='private'?'lock':'play',18)}${kind==='private'?'Create room':'Start match'}</button></div></form>`,true);
}
function kitSelect(name:string){return `<select name="${name}"><option value="primary">Primary</option><option value="alternate">Alternate</option></select>`;}
function previewClubs(teams:[number,number],form=''){
  return `<div>${badge(teams[0])}<strong>${clubs[teams[0]].name}</strong><small>Home</small></div><span>V</span><div>${badge(teams[1])}<strong>${clubs[teams[1]].name}</strong><small>Away</small></div>`+
    `<small class="preview-context">Formation ${squad.formation}${form?' · Form '+form:''}</small>`;
}
function startOffline(config:Partial<Config>,featured?:FeaturedPlayer,local?:LocalPresentation){
  if(config.practice)config={...config,shootout:false,knockout:false};
  closeModal();sound.init();sound.play('Kickoff');
  const athlete=config.practicePlayer?byId.get(config.practicePlayer):undefined;
  const slot=athlete?{GK:0,FB:1,CB:2,CM:6,WG:10,ST:9}[athlete.position]:-1;
  const chosen=profile?.squad??squad;
  const usesClub=Boolean((local?.season||local?.clubResult)&&chosen.ids.length===11);
  const home=featured?{...defaultSheet,ids:starter.map((id,i)=>i==={CM:6,ST:9,WG:10}[featured.position]?featuredCardId(featured.id):id)}:
    athlete?{...defaultSheet,ids:starter.includes(athlete.id)?starter:starter.map((id,i)=>i===slot?athlete.id:id)}:
    usesClub?{...chosen,development:profile?.development,team:profile?teamSetup(profile.team,chosen.ids,profile.inventory):undefined}:defaultSheet;
  game=new MatchScreen(settings,sound,()=>{game=undefined;if(local?.season)screen='season';render();},config,local?.side===1?[opponentSheet,home]:[home,opponentSheet],undefined,local);
}
function featuredDialog(){
  show('Featured Players',`<div class="featured-list">${featuredPlayers.map(p=>`<button class="drill featured-option" data-act="featured:${p.id}">
    <span class="featured-number">${p.number}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.club)} · ${p.position}</small>
    <small>${esc(p.ability)} · ${esc(p.tip)}</small></span>${icon('arrow',17)}</button>`).join('')}</div>`,true);
}
function persistSettings(){
  localStorage.setItem('football-settings',JSON.stringify(settings));sound.volume=settings.volume/100;
  if(!game)sound.menu(settings.music);
  document.body.classList.toggle('reduced',!settings.motion);
  document.body.classList.toggle('contrast',settings.contrast);
}
function loginModal(kind:string){
  show(kind==='login'?'Sign in':profile?.guest?'Secure this club':'Create account',`<form data-form="auth" data-kind="${kind}"><p>${profile?.guest?'Keep your guest squad, coins and progress on any device.':'Use a username and password to access your club.'}</p>
    ${field('Username','<input name="username" autocomplete="username" maxlength="20" minlength="3" required>')}
    ${field('Password',`<input name="password" type="password" autocomplete="${kind==='login'?'current-password':'new-password'}" maxlength="128" minlength="10" required>`)}
    <button class="btn primary" type="submit">${kind==='login'?'Sign in':'Create account'}</button></form>`);
}
function confirmBuy(kind:string,item:string){
  const pack=packById(item),c=byId.get(item);
  if(!profile){closeModal();toast('Create a guest club or sign in first.',true);navigate('profile');return;}
  if(kind==='pack'&&pack)show('Open '+pack.name,`<p>Spend ${coins(pack.price)} coins for ${pack.count} cards. Each card is selected independently.</p>${pack.band?`<details><summary>Eligible pool sizes</summary><p>${drawBands.map((band,i)=>band.name+' '+ratingBucket(i,pack.position).length).join(' · ')}</p></details>`:''}<div class="pack-odds">${pack.odds.map((p,i)=>p?`<span>${pack.band?drawBands[i].name:rarities[i]} <b>${p}%</b></span>`:'').join('')}</div><div class="row">${btn('Open pack','buy:pack:'+item,'primary','pack')}</div>`);
  if(kind==='recruit'&&c)show('Recruit '+c.name,`<p>Add this footballer to your collection for ${coins(price(c.rarity))} coins.</p>${btn('Confirm recruitment','buy:recruit:'+item,'primary','check')}`);
  if(kind==='exchange'&&c)show('Exchange duplicate',`<p>Trade one extra copy of ${esc(c.name)} for ${coins(Math.floor(price(c.rarity)*.18))} coins. Your remaining copy stays in your collection.</p>${btn('Confirm exchange','buy:exchange:'+item,'primary','check')}`);
}
function reveal(title:string,ids:string[],summary='',action='Done'){
  const cards=cardList(ids);
  if(!cards.length)return;
  const featured=cards.reduce((best,card)=>card.overall>best.overall?card:best);
  show(title,`${summary?`<p>${esc(summary)}</p>`:''}
    <div class="pack-walkout ${settings.motion?'anim':''}">
      <div aria-hidden="true" class="pack-tunnel"></div><canvas width="96" height="104" data-walkout aria-hidden="true"></canvas>
      <div class="walkout-details"><span>${esc(featured.country)} · ${featured.position}</span>
      <strong>${featured.overall} · ${esc(featured.name)}</strong></div>
    </div><div class="reveal-grid ${settings.motion?'anim':''}">${cards.map(c=>playerCard(c)).join('')}</div>
    <div class="row">${settings.motion?btn('Skip animation','skip-reveal','secondary'):''}${btn(action,action==='Build Team'?'nav:squad':'modal-close','primary','check')}</div>`,true);
  playWalkout(modal.querySelector<HTMLCanvasElement>('[data-walkout]')!,featured,settings.motion);
}
async function purchase(kind:string,item:string){
  if(buying)return;
  buying=true;
  const keyName='retro-league-pending-opening:'+profile?.username+':'+kind+':'+item;
  try{
    const key=localStorage.getItem(keyName)??requestId();
    localStorage.setItem(keyName,key);
    const result=browserClub()?await browserPurchase(kind,item,key):await api<{cards:string[];delta:number;profile:Profile}>(kind,{item,key});
    if(!result.profile||!Array.isArray(result.cards))throw new Error('Could not confirm the purchase. Open it again to check.');
    localStorage.removeItem(keyName);
    setProfile(result.profile,false);render();
    if(kind==='pack'||kind==='draft')reveal(kind==='draft'?'Draft complete':'Pack opened',result.cards,kind==='draft'?'1 voucher':coins(-result.delta)+' coins');
    else{closeModal();toast(kind==='exchange'?'Duplicate exchanged.':'Footballer recruited.');}
  }catch(e){if(e instanceof Error&&/coins|voucher|already in|duplicate/i.test(e.message)){
    localStorage.removeItem(keyName);
  }throw e;}
  finally{buying=false;}
}
async function action(value:string){
  const [cmd,arg,extra]=value.split(':');
  if(cmd==='nav'){closeModal();navigate(arg);return;}
  if(cmd==='settings'){openSettings(arg);return;}
  if(cmd==='settings-skills'){openSkills();return;}
  if(cmd==='reset-touch-skills'){settings.touchSkills={...defaultTouchSkills};persistSettings();openSkills();return;}
  if(cmd==='modal-close'){closeModal();return;}
  if(cmd==='team-page'&&teamPages.includes(arg as TeamPage)){teamPage=arg as TeamPage;navigate('team');return;}
  if(cmd==='plan-slot'&&['0','1','2'].includes(arg)){planSlot=Number(arg);render();return;}
  if(cmd==='plan-remove'&&['0','1','2'].includes(arg)){
    await saveTeamSettings({type:'plan',slot:Number(arg),plan:null});toast('Game Plan removed.');return;
  }
  if(cmd==='protect-card'&&profile?.inventory[arg]){
    const enabled=!profile.team?.protected.includes(arg);
    await saveTeamSettings({type:'protect',card:arg,enabled});
    cardDetail(arg);toast(enabled?'Card protected from training.':'Training protection removed.');return;
  }
  if(cmd==='materials'){materialsView(arg);return;}
  if(cmd==='setup'){
    if(arg==='solo'&&!profile?.kickoff?.starter){navigate('welcome');return;}
    setupDialog(arg);return;
  }
  if(cmd==='welcome'){navigate('welcome');return;}
  if(cmd==='academy-path'&&(arg==='full'||arg==='quick')){
    localStorage.setItem(academyKey(),JSON.stringify({...academyProgress(),path:arg}));render();return;
  }
  if(cmd==='skip-academy'){document.getElementById('starter-squad')?.focus();return;}
  if(cmd==='lesson'){
    const state=academyProgress(),path=state.path??'full';
    const track=path==='quick'?quickLessons:lessons;
    const index=track.findIndex(item=>item.id===arg),lesson=track[index];
    if(!lesson||index>state[path])return;
    startOffline({...defaultConfig,practice:true,difficulty:0},undefined,{lesson,completeLesson:()=>{
      state[path]=Math.max(state[path],index+1);localStorage.setItem(academyKey(),JSON.stringify({...state,path}));
    }});return;
  }
  if(cmd==='starter'){
    if(buying)return;
    buying=true;
    try{
      const result=browserClub()?await browserStarter():await api<{cards:string[];profile:Profile}>('starter-pack',{});
      setProfile(result.profile);render();reveal('Starter Squad Pack',result.cards,coins(starterCoins)+' coins earned','Build Team');
    }finally{buying=false;}
    return;
  }
  if(cmd==='draft-pool'){
    const chosen=draftPools.find(p=>p.id===arg);
    if(chosen){draftPool=chosen.id;render();}
    return;
  }
  if(cmd==='confirm-draft'){
    const pool=draftPools.find(p=>p.id===arg);
    if(!pool||!profile?.kickoff?.vouchers)return;
    const [rare,epic,legendary]=draftOdds(profile.kickoff.guarantees);
    show(pool.name,`<p>Spend 1 voucher for one footballer.</p><p>Rare ${rare}% · Epic ${epic}% · Legendary ${legendary}%</p>${btn('Confirm draft','buy:draft:'+arg,'primary','check')}`);
    return;
  }
  if(cmd==='kickoff-claim'){
    const next=browserClub()?await browserClaimKickoff(arg):(await api<{profile:Profile}>('kickoff-reward',{item:arg})).profile;
    setProfile(next,false);render();toast('Kickoff reward claimed.');return;
  }
  if(cmd==='opening'){
    const opening=profile?.kickoff?.openings.find(item=>item.id===arg);
    if(opening)reveal('Previous opening',opening.cards);
    return;
  }
  if(cmd==='mission-step'){document.getElementById(arg)?.scrollIntoView({block:'nearest'});return;}
  if(cmd==='academy-demo'){document.getElementById('academy-'+arg)?.scrollIntoView({block:'start'});return;}
  if(cmd==='academy'){
    const practiceRestart=arg.startsWith('penalty')?'Penalty':arg==='corner'?'Corner':arg==='throw-in'?'Throw-in':'Free kick';
    startOffline({...setup,classic:true,practice:true,practiceRestart,practiceDefense:arg==='penalty-defense',difficulty:1});return;
  }
  if(cmd==='shootout'){startOffline({...setup,practice:false,shootout:true,classic:true});return;}
  if(cmd==='practice'){startOffline({...setup,stadium:selectedStadium,practice:true,difficulty:0,assist:settings.assist,passing,shooting});return;}
  if(cmd==='practice-card'&&byId.get(arg)?.art){
    startOffline({...setup,stadium:selectedStadium,practice:true,practicePlayer:arg,practicePalette:extra==='club'?'club':'national',difficulty:0,assist:settings.assist,passing,shooting});return;
  }
  if(cmd==='featured'){
    if(!localFeatured())return;
    const player=featuredPlayers.find(p=>p.id===arg);
    if(player)startOffline({...setup,stadium:selectedStadium,practice:true,difficulty:0,assist:settings.assist,passing,shooting},player);
    else featuredDialog();
    return;
  }
  if(cmd==='facility'){
    if(arg!=='training'&&arg!=='medical')return;
    const before=careerState(),after=upgradeFacility(before,arg as Facility);
    if(after!==before){saveCareer(after);render();toast('Facility upgraded.');}
    return;
  }
  if(cmd==='new-season'){saveCareer(nextCampaign(careerState()));navigate('season');return;}
  if(cmd==='stadium'){selectedStadium=arg as Config['stadium'];setup.stadium=selectedStadium;localStorage.setItem('football-stadium',JSON.stringify(arg));render();toast(arg+' selected.');return;}
  if(cmd==='guest'){
    const club=browserClub()?await createBrowserClub():(await api<{profile:Profile}>('guest',{})).profile;
    setProfile(club);if(socket.connected&&!seat)socket.disconnect();
    navigate('welcome');return;
  }
  if(cmd==='auth'){loginModal(arg);return;}
  if(cmd==='logout'){await api('logout',{});setProfile(null);if(socket.connected&&!seat)socket.disconnect();render();toast('Signed out.');return;}
  if(cmd==='queue'){
    if(arg==='ranked'&&(!profile||profile.guest)){toast('Create or sign in to a named account for Ranked Rivals.',true);navigate('profile');return;}
    queued=arg==='ranked'?'Ranked Rivals':'Casual match';render();
    try{await onlineEvent('open',{mode:arg});}catch(e){queued='';render();throw e;}return;
  }
  if(cmd==='ready-online'){await onlineEvent('ready');return;}
  if(cmd==='leave-online'){await onlineEvent('leave');forgetSeat();render();return;}
  if(cmd==='invite'){
    if(!lobby)return;
    const u=new URL('/',location.href);u.searchParams.set('room',lobby.code);
    try{await navigator.clipboard.writeText(u.href);toast('Invite link copied.');}
    catch{show('Invite link',`<input aria-label="Invite link" readonly value="${esc(u.href)}">`);}
    return;
  }
  if(cmd==='card'){cardDetail(arg);return;}
  if(cmd==='sprite'){
    const card=byId.get(arg);
    if(card?.art){show(card.name+' · Animations',spriteInspectorMarkup());inspectSprite(modal,card);}
    return;
  }
  if(cmd==='training'){developmentView(arg);return;}
  if(cmd==='resources'){
    show('Club resources','<dl class="resource-list"><dt>Coins</dt><dd>Earned in eligible matches and missions. Spend them on packs and club expenses.</dd><dt>Draft Vouchers</dt><dd>Earned in Kickoff Missions and the weekly match objective. Spend one per draft.</dd><dt>Rank Points</dt><dd>Earned in club matches of at least two minutes and in Kickoff milestones. Spend them on guaranteed rank upgrades.</dd></dl>');
    return;
  }
  if(cmd==='rank'){rankView(arg);return;}
  if(cmd==='rank-confirm'){
    const expected=Number(extra);
    const next=browserClub()?await browserRank(arg,expected):(await api<{profile:Profile}>('rank',{card:arg,expected})).profile;
    setProfile(next,false);render();rankView(arg);return;
  }
  if(cmd==='upgrade'){
    const field=extra as Training,expected=profile?.development[arg]?.boosts[field]??0;
    const next=browserClub()?await browserUpgrade(arg,field,expected):(await api<{profile:Profile}>('upgrade',
      {card:arg,field,expected})).profile;
    setProfile(next,false);render();developmentView(arg);return;
  }
  if(cmd==='compare'){compare=compare===arg?undefined:arg;closeModal();refreshCollection();return;}
  if(cmd==='page'){filter.page+=Number(arg);refreshCollection();document.getElementById('card-results')?.scrollIntoView({block:'start'});return;}
  if(cmd==='confirm-pack'||cmd==='confirm-recruit'||cmd==='confirm-exchange'){confirmBuy(cmd.slice(8),arg);return;}
  if(cmd==='buy'){await purchase(arg,extra);return;}
  if(cmd==='skip-reveal'){for(const reveal of modal.querySelectorAll('.anim'))reveal.classList.remove('anim');
    const walk=modal.querySelector<HTMLElement>('[data-walkout]');
    if(walk)walk.dataset.skip='true';return;}
  if(cmd==='claim'){
    const next=browserClub()?browserClaim(arg):(await api<{profile:Profile}>('objective',{item:arg})).profile;
    setProfile(next,false);render();toast('Objective reward claimed.');return;
  }
  if(cmd==='slot'){
    editSlot=Number(arg);
    const role=formations[squad.formation][editSlot];
    if(!role)return;
    show('Choose a footballer',`<p>Starting position · ${role}</p><div class="pick-grid">${owned().filter(c=>(c.position==='GK')===(role==='GK'))
      .sort((a,b)=>Number(b.position===role)-Number(a.position===role)||b.overall-a.overall).map(c=>playerCard(c,0,true)).join('')}</div>`,true);return;
  }
  if(cmd==='auto-squad'){squad.ids=autoLineup(owned(),squad.formation).map(c=>c.id);render();return;}
  if(cmd==='international-squad'){
    squad.ids=[...starter];squad.formation='4-3-3';render();return;
  }
  if(cmd==='save-squad'){
    if(!profile){toast('Squad selected for this browser session.');return;}
    setProfile(browserClub()?await browserSquad(squad):(await api<{profile:Profile}>('squad',squad)).profile);
    render();toast('Squad saved.');return;
  }
  if(cmd==='reset-keys'){settings.keys={...bindings};persistSettings();openSettings('controls');return;}
  if(cmd==='bind'){
    show('Remap '+bindingName(arg as keyof typeof bindings),'<p>Press a key or choose a mouse button.</p><p data-binding-note role="status"></p><div class="row"><button type="button" class="btn" data-mouse-bind="Mouse0">M1</button><button type="button" class="btn" data-mouse-bind="Mouse2">M2</button></div>');
    const listeners=new AbortController();
    let conflictCode='';
    const bind=(code:string)=>{
      const key=arg as keyof typeof bindings;
      const existing=(Object.keys(settings.keys) as (keyof typeof bindings)[]).find(k=>settings.keys[k]===code&&k!==key);
      if(existing&&conflictCode!==code){
        conflictCode=code;
        modal.querySelector('[data-binding-note]')!.textContent=`${bindingLabel(code)} controls ${bindingName(existing)}. Press it again to swap bindings.`;
        return;
      }
      if(existing)settings.keys[existing]=settings.keys[key];
      settings.keys[key]=code;persistSettings();listeners.abort();
      if(skills.includes(key as Skill))openSkills();else openSettings('controls');
    };
    const capture=(e:KeyboardEvent)=>{
      if(!modal.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==='Escape')return;
      e.preventDefault();e.stopPropagation();
      bind(e.code);
    };
    window.addEventListener('keydown',capture,{capture:true,signal:listeners.signal});
    for(const b of modal.querySelectorAll<HTMLButtonElement>('[data-mouse-bind]'))b.addEventListener('click',()=>bind(b.dataset.mouseBind!),{signal:listeners.signal});
    modal.addEventListener('close',()=>listeners.abort(),{once:true});
  }
}
function refreshCollection(){
  const results=document.getElementById('card-results');if(results){results.innerHTML=cardResults(screen==='recruit');hydrate();}
}
document.addEventListener('click',e=>{
  const trigger=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
  if(!trigger||trigger.disabled||trigger.closest('.match-screen'))return;
  const value=trigger.dataset.act!;
  sound.init();sound.play('tap');
  void action(value).catch(err=>toast(err instanceof Error?err.message:'Action could not be completed.',true));
});
document.addEventListener('submit',e=>{
  const form=e.target as HTMLFormElement,kind=form.dataset.form;
  if(!kind)return;
  e.preventDefault();
  if(form.dataset.pending)return;
  form.dataset.pending='yes';
  const submit=(e as SubmitEvent).submitter as HTMLButtonElement|undefined;
  const data=new FormData(form);
  if(submit)submit.disabled=true;
  sound.init();
  void (async()=>{
    if(kind==='game-plan'){
      await saveTeamSettings({type:'plan',slot:Number(form.dataset.slot),plan:{
        name:data.get('planName'),formation:data.get('formation'),mentality:Number(data.get('mentality')),
        width:Number(data.get('width')),depth:Number(data.get('depth')),press:Number(data.get('press')),tempo:Number(data.get('tempo'))}});
      toast('Game Plan saved.');
    }else if(kind==='team-bench'){
      await saveTeamSettings({type:'bench',ids:data.getAll('reserve')});toast('Matchday bench saved.');
    }else if(kind==='team-roles'){
      const roles=Object.keys(roleLabels).map(key=>[key,data.get(key)]).filter(([,id])=>id);
      await saveTeamSettings({type:'roles',roles:Object.fromEntries(roles)});
      toast('Player roles saved.');
    }else if(kind==='train-preview'&&profile){
      const id=form.dataset.card!,preview=materialPreview(profile,id,data.getAll('material'));
      if(preview.cost>profile.coins)throw new Error('You need more coins to train this footballer.');
      show('Confirm training',`<form data-form="train-confirm" data-card="${id}" data-key="${requestId()}">
        <p>${esc(byId.get(id)!.name)} will gain <strong>${preview.gain} XP</strong> and reach level <strong>${preview.level}</strong>.</p>
        <p>Spend <strong>${preview.cost} coins</strong> and one copy of each of these cards.</p>
        <ul>${preview.ids.map(id=>`<li>${esc(byId.get(id)!.name)}<input type="hidden" name="material" value="${id}"></li>`).join('')}</ul>
        <div class="row"><button class="btn primary" type="submit">Confirm training</button>
          <button class="btn secondary" type="button" data-act="materials:${id}">Back</button></div></form>`);
    }else if(kind==='train-confirm'&&profile){
      const card=form.dataset.card!,key=form.dataset.key!,materials=data.getAll('material').map(String);
      const next=browserClub()?await browserTrainMaterials(card,materials,key):
        (await api<{profile:Profile}>('train-materials',{card,materials,key})).profile;
      setProfile(next,false);render();developmentView(card);toast('Training applied.');
    }else if(kind==='setup'){
      const mode=form.dataset.kind??'kickoff';
      const career=careerState(),round=career.rounds.length,fixture=mode==='season'?schedule[round]:undefined;
      if(mode==='season'&&!fixture)throw new Error('This season has finished.');
      const teams:[number,number]=fixture?[fixture.home,fixture.away]:[Number(data.get('home')),Number(data.get('away'))];
      if(teams[0]===teams[1])throw new Error('Choose different home and away clubs.');
      const rules=data.get('offsideFouls');
      const choice=data.get('gameplay');
      setup={...defaultConfig,teams,seconds:Number(data.get('customSeconds')||data.get('seconds')),difficulty:fixture?setup.difficulty:Number(data.get('difficulty')),classic:data.get('rules')==='classic',
        stadium:data.get('stadium') as Config['stadium'],weather:data.get('weather') as Config['weather'],offside:rules==='both'||rules==='offside',
        fouls:rules==='both'||rules==='fouls',shootout:mode==='private'&&data.get('matchType')==='shootout',knockout:mode==='private'&&data.get('matchType')==='knockout',assist:settings.assist,passing,shooting,gameplay:choice==='Competitive'||choice==='Arcade'?choice:'Authentic'};
      if(mode==='private'||mode==='solo'&&!browserClub()){
        if(mode==='solo')setProfile((await api<{profile:Profile}>('squad',squad)).profile);
        await onlineEvent('open',{mode,config:setup});closeModal();if(mode==='private')navigate('online');
      }else{
        if(mode==='solo')setProfile(await browserSquad(squad));
        const local:LocalPresentation={kits:[data.get('homeKit')==='alternate',data.get('awayKit')==='alternate']};
        if(mode==='solo'&&browserClub())local.clubResult=(state,active,matchId)=>{
          const result=browserResult(state,active,matchId);
          if(!result)return 'Move and play throughout the match to earn club rewards.';
          setProfile(result.profile,false);
          return `+${result.coins} coins · +${result.xp} XP`;
        };
        if(fixture){
          local.side=fixture.home===0?0:1;
          local.season={title:`Matchday ${round+1} · Aurora League`,fitness:career.fitness,save:score=>{
            const before=careerState(),after=advanceCareer(before,career.number,round,score);
            if(after===before)return 'This fixture has already been recorded.';
            try{saveCareer(after);return `Fixture saved · +${matchCredit(score)} season funds`;}
            catch{return 'Could not save the fixture in this browser.';}
          }};
        }
        startOffline({...setup,difficulty:fixture?fixtureDifficulty(career,round):setup.difficulty,local:mode==='local'},undefined,local);
      }
    }else if(kind==='auth'){
      const r=await api<{profile:Profile}>(form.dataset.kind!,{username:data.get('username'),password:data.get('password')});
      setProfile(r.profile);if(socket.connected&&!seat)socket.disconnect();closeModal();navigate(r.profile.kickoff?.starter?'profile':'welcome');toast('Club account connected.');
    }else if(kind==='join'){
      await onlineEvent('join',{code:data.get('code'),watch:submit?.name==='watch'});
    }
  })().catch(err=>toast(err instanceof Error?err.message:'Request failed.',true)).finally(()=>{delete form.dataset.pending;if(submit)submit.disabled=false;});
});
document.addEventListener('input',e=>{
  const target=e.target as HTMLInputElement;
  if(target.hasAttribute('data-academy-line')){
    const review=document.querySelector('[data-academy-review]');if(review)review.innerHTML=academyOffside(Number(target.value));
  }
  if(target.id==='squad-name')squad.name=target.value;
  if(target.id==='card-search'){filter.search=target.value;filter.page=0;refreshCollection();}
  if(target.type==='range'&&target.dataset.setting){
    const name=target.dataset.setting as 'touch'|'opacity'|'zoom'|'volume'|'sensitivity'|'playerSize';
    settings[name]=Number(target.value);const out=target.nextElementSibling;if(out)out.textContent=target.value+'%';persistSettings();
  }
});
document.addEventListener('change',e=>{
  const target=e.target as HTMLSelectElement;
  if(target.name==='material'&&target.form?.dataset.form==='train-preview')updateMaterialPreview(target.form);
  if(target.hasAttribute('data-plan-formation')&&Object.hasOwn(formations,target.value)){
    const preview=document.querySelector('[data-plan-preview]');
    if(preview)preview.innerHTML=planPitch(target.value as Formation);
  }
  if(target.hasAttribute('data-academy-decision')){
    const preview=document.querySelector('[data-academy-preview]');if(preview)preview.innerHTML=academyDecision(Number(target.value));
  }
  if(target.name==='home'||target.name==='away'){
    const form=target.form,preview=form?.querySelector('[data-preview]');
    if(form&&preview){const values=new FormData(form);preview.innerHTML=previewClubs([Number(values.get('home')),Number(values.get('away'))]);}
  }
  if(target.id==='formation'){
    squad.formation=target.value as Formation;squad.ids=autoLineup(squad.ids.map(id=>byId.get(id)!),squad.formation).map(c=>c.id);render();
  }
  if(target.id==='squad-tactic')squad.tactic=target.value as Tactic;
  if(target.dataset.filter){filter[target.dataset.filter as Exclude<keyof typeof filter,'page'>]=target.value;filter.page=0;refreshCollection();}
  const setting=target.dataset.setting;
  if(setting==='autoPlay'){settings.autoPlay=target.value==='true';persistSettings();return;}
  const direction=target.dataset.touchSkill as keyof typeof defaultTouchSkills|undefined;
  if(direction&&Object.hasOwn(defaultTouchSkills,direction)&&skills.includes(target.value as Skill)){
    settings.touchSkills[direction]=target.value as Skill;
    const preview=modal.querySelector<HTMLSelectElement>('[data-preview-move]');
    if(preview)preview.value=target.value;
    persistSettings();
  }
  if(target.tagName==='SELECT'&&setting){
    if(setting==='motion'||setting==='contrast'||setting==='assist'||setting==='music'||setting==='aimGuide'||setting==='mirrorTouch'||setting==='swapPadKick')settings[setting]=target.value==='true';
    if((setting==='quality'||setting==='mobileQuality')&&['Auto','Low','Medium','High'].includes(target.value))settings[setting]=target.value as Settings['quality'];
    if(setting==='passing'&&['Assisted','Semi','Manual'].includes(target.value)){
      passing=target.value as PassingAssist;localStorage.setItem('football-passing',JSON.stringify(passing));
    }
    if(setting==='shooting'&&['Assisted','Semi','Manual'].includes(target.value)){
      shooting=target.value as PassingAssist;localStorage.setItem('football-shooting',JSON.stringify(shooting));
    }
    if(setting==='playerLabels'&&playerLabelModes.includes(target.value as Settings['playerLabels']))settings.playerLabels=target.value as Settings['playerLabels'];
    if(setting==='trainer'&&trainerModes.includes(target.value as Settings['trainer']))settings.trainer=target.value as Settings['trainer'];
    if(setting==='meter'&&meterPositions.includes(target.value as Settings['meter']))settings.meter=target.value as Settings['meter'];
    if(setting==='camera'&&cameras.includes(target.value as Settings['camera']))settings.camera=target.value as Settings['camera'];
    if(setting==='fps'||setting==='mobileFps')settings[setting]=target.value==='30'?30:60;
    persistSettings();
  }
});
document.addEventListener('dragstart',e=>{
  const target=(e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
  if(target&&e.dataTransfer){e.dataTransfer.setData('text/plain',target.dataset.slot!);e.dataTransfer.effectAllowed='move';}
});
document.addEventListener('dragover',e=>{if((e.target as HTMLElement).closest('[data-slot]'))e.preventDefault();});
document.addEventListener('drop',e=>{
  const target=(e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
  if(!target)return;
  e.preventDefault();
  const value=e.dataTransfer?.getData('text/plain');
  if(!value||!/^\d{1,2}$/.test(value))return;
  const from=Number(value),to=Number(target.dataset.slot);
  if(from!==to&&from>0&&to>0&&from<11){[squad.ids[from],squad.ids[to]]=[squad.ids[to],squad.ids[from]];render();}
});
modal.addEventListener('close',()=>{editSlot=-1;});
let menuPad='';
setInterval(()=>{
  if(game||app.getAttribute('aria-busy')==='true')return;
  const pad=Array.from(navigator.getGamepads?.()??[]).find(Boolean);
  if(!pad){menuPad='';return;}
  const command=pad.buttons[0]?.pressed?'choose':pad.buttons[1]?.pressed?'back':
    (pad.axes[1]??0)>.65||pad.buttons[13]?.pressed||pad.buttons[15]?.pressed?'next':
    (pad.axes[1]??0)<-.65||pad.buttons[12]?.pressed||pad.buttons[14]?.pressed?'prev':'';
  if(!command||command===menuPad){menuPad=command;return;}
  menuPad=command;
  if(command==='back'){if(modal.open)closeModal();else navigate('play');return;}
  const scope=modal.open?modal:app;
  const controls=Array.from(scope.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,summary')).filter(el=>el.getClientRects().length>0);
  const at=controls.indexOf(document.activeElement as HTMLElement);
  if(command==='choose'){
    if(at>=0)controls[at].click();else controls[0]?.focus();
    return;
  }
  const index=at<0?(command==='prev'?controls.length-1:0):(at+(command==='next'?1:-1)+controls.length)%controls.length;
  controls[index]?.focus();
},100);
// Publish interactive menus once the saved club and available modes are known.
app.setAttribute('aria-busy','true');
app.innerHTML='<p class="clubhouse-loading" role="status">Loading clubhouse…</p>';
void (async()=>{
  try{
    const signal=AbortSignal.timeout?.(8000);
    capabilities=await api<typeof capabilities>('capabilities',undefined,signal);service='up';
    if(capabilities.progression)setProfile((await api<{profile:Profile|null}>('me',undefined,signal)).profile);
    else if(browserClub())setProfile(readBrowserClub());
    if(sessionStorage.getItem('football-seat')){screen='online';socket.connect();}
    if(screen==='leaderboard'&&capabilities.progression)void loadLeaders();
  }catch{service='down';}
  app.removeAttribute('aria-busy');
  if(!game&&!modal.open)render();
})();
