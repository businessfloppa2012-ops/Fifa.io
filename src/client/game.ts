import {Match,STEP,buttons,clamp,emptyInput,getClub} from '../shared/match.ts';
import type {Config,Input,MatchEvent,Sheet,Side,Snapshot} from '../shared/match.ts';
import {drills} from '../shared/drills.ts';
import type {Drill} from '../shared/drills.ts';
import {byId} from '../shared/roster.ts';
import {featuredCards} from '../shared/featured.ts';
import {Pitch} from './render.ts';
import {showcase} from './appearance.ts';
import type {Visuals} from './render.ts';
import {bindingLabel,Controls} from './input.ts';
import type {Bindings,TouchSkills} from './input.ts';
import {btn,esc,icon,requestId} from './ui.ts';
import type {Sound} from './audio.ts';
import {MatchTrainer,trainerMarkup} from './trainer.ts';
import type {MeterPosition,TrainerMode} from './trainer.ts';
import {restartName} from '../shared/match-rules.ts';
import {earnings} from '../shared/kickoff.ts';
import {decisionMarkup,matchTimeline,shootoutBoard} from './match-presentation.ts';
import {matchTeamPanel} from './team-view.ts';
import type {MatchTeamView,TeamCommand} from '../shared/team.ts';

export const playerLabelModes=['Nearby','Controlled','Off'] as const;
export interface Settings extends Omit<Visuals,'quality'|'touchDevice'> {volume:number;music:boolean;aimGuide:boolean;touch:number;opacity:number;sensitivity:number;fps:number;assist:boolean;
  keys:Bindings;quality:Visuals['quality']|'Auto';mobileQuality:Settings['quality'];mobileFps:number;
  playerLabels:typeof playerLabelModes[number];trainer:TrainerMode;meter:MeterPosition;autoPlay:boolean;controlVersion?:number;touchSkills:TouchSkills;mirrorTouch:boolean;swapPadKick:boolean;}
type Online={side:Side|null;send:(c:Input)=>void;leave:()=>void;label:string;manage:(command:TeamCommand)=>Promise<MatchTeamView|null>};
import type {Lesson} from './kickoff-view.ts';

export type LocalPresentation={lesson?:Lesson;completeLesson?:()=>void;kits?:[boolean,boolean];side?:Side;season?:{title:string;fitness:number;save:(score:[number,number])=>string};
  clubResult?:(state:Snapshot,active:number,matchId:string)=>string};
export class MatchScreen {
  private settings:Settings;
  private visuals:Visuals;
  private autoGraphics:boolean;
  private frameLimit:number;
  private trainer:MatchTrainer;
  private drill:Drill='free';
  private lessonStart?:{id:number;x:number;y:number};
  private lessonComplete=false;
  private autoEligible=false;
  private idleTicks=0;
  private autoPlaying=false;
  private sheets?:[Sheet,Sheet];
  private scorer:HTMLElement;
  private playerName:HTMLElement;
  private refereeBanner:HTMLElement;
  private refereeUntil=0;
  private setPieceHud:HTMLElement;
  private seriesHud:HTMLElement;
  private restartKey='';
  private seriesKey='';
  private aim={x:0,y:0};
  private nearbyNames:HTMLElement[];
  private scorerUntil=0;
  private lastGoal?:Snapshot[];
  private sound:Sound;
  private screen:HTMLElement;
  private pitch:Pitch;
  private touchLayout='';
  private diagnostic?:HTMLOutputElement;
  private local?:LocalPresentation;
  private controls:Controls;
  private match?:Match;
  private localMatchId=requestId();
  private online?:Online;
  private leave:()=>void;
  private side:Side;
  private prior?:Snapshot;
  private current?:Snapshot;
  private received=0;
  private frame=0;
  private last=0;
  private fps=0;
  private left=0;
  private hud='';
  private scoreHud='';
  private athleteHud='';
  private lastEvent=-1;
  private eventLog:MatchEvent[]=[];
  private lastOwner=-1;
  private possessionSide:Side=0;
  private recent='';
  private toastUntil=0;
  private paused=false;
  private result=false;
  private teamMenu=false;
  private teamBusy=false;
  private teamMessage='';
  private teamKey='';
  private teamButton:HTMLButtonElement;
  private disconnected='';
  private reward='';
  private lastInput:Input=emptyInput;
  private budgetSeconds=0;
  private budgetFrames=0;
  private history:Snapshot[]=[];
  private replay?:{frames:Snapshot[];start:number;duration:number};
  constructor(settings:Settings,sound:Sound,leave:()=>void,config:Partial<Config>,sheets?:[Sheet,Sheet],online?:Online,local?:LocalPresentation){
    this.settings=settings;this.sound=sound;this.leave=leave;this.online=online;this.side=online?.side??local?.side??0;
    this.sound.menu(false);
    this.local=local;
    this.autoEligible=settings.autoPlay&&!online&&!local?.clubResult&&!local?.season&&!config.practice&&!config.local&&!config.shootout;
    const touchDevice=matchMedia('(pointer: coarse)').matches;
    const quality=touchDevice?(settings.mobileQuality??'Auto'):settings.quality;
    this.autoGraphics=quality==='Auto';this.frameLimit=touchDevice?(settings.mobileFps??60):settings.fps;
    this.visuals={...settings,touchDevice,playerSize:clamp(settings.playerSize||112,90,145),
      quality:quality==='Auto'?(touchDevice?'Low':'Medium'):quality};
    this.sheets=sheets;
    if(!online){
      this.match=new Match(config,sheets,this.side===1?[false,true]:undefined);
      if(local?.season)for(const p of this.match.players)if(p.team===this.side)p.stamina=local.season.fitness;
      if(local?.lesson){
        this.drill=local.lesson.drill;
        this.match.preparePractice(this.drill);
        const player=this.match.players[this.match.selected[0]];
        this.lessonStart={id:player.id,x:player.x,y:player.y};
      }
      this.current=this.match.snapshot();
    }
    this.screen=document.createElement('section');this.screen.className='match-screen';
    this.screen.classList.toggle('mirrored-touch',settings.mirrorTouch);
    if(local?.lesson)this.screen.dataset.lesson=local.lesson.id;
    this.screen.dataset.quality=this.visuals.quality;this.screen.dataset.fps=String(this.frameLimit);
    this.screen.style.setProperty('--touch-scale',String(settings.touch/100));
    this.screen.style.setProperty('--touch-alpha',String(settings.opacity/100));
    this.screen.innerHTML=`<header class="match-header"><button class="icon-btn" data-game="exit" aria-label="Leave match">${icon('arrow').replace('<svg','<svg class="rotate"')}</button><div class="match-heading"><strong>${online?esc(online.label):local?.season?esc(local.season.title):local?.clubResult?'Play for Club':config.practice?'Practice Arena':config.local?'Local Multiplayer':'Kickoff'}</strong><small>${online?'Online match':config.practice?'Free training':this.current?.config.gameplay??'Match'}</small></div><span id="net-indicator"></span>
      ${local?.lesson?'<button class="btn glass arena-tools" data-game="retry-lesson">Retry</button>':config.practice&&!online?'<button class="btn glass arena-tools" data-game="drills">Drills</button><button class="btn glass arena-tools" data-game="reset-drill" hidden>Reset drill</button>':''}
      <button class="btn glass arena-tools" data-game="team" hidden>Team</button><button class="icon-btn" data-game="pause" aria-label="Pause or open match menu">${icon('pause')}</button></header>
    <div class="stage">
      <canvas class="field-canvas" aria-label="Football pitch" data-pitch="2D" tabindex="0"></canvas>
      <div class="match-score" data-score></div><span class="auto-play-status" data-auto-status hidden>Auto Play</span>
      ${local?.lesson?`<aside class="lesson-guide"><strong>${esc(local.lesson.title)}</strong><span>${esc(local.lesson.tip)} ${esc(this.lessonHint(local.lesson,settings.keys,touchDevice))}</span></aside>`:''}
      <div class="match-notice" data-notice aria-live="polite"></div>
      <aside class="referee-banner" data-referee hidden aria-live="polite"></aside>
      <aside class="set-piece-hud" data-set-piece hidden aria-live="polite"></aside>
      <aside class="series-hud" data-series hidden></aside>
      <aside class="match-scorer" data-scorer hidden aria-live="polite"></aside>
      <span class="player-nameplate selected" data-player-name aria-hidden="true" hidden></span>
      <span class="player-nameplate nearby" data-nearby-name aria-hidden="true" hidden></span>
      <span class="player-nameplate nearby" data-nearby-name aria-hidden="true" hidden></span>
      ${trainerMarkup}
      <button class="replay-skip btn glass" data-game="skip-replay" hidden>Skip replay</button>
      <div class="touch-controls" ${online?.side===null?'hidden':''}><div class="joystick" aria-label="Virtual movement joystick"><span></span></div>
      <div class="touch-actions">
      <button data-slot-control="topLeft" data-control="through">THROUGH</button><button data-slot-control="topRight" data-control="shot">SHOOT</button>
      <button data-slot-control="bottomLeft" data-control="pass">PASS</button><button data-slot-control="bottomRight" data-control="sprintSkill">SPRINT &amp; SKILL</button></div></div>
    </div>
    <footer class="match-footer"><div class="athlete-hud" data-athlete></div><canvas class="radar" width="130" height="70" aria-label="Match radar"></canvas><div class="field-help">${icon('keyboard',17)} <span data-key-hints></span><span class="field-tactic" data-tactic></span></div></footer>
    <div class="match-overlay" hidden></div>`;
    document.body.append(this.screen);document.body.classList.add('in-match');
    const surface=this.screen.querySelector<HTMLCanvasElement>('.field-canvas')!;
    this.pitch=new Pitch(surface,this.screen.querySelector('.radar')!);
    this.scorer=this.screen.querySelector('[data-scorer]')!;
    this.teamButton=this.screen.querySelector('[data-game="team"]')!;
    this.playerName=this.screen.querySelector('[data-player-name]')!;
    this.refereeBanner=this.screen.querySelector('[data-referee]')!;
    this.setPieceHud=this.screen.querySelector('[data-set-piece]')!;
    this.seriesHud=this.screen.querySelector('[data-series]')!;
    this.nearbyNames=Array.from(this.screen.querySelectorAll('[data-nearby-name]'));
    this.trainer=new MatchTrainer(this.screen);
    this.controls=new Controls(settings.keys,this.screen,surface,()=>this.toggle(),{
      active:()=>!this.paused&&!this.result&&!this.replay&&!this.disconnected&&this.online?.side!==null&&!document.hidden,
      defending:index=>this.defending(index===0?this.side:1),
      sensitivity:settings.sensitivity/100,touchSkills:settings.touchSkills,swapPadKick:settings.swapPadKick,
    });
    this.controls.focus();
    if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).has('controls')){
      this.diagnostic=document.createElement('output');this.diagnostic.className='control-diagnostic';this.diagnostic.dataset.controls='';
      this.screen.querySelector('.stage')!.append(this.diagnostic);
    }
    this.screen.addEventListener('click',e=>{
      const name=(e.target as HTMLElement).closest<HTMLElement>('[data-game]')?.dataset.game ??
        (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if(name==='pause'||name==='resume')this.toggle();
      if(name==='team')this.openTeam();
      if(name==='close-team')this.closeTeam();
      if(name?.startsWith('apply-plan:'))void this.teamCommand({type:'plan',slot:Number(name.slice(11))});
      if(name?.startsWith('cancel-sub:'))void this.teamCommand({type:'cancel-sub',out:Number(name.slice(11))});
      if(name==='exit')this.exit();
      if(name==='skip-replay')this.finishReplay();
      if(name==='drills')this.showDrills();
      if(name==='events')this.showEvents();
      if(name==='back-report'&&this.current)this.showResult(this.current,false);
      if(name==='reset-drill'||name==='retry-lesson')this.beginDrill(this.drill);
      if(name?.startsWith('drill:')){
        const drill=drills.find(d=>d.id===name.slice(6));
        if(drill)this.beginDrill(drill.id);
      }
      if(name==='replay-last'&&this.lastGoal){
        this.paused=false;this.overlay().hidden=true;this.startReplay(this.lastGoal,performance.now());
      }
      if(name==='restart'&&this.match){this.match=new Match(this.match.config,sheets,this.side===1?[false,true]:undefined);this.result=false;this.paused=false;this.lastEvent=-1;
        this.current=this.match.snapshot();this.lastOwner=-1;this.possessionSide=0;
        this.localMatchId=requestId();this.reward='';this.lastGoal=undefined;
        this.refereeUntil=0;this.scorerUntil=0;this.toastUntil=0;
        this.eventLog=[];this.history=[];this.finishReplay();this.overlay().hidden=true;}
    });
    this.screen.addEventListener('submit',event=>{
      const form=event.target as HTMLFormElement;
      if(!form.hasAttribute('data-match-sub'))return;
      event.preventDefault();
      const data=new FormData(form);
      void this.teamCommand({type:'sub',out:Number(data.get('out')),incoming:String(data.get('in')??'')});
    });
    this.screen.addEventListener('change',event=>{
      const element=event.target as HTMLSelectElement;
      if(element.name==='out'&&element.form?.hasAttribute('data-match-sub'))this.filterReserves();
    });
    this.frame=requestAnimationFrame(this.loop);
  }
  private showEvents(){
    if(!this.current)return;
    if(!this.result){this.paused=true;this.clearControls();}
    const overlay=this.overlay();overlay.hidden=false;
    const lastTick=this.eventLog.at(-1)?.tick??-1;
    const events=[...this.eventLog,...this.current.events.filter(event=>event.tick>lastTick)];
    overlay.innerHTML=`<div class="match-dialog"><h2>Match events</h2>${matchTimeline({...this.current,events})}
      <div class="row">${this.result?btn('Back to report','back-report'):btn('Resume','resume','primary','play')}</div></div>`;
  }
  private showDrills(){
    if(!this.match?.config.practice)return;
    this.paused=true;this.controls.reset();
    const overlay=this.overlay();overlay.hidden=false;
    overlay.innerHTML=`<div class="match-dialog drill-dialog"><h2>Practice drills</h2><div class="drill-list">${drills.map(d=>
      `<button class="drill" data-game="drill:${d.id}"><strong>${d.name}</strong><span>${d.tip}</span></button>`).join('')}</div>
      <div class="row">${btn('Resume','resume','primary','play')}</div></div>`;
  }
  private beginDrill(drill:Drill){
    if(!this.match?.config.practice)return;
    this.drill=drill;this.match=new Match(this.match.config,this.sheets);this.match.preparePractice(drill);
    this.current=this.match.snapshot();this.result=false;this.paused=false;
    this.history=[];this.lastGoal=undefined;this.lastEvent=-1;this.eventLog=[];this.scorerUntil=0;this.recent='';this.toastUntil=0;
    this.finishReplay();this.overlay().hidden=true;
    const reset=this.screen.querySelector<HTMLButtonElement>('[data-game="reset-drill"]');
    if(reset)reset.hidden=drill==='free';
    if(this.local?.lesson){
      const player=this.match.players[this.match.selected[0]];
      this.lessonStart={id:player.id,x:player.x,y:player.y};this.lessonComplete=false;
    }
  }
  private startReplay(frames:Snapshot[],now:number){
    this.clearControls();
    this.replay={frames,start:now,duration:Math.max(1000,(frames.at(-1)!.tick-frames[0].tick)*2000/60)};
    this.screen.querySelector<HTMLButtonElement>('[data-game="skip-replay"]')!.hidden=false;
  }
  private overlay(){return this.screen.querySelector<HTMLElement>('.match-overlay')!;}
  latency(ms:number){this.screen.querySelector('#net-indicator')!.innerHTML=icon('signal',16)+' <span>'+Math.round(ms)+' ms</span>';}
  connection(message:string){
    if(this.disconnected!==message)this.clearControls();
    this.disconnected=message;
  }
  rewards(message:string){
    this.reward=message;
    const target=this.screen.querySelector('[data-reward]');if(target)target.textContent=message;
  }
  update(snapshot:Snapshot){
    if(this.current?.phase==='Full-time'&&snapshot.phase!=='Full-time'){
      this.result=false;this.lastEvent=-1;this.eventLog=[];this.paused=false;this.reward='';this.overlay().hidden=true;
      this.clearControls();this.controls.focus();
    }
    this.prior=this.current;this.current=snapshot;this.received=performance.now();
  }
  private loop=(now:number)=>{
    this.frame=requestAnimationFrame(this.loop);
    const delta=this.last?Math.min(.15,(now-this.last)/1000):0;this.last=now;this.left+=delta;
    if(this.autoGraphics&&this.frameLimit===60&&this.visuals.quality==='Medium'&&!document.hidden&&!this.paused&&delta>0){
      this.budgetSeconds+=delta;this.budgetFrames++;
      if(this.budgetSeconds>=1.8){
        if(this.budgetFrames/this.budgetSeconds<56){
          this.visuals.quality='Low';this.screen.dataset.quality='Low';
        }
        this.budgetSeconds=0;this.budgetFrames=0;
      }
    }
    let advanced=false;
    while(this.left>=STEP){
      this.left-=STEP;
      if(this.match&&!this.paused&&!this.result&&!this.replay){
        this.lastInput=this.controls.read();
        this.updateAutoPlay(this.lastInput);
        this.previewPenaltyAim(this.current,this.lastInput);
        this.match.step(this.side===1?[emptyInput,this.lastInput]:[this.lastInput,this.match.config.local?this.controls.read(1):emptyInput]);
        advanced=true;
        if(this.settings.motion&&this.match.phase==='In play'&&this.match.tick%5===0){
          this.history.push(this.match.snapshot());
          if(this.history.length>52)this.history.shift();
        }
      }
      if(this.match&&this.paused&&!this.result)this.controls.read();
      if(this.online?.side!==null&&this.online&&!this.result){
        this.lastInput=this.controls.read();
        this.previewPenaltyAim(this.current,this.lastInput);
        this.online.send(this.lastInput);
      }
    }
    const drawFrame=now+1>=this.fps;
    if(advanced&&(drawFrame||this.match?.phase==='Full-time'))
      this.current=this.match!.snapshot();
    if(!drawFrame)return;
    const frameInterval=1000/this.frameLimit;
    this.fps=Math.max(this.fps+frameInterval,now+1);
    const s=this.current;if(!s)return;
    this.updateTouchLayout();
    if(this.diagnostic){
      const p=s.players[s.selected[this.side]];
      this.diagnostic.value=JSON.stringify({phase:s.phase,paused:this.paused,replay:Boolean(this.replay),tick:s.tick,
        selected:p?.id,x:p?.x,y:p?.y,vx:p?.vx,vy:p?.vy,owner:s.ball.owner,input:this.lastInput,event:this.controls.lastEvent,
        charge:s.charge?.[this.side],power:s.power[this.side],shots:s.stats[this.side].shots,passes:s.stats[this.side].passes,
        score:s.score,action:p?.action,ack:s.ack[this.side]});
    }
    const team=s.management?.[this.side];
    const hideTeam=!team||s.phase==='Full-time'||Boolean(s.shootout)||this.online?.side===null;
    if(this.teamButton.hidden!==hideTeam)this.teamButton.hidden=hideTeam;
    if(s.phase==='Full-time'&&!this.result){this.result=true;this.teamMenu=false;this.showResult(s);}
    if(this.teamMenu&&!this.teamBusy&&team&&JSON.stringify(team)!==this.teamKey)this.paintTeam(team);
    this.checkLesson(s);
    if(!this.result){
      const kicker=s.players[this.lastOwner];
      if(s.ball.owner<0&&kicker?.action==='kick')this.sound.play('Pass');
      this.lastOwner=s.ball.owner;
      const since=this.lastEvent;
      for(const ev of s.events){
        if(ev.tick<=since)continue;
        this.eventLog.push(ev);
        if(this.eventLog.length>256)this.eventLog.shift();
        const cardEvent=ev.type==='Yellow card'||ev.type==='Red card';
        this.sound.play(ev.decision&&!cardEvent?'Whistle':ev.type);
        if(ev.decision){
          this.refereeBanner.innerHTML=decisionMarkup(ev,s);
          this.refereeUntil=now+3400;
        }
        if(ev.type==='Goal'&&!this.online&&!this.local?.lesson&&this.settings.motion&&this.history.length>=12){
          this.lastGoal=[...this.history.slice(-33),s];this.history=[];
          this.startReplay(this.lastGoal,now);
        }
        if(ev.type==='Goal'){
          this.scorerUntil=now+4650;
          const clock=ev.minute??Math.min(90,1+Math.floor(s.clock/60));
          const portrait=ev.card&&showcase[ev.card]?.portrait;
          this.scorer.classList.toggle('has-portrait',Boolean(portrait));
          this.scorer.innerHTML=`${portrait?`<img src="${portrait}" alt="">`:''}<span>${ev.ownGoal?'OWN GOAL':'GOAL'} · ${clock}′</span><strong>${esc(ev.player??getClub(s.config,ev.team).name)}</strong><small>${esc([ev.position,ev.number?'No. '+ev.number:'',ev.assist?'Assist: '+ev.assist:''].filter(Boolean).join(' · '))}</small>`;
        }
        if(ev.decision){this.recent='';this.toastUntil=0;}
        else if(ev.detail&&this.settings.trainer!=='Off'){this.recent=ev.detail;this.toastUntil=now+1350;}
        else if(!['Shot','Finesse shot','Aerial shot','Save','Goal'].includes(ev.type)){
          this.recent=ev.type+(ev.player?' · '+ev.player:'');
          this.toastUntil=now+1900;
        }
        this.lastEvent=Math.max(this.lastEvent,ev.tick);
      }
      const notice=this.disconnected || (this.replay?'INSTANT REPLAY · 0.5×':s.keeperCountdown?'Goalkeeper · '+s.keeperCountdown+' s':now<this.toastUntil?this.recent:s.phase==='In play'||s.restart?'':s.phase);
      const hud=[s.score,s.phase,Math.floor(s.clock),s.selected,Math.round(s.players[s.selected[this.side]]?.stamina??0),Math.round(s.power[this.side]*100),s.tactics[this.side],team?.active,team?.captain,notice].join('|');
      if(hud!==this.hud){this.hud=hud;this.renderHud(s,notice);}
    }
    this.scorer.hidden=this.result||now>=this.scorerUntil;
    this.refereeBanner.hidden=this.paused||this.result||Boolean(this.replay)||now>=this.refereeUntil;
    this.renderSetPiece(s);
    let view=this.online?this.interpolate(s,now):s;
    if(this.replay){
      const {frames,start,duration}=this.replay, t=Math.max(0,now-start)/duration;
      if(t>=1)this.finishReplay();
      else{
        const index=t*(frames.length-1),a=frames[Math.floor(index)],b=frames[Math.ceil(index)],f=index%1;
        const blend=(u:number,v:number)=>u+(v-u)*f;
        view={...s,tick:b.tick,players:b.players.map((p,i)=>({...p,x:blend(a.players[i].x,p.x),y:blend(a.players[i].y,p.y)})),
          ball:{...b.ball,x:blend(a.ball.x,b.ball.x),y:blend(a.ball.y,b.ball.y),z:blend(a.ball.z,b.ball.z)}};
      }
    }
    const guide=this.settings.aimGuide&&!this.replay&&!this.paused&&!this.result&&this.online?.side!==null&&this.online?.label!=='Ranked Rivals';
    this.pitch.draw(view,this.side,this.visuals,now,Boolean(this.replay),guide?this.lastInput:undefined,this.local?.kits);
    const drill=drills.find(d=>d.id===this.drill);
    const player=view.players[view.selected[this.side]];
    const anchor=player&&!player.out?this.pitch.locate?.(player):undefined;
    const obscured=this.paused||Boolean(this.replay)||this.result||this.online?.side===null;
    const card=player?(byId.get(player.card)??featuredCards.get(player.card)):undefined;
    const meterAbove=(this.settings.meter==='Above player'||this.settings.meter==='Both')&&s.power[this.side]>0;
    this.playerName.hidden=!anchor||!card||obscured||this.settings.playerLabels==='Off';
    if(anchor&&card&&!this.playerName.hidden){
      this.placeName(this.playerName,`${card.number} ${card.name.split(' ').at(-1)}`,anchor.x,anchor.head-(meterAbove?29:10));
    }
    let nameCount=0;
    if(anchor&&player&&!obscured&&this.settings.playerLabels==='Nearby'){
      const carrier=view.ball.owner;
      const candidates=view.players.filter(p=>!p.out&&p.id!==player.id&&(p.team===this.side||p.id===carrier))
        .map(p=>({p,distance:Math.hypot(p.x-player.x,p.y-player.y)}))
        .filter(({p,distance})=>p.id===carrier||distance<180)
        .sort((a,b)=>Number(b.p.id===carrier)-Number(a.p.id===carrier)||a.distance-b.distance);
      const placed=[anchor];
      for(const {p} of candidates){
        const point=this.pitch.locate(p),other=byId.get(p.card)??featuredCards.get(p.card);
        if(!point||!other||placed.some(mark=>Math.abs(mark.x-point.x)<98&&Math.abs(mark.head-point.head)<28))continue;
        this.placeName(this.nearbyNames[nameCount++],other.name.split(' ').at(-1)!,point.x,point.head-7);
        placed.push(point);
        if(nameCount===this.nearbyNames.length)break;
      }
    }
    for(let i=nameCount;i<this.nearbyNames.length;i++)this.nearbyNames[i].hidden=true;
    this.trainer.update(s,this.side,this.settings.trainer??'Beginner',this.settings.meter??'HUD',this.settings.keys,this.visuals.touchDevice,
      anchor,obscured,
      !s.restart&&!this.local?.lesson&&this.online?.label!=='Ranked Rivals',!this.local?.lesson&&drill&&drill.id!=='free'?{name:drill.name,tip:drill.tip,success:s.events.some(e=>e.type===drill.success&&e.team===0)}:undefined);
  };
  private lessonHint(lesson:Lesson,keys:Bindings,touch:boolean){
    const key=(name:keyof Bindings)=>bindingLabel(keys[name]);
    if(lesson.id==='move')return touch?'Push the joystick.':`${key('up')}${key('left')}${key('down')}${key('right')} to move.`;
    if(lesson.id==='sprint')return touch?'Hold Sprint & Skill.':`Hold ${key('sprint')}.`;
    return touch?(lesson.id==='pass'?'Hold Pass and release.':'Hold Shoot and release.'):
      `Hold ${key(lesson.id==='pass'?'pass':'shot')} and release.`;
  }
  private checkLesson(s:Snapshot){
    const lesson=this.local?.lesson,start=this.lessonStart;
    if(!lesson||!start||this.lessonComplete)return;
    const player=s.players[start.id];
    const distance=Math.hypot(player.x-start.x,player.y-start.y);
    const complete=lesson.id==='move'?distance>=100:
      lesson.id==='sprint'?distance>=85&&Boolean(this.lastInput.bits&buttons.sprint)&&Math.hypot(player.vx,player.vy)>55:
      lesson.id==='pass'?s.stats[0].complete>0:s.score[0]>0;
    if(!complete)return;
    this.lessonComplete=true;this.local?.completeLesson?.();this.paused=true;this.clearControls();
    const overlay=this.overlay();overlay.hidden=false;
    overlay.innerHTML=`<div class="match-dialog"><h2>Lesson complete</h2><p>${esc(lesson.title)}</p>
      <div class="row">${btn('Continue','exit','primary','check')}</div></div>`;
  }
  private previewPenaltyAim(s:Snapshot|undefined,input:Input){
    if(s?.restart?.kind!=='Penalty'||s.restart.side!==this.side){
      if(this.aim.x||this.aim.y)this.aim={x:0,y:0};
      return;
    }
    if(s.restart.ready){
      this.aim.x=clamp(this.aim.x+input.x*STEP*1.65,-1,1);
      this.aim.y=clamp(this.aim.y-input.y*STEP*1.45,-1,1);
    }
  }
  private renderSetPiece(s:Snapshot){
    const piece=s.restart;
    this.setPieceHud.hidden=!piece||this.paused||this.result;
    this.seriesHud.hidden=!s.shootout||this.paused||this.result;
    const series=s.shootout;
    this.screen.classList.toggle('in-shootout',Boolean(series));
    const seriesKey=series?[series.turn,series.taker,...series.results].join('|'):'';
    if(seriesKey!==this.seriesKey){this.seriesKey=seriesKey;this.seriesHud.innerHTML=shootoutBoard(s,this.side);}
    if(!piece||this.setPieceHud.hidden){this.restartKey='';return;}
    const taking=piece.side===this.side,penalty=piece.kind==='Penalty';
    const p=s.players[piece.taker],card=p&&byId.get(p.card);
    const keys=this.settings.keys, key=(name:keyof Bindings)=>bindingLabel(keys[name]);
    const power=Math.round(s.power[piece.side]*100);
    const state=[piece.kind,piece.ready,piece.taker,power,Math.round(this.aim.x*20),Math.round(this.aim.y*20)].join('|');
    if(state===this.restartKey)return;
    this.restartKey=state;
    const touch=this.visuals.touchDevice;
    let hint=taking?(touch?'Aim with the joystick. Hold a kick button and release.':`Aim with ${key('up')}${key('left')}${key('down')}${key('right')}. Hold ${key('pass')} or ${key('shot')}, then release.`):
      (touch?'Position your defender. Tap Slide to jump at a free kick.':`Move or ${key('switch')} to select a defender. ${key('stand')} jumps at a free kick.`);
    if(piece.kind==='Throw-in'&&taking)hint=touch?'Aim with the joystick. Hold Pass and release to throw.':`Aim, then hold ${key('pass')} and release to throw.`;
    if(penalty)hint=taking?(touch?'Use the joystick to aim. Hold Shoot and release.':`Aim with ${key('up')}${key('left')}${key('down')}${key('right')}. Hold ${key('shot')} and release.`):
      touch?'Move along the line. Tap Dive as the shot comes.':`${key('left')} / ${key('right')} to position · ${key('stand')} to dive · ${key('up')} / ${key('down')} for save height`;
    const target=penalty&&taking?`<div class="penalty-target" aria-label="Private aiming target"><i style="left:${50+this.aim.x*44}%;top:${60-this.aim.y*33}%"></i></div>`:'';
    this.setPieceHud.innerHTML=`${target}<strong>${restartName(piece.kind)}${card?' · '+esc(card.name):''}</strong>
      <small>${piece.ready?esc(hint):'Wait for the signal.'}</small>${taking?`<div class="set-piece-meter" role="meter" aria-label="Set piece power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${power}"><i style="width:${power}%"></i><span>${power}%</span></div>`:''}`;
  }
  private placeName(element:HTMLElement,label:string,x:number,y:number){
    element.hidden=false;
    if(element.textContent!==label)element.textContent=label;
    element.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
  }
  private finishReplay(){
    this.replay=undefined;
    this.screen.querySelector<HTMLButtonElement>('[data-game="skip-replay"]')!.hidden=true;
    this.clearControls();
    this.controls.focus();
  }
  private updateAutoPlay(input:Input){
    if(!this.autoEligible||!this.match)return;
    const active=!input.cancel&&Boolean(input.x||input.y||input.bits);
    if(active||this.match.phase!=='In play'||input.cancel){
      this.idleTicks=0;this.setAutoPlay(false);return;
    }
    if(++this.idleTicks===600)this.setAutoPlay(true);
  }
  private setAutoPlay(enabled:boolean){
    if(this.autoPlaying===enabled||!this.match)return;
    this.autoPlaying=enabled;this.match.human[this.side]=!enabled;
    this.match.cancelInput(this.side);
    this.screen.querySelector<HTMLElement>('[data-auto-status]')!.hidden=!enabled;
  }
  private clearControls(){
    this.idleTicks=0;this.setAutoPlay(false);
    this.controls.reset();
    this.match?.cancelInput(0);this.match?.cancelInput(1);
  }
  private defending(side:Side){
    const state=this.match??this.current;
    const restart=this.current?.restart;
    if(restart)return restart.side!==side;
    if(this.current?.penaltyLive!==undefined)return this.current.penaltyLive!==side;
    const owner=state?.players[state.ball.owner];
    if(owner)this.possessionSide=owner.team;
    return this.possessionSide!==side;
  }
  private updateTouchLayout(){
    const defending=this.defending(this.side);
    const piece=this.current?.restart?.kind;
    const penalty=piece==='Penalty'||this.current?.penaltyLive!==undefined;
    const layout=(penalty?'Penalty':piece??'Play')+(defending?' Defense':' Attack');
    if(this.touchLayout===layout)return;
    const restartChanged=this.touchLayout&&this.touchLayout.split(' ')[0]!==layout.split(' ')[0];
    this.touchLayout=layout;
    if(restartChanged)this.clearControls();
    type Slot=[HTMLElement['dataset']['control'],string];
    const openPlay:Slot[]=defending?[['press','2ND DEF'],['slide','SLIDE'],['switch','SWITCH'],['sprintSkill','SPRINT & TACKLE']]:
      [['through','THROUGH'],['shot','SHOOT'],['pass','PASS'],['sprintSkill','SPRINT & SKILL']];
    const empty:Slot=[undefined,''];
    const labels=penalty?[empty,defending?['stand','DIVE']:['shot','TAKE'],empty,empty]:
      piece?defending?[empty,piece==='Free kick'||piece==='Indirect free kick'||piece==='Offside'?['stand','JUMP']:empty,empty,empty]:
        [piece==='Corner'||piece==='Free kick'?['cross','CROSS']:empty,piece==='Free kick'?['shot','SHOOT']:empty,
          ['pass',piece==='Throw-in'?'THROW':'PASS'],empty]:openPlay;
    for(const [i,slot] of ['topLeft','topRight','bottomLeft','bottomRight'].entries()){
      const b=this.screen.querySelector<HTMLButtonElement>(`[data-slot-control="${slot}"]`)!;
      const [key,label]=labels[i];
      if(key)b.dataset.control=key;
      b.textContent=label;b.hidden=!key;
    }
    const key=(name:keyof Bindings)=>bindingLabel(this.settings.keys[name]);
    const move=(['up','left','down','right'] as const).map(key).join('')+' Move';
    const hints=penalty?defending?[move,key('stand')+' Dive',key('pause')+' Pause']:[move,key('shot')+' Take',key('pause')+' Pause']:
      defending?[move,key('sprint')+' Sprint',key('stand')+' Tackle',key('slide')+' Slide',key('switch')+' Switch']:
      [move,key('sprint')+' Sprint',key('shot')+' Shoot',key('pass')+' Pass',key('close')+' Dribble'];
    this.screen.querySelector('[data-key-hints]')!.textContent=hints.join(' · ');
  }
  private interpolate(state:Snapshot,now:number):Snapshot {
    const back=this.prior;
    if(!back||back.phase!==state.phase||Math.abs(back.tick-state.tick)>12)return state;
    const fraction=clamp((now-this.received)/68,0,1);
    const blend=(a:number,b:number)=>a+(b-a)*fraction;
    const latest=state.selected[this.side];
    return {...state,players:state.players.map((p,i)=>{
      const a=back.players[i]??p,local=p.id===latest&&this.online?.side!==null&&!this.paused&&state.phase==='In play';
      const predicted=local ? Math.min(.055,(now-this.received)/1000+.018):0;
      const x=local?p.x:blend(a.x,p.x),y=local?p.y:blend(a.y,p.y);
      return {...p,x:x+this.lastInput.x*predicted*Math.abs(p.vx),y:y+this.lastInput.y*predicted*Math.abs(p.vy)};
    }),ball:{...state.ball,x:blend(back.ball.x,state.ball.x),y:blend(back.ball.y,state.ball.y),z:blend(back.ball.z,state.ball.z)}};
  }
  private renderHud(s:Snapshot,notice:string){
    const a=getClub(s.config,0),b=getClub(s.config,1),player=s.players[s.selected[this.side]],card=player?(byId.get(player.card)??featuredCards.get(player.card)):undefined;
    const min=Math.floor(s.clock/60),sec=Math.floor(s.clock%60);
    const scoreHud=[s.score,s.config.teams,s.config.practice,min,sec].join('|');
    if(scoreHud!==this.scoreHud){
      this.scoreHud=scoreHud;
      this.screen.querySelector('[data-score]')!.innerHTML=`<div class="score-side" style="--kit:${a.main}"><i></i><span>${a.short}</span><b>${s.score[0]}</b></div><strong>${s.config.practice?'PRACTICE':String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')}</strong><div class="score-side away" style="--kit:${b.main}"><b>${s.score[1]}</b><span>${b.short}</span><i></i></div>`;
    }
    const notify=this.screen.querySelector<HTMLElement>('[data-notice]')!;
    notify.textContent=notice;notify.classList.toggle('visible',!!notice);
    const footerPower=!this.settings.meter||this.settings.meter==='HUD'||this.settings.meter==='Both';
    const athlete=this.screen.querySelector('[data-athlete]')!;
    const team=s.management?.[this.side];
    const captain=team?.captain===card?.id&&Boolean(card);
    if(card&&player&&this.athleteHud!==card.id+captain){
      const portrait=showcase[card.id]?.portrait;
      athlete.innerHTML=`<div class="athlete-identity">${portrait?`<img src="${esc(portrait)}" alt="">`:''}<b>${card.number}</b></div><div><strong title="${esc(card.name)}">${captain?'C · ':''}${esc(card.name)}</strong><div class="meter"><span></span></div>${footerPower?'<div class="meter power"><span></span></div>':''}</div>`;
      this.athleteHud=card.id+captain;
    }
    const stamina=athlete.querySelector<HTMLElement>('.meter:not(.power) span');
    const power=athlete.querySelector<HTMLElement>('.meter.power span');
    if(stamina&&player)stamina.style.width=Math.round(player.stamina)+'%';
    if(power)power.style.width=Math.round(s.power[this.side]*100)+'%';
    this.screen.querySelector('[data-tactic]')!.textContent=(team?.active!=null?team.plans[team.active]?.name:undefined)??s.tactics[this.side];
  }
  private openTeam(){
    const team=this.current?.management?.[this.side];
    if(!team||this.result||this.replay||this.online?.side===null)return;
    this.teamMenu=true;this.teamMessage='';this.paused=true;this.clearControls();
    this.paintTeam(team);
  }
  private paintTeam(team:MatchTeamView){
    if(!this.current)return;
    this.teamKey=JSON.stringify(team);
    this.overlay().hidden=false;
    this.overlay().innerHTML=matchTeamPanel(this.current,this.side,team,this.teamMessage);
    this.filterReserves();
  }
  private filterReserves(){
    const form=this.screen.querySelector<HTMLFormElement>('[data-match-sub]');
    if(!form)return;
    const out=form.elements.namedItem('out') as HTMLSelectElement;
    const bench=form.elements.namedItem('in') as HTMLSelectElement;
    for(const option of bench.options)option.disabled=option.dataset.keeper!==out.selectedOptions[0]?.dataset.keeper;
    if(bench.selectedOptions[0]?.disabled)bench.selectedIndex=Array.from(bench.options).findIndex(option=>!option.disabled);
  }
  private closeTeam(){
    this.teamMenu=false;this.paused=false;this.overlay().hidden=true;this.clearControls();this.controls.focus();
  }
  private async teamCommand(command:TeamCommand){
    if(!this.teamMenu||!this.current||this.teamBusy||this.result)return;
    this.teamBusy=true;
    let team=this.current.management?.[this.side];
    try{
      if(this.match){
        this.match.manageTeam(this.side,command);this.current=this.match.snapshot();
        team=this.current.management?.[this.side];
      }else if(this.online)team=await this.online.manage(command);
      this.teamMessage=command.type==='plan'?'Game Plan updated.':command.type==='cancel-sub'?'Substitution cancelled.':
        team?.pending.some(p=>p.out===command.out)?'Substitution queued for the next stoppage.':'Substitution made.';
    }catch(error){this.teamMessage=(error as Error).message;}
    finally{this.teamBusy=false;if(this.teamMenu&&team)this.paintTeam(team);}
  }
  private toggle(){
    if(this.result||this.lessonComplete)return;
    if(this.teamMenu){this.closeTeam();return;}
    if(this.replay){this.finishReplay();return;}
    this.paused=!this.paused;this.clearControls();
    const layer=this.overlay();layer.hidden=!this.paused;
    if(!this.paused){this.controls.focus();return;}
    const hint=(key:keyof Bindings,label:string)=>`<span><kbd>${esc(bindingLabel(this.settings.keys[key]))}</kbd> ${label}</span>`;
    layer.innerHTML=`<div class="match-dialog"><h2>${this.online?'Match menu':'Match paused'}</h2><p>${this.online?'Online play continues while this menu is open.':'Take a breath and get back on the pitch.'}</p>
      <div class="help-grid">${hint('pass','Ground pass')}${hint('stand','Standing tackle / dive')}${hint('shot','Hold, release to shoot')}${hint('through','Through ball')}${hint('cross','Cross')}${hint('close','Close dribble')}${hint('slide','Slide tackle')}${hint('shield','Shield / jockey')}${hint('switch','Switch footballer')}${hint('press','Teammate press')}${hint('rush','Keeper rush')}</div>
      ${this.match?.config.local?'<p>Player 2 uses the number pad or a second gamepad. Move with 8 / 4 / 2 / 6, pass with 1 and shoot with 3.</p>':''}
      <div class="row">${btn('Resume','resume','primary','play')}${this.lastGoal?btn('Last goal replay','replay-last'):''}${btn('Match events','events')}${btn('Leave match','exit','secondary','home')}</div></div>`;
  }
  private showResult(s:Snapshot,record=true){
    if(record&&s.score[0]!==s.score[1])this.sound.play(s.score[this.side]>s.score[this.side===0?1:0]?'Win':'Loss');
    if(record&&this.local?.season)this.reward=this.local.season.save([s.score[this.side],s.score[this.side===0?1:0]]);
    if(record&&this.match&&this.local?.clubResult)this.reward=this.local.clubResult(s,this.match.activeTicks[this.side],this.localMatchId);
    const layer=this.overlay();layer.hidden=false;
    const [a,b]=s.stats,total=a.poss+b.poss;
    const share=total?Math.round(a.poss/total*100):50;
    const accuracy=(v:typeof a)=>v.passes?Math.round(v.complete/v.passes*100)+'%':'–';
    const rows=[[share+'%','Possession',100-share+'%'],[a.shots,'Shots',b.shots],[a.target,'Shots aimed on target',b.target],[accuracy(a),'Pass accuracy',accuracy(b)],[a.tackles,'Tackles',b.tackles],[a.saves,'Saves',b.saves],[a.fouls,'Fouls',b.fouls]];
    const goals=s.events.filter(e=>e.type==='Goal');
    const clubMatch=Boolean(this.local?.clubResult||this.online?.label==='Play for Club'||this.online?.label==='Ranked Rivals');
    const award=clubMatch?earnings(s,this.side):undefined;
    layer.innerHTML=`<div class="match-dialog result-dialog"><span class="eyebrow">MATCH REPORT</span><h2>Full-time</h2>
      <div class="final-score"><span>${getClub(s.config,0).name}</span><strong>${s.score.join(' : ')}</strong><span>${getClub(s.config,1).name}</span></div>
      ${s.shootout?shootoutBoard(s,this.side):''}
      ${goals.length?`<p class="goals-list">${goals.map(e=>esc(e.player??'Goal')+(e.assist?' (assist '+esc(e.assist)+')':'')).join(' · ')}</p>`:''}
      <div class="stat-table">${rows.map(([l,key,r])=>`<div><b>${l}</b><span>${key}</span><b>${r}</b></div>`).join('')}</div>
      ${award?`<details class="match-earnings"><summary>Match earnings</summary>
        <p>Rewards require an eligible finish and active play.</p><dl>${award.items.map(([label,amount])=>`<div><dt>${label}</dt><dd>+${amount}</dd></div>`).join('')}
        <div><dt>Difficulty</dt><dd>×${award.multiplier}</dd></div><div><dt>Eligible total</dt><dd>${award.total} coins</dd></div></dl></details>`:''}
      <p class="reward-text" data-reward>${esc(this.reward || (this.online ? '' : 'Club rewards are available in Play for Club.'))}</p>
      <div class="row">${btn('Match events','events')}${this.match&&!this.local?.season?btn('Play again','restart','primary','play'):this.online?.label==='Private match'?btn('Back to lobby','exit','primary','home'):''}${this.online?.label==='Private match'?'':btn(this.local?.season?'Return to season':'Return to clubhouse','exit',this.local?.season?'primary':'secondary','home')}</div></div>`;
  }
  exit(){this.destroy();if(!this.result||this.online?.label!=='Private match')this.online?.leave();this.leave();}
  destroy(){cancelAnimationFrame(this.frame);this.controls.destroy();this.screen.remove();document.body.classList.remove('in-match');}
}
