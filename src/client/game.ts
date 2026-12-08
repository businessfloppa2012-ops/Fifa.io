import {Match,STEP,clamp,emptyInput,getClub} from '../shared/match.ts';
import type {Config,Input,Sheet,Side,Snapshot} from '../shared/match.ts';
import {drills} from '../shared/drills.ts';
import type {Drill} from '../shared/drills.ts';
import {byId} from '../shared/roster.ts';
import {featuredCards} from '../shared/featured.ts';
import {Pitch} from './render.ts';
import type {Visuals} from './render.ts';
import {Controls} from './input.ts';
import type {Bindings} from './input.ts';
import {btn,esc,icon} from './ui.ts';
import type {Sound} from './audio.ts';
import {MatchTrainer,trainerMarkup} from './trainer.ts';
import type {MeterPosition,TrainerMode} from './trainer.ts';

export interface Settings extends Omit<Visuals,'quality'|'touchDevice'> {volume:number;music:boolean;aimGuide:boolean;touch:number;opacity:number;sensitivity:number;fps:number;assist:boolean;
  keys:Bindings;quality:Visuals['quality']|'Auto';mobileQuality:Settings['quality'];mobileFps:number;
  trainer:TrainerMode;meter:MeterPosition;}
type Online={side:Side|null;send:(c:Input)=>void;leave:()=>void;label:string};
export type LocalPresentation={kits?:[boolean,boolean];side?:Side;season?:{title:string;fitness:number;save:(score:[number,number])=>string}};
export class MatchScreen {
  private settings:Settings;
  private visuals:Visuals;
  private autoGraphics:boolean;
  private frameLimit:number;
  private trainer:MatchTrainer;
  private drill:Drill='free';
  private sheets?:[Sheet,Sheet];
  private scorer:HTMLElement;
  private playerName:HTMLElement;
  private scorerUntil=0;
  private lastGoal?:Snapshot[];
  private sound:Sound;
  private screen:HTMLElement;
  private pitch:Pitch;
  private local?:LocalPresentation;
  private controls:Controls;
  private match?:Match;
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
  private lastEvent=0;
  private lastOwner=-1;
  private recent='';
  private toastUntil=0;
  private paused=false;
  private result=false;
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
    const touchDevice=matchMedia('(pointer: coarse)').matches;
    const quality=touchDevice?(settings.mobileQuality??'Auto'):settings.quality;
    this.autoGraphics=quality==='Auto';this.frameLimit=touchDevice?(settings.mobileFps??60):settings.fps;
    this.visuals={...settings,touchDevice,playerSize:clamp(settings.playerSize||112,90,145),
      quality:quality==='Auto'?(touchDevice?'Low':'Medium'):quality};
    this.sheets=sheets;
    if(!online){
      this.match=new Match(config,sheets,this.side===1?[false,true]:undefined);
      if(local?.season)for(const p of this.match.players)if(p.team===this.side)p.stamina=local.season.fitness;
      this.current=this.match.snapshot();
    }
    this.screen=document.createElement('section');this.screen.className='match-screen';
    this.screen.dataset.quality=this.visuals.quality;this.screen.dataset.fps=String(this.frameLimit);
    this.screen.style.setProperty('--touch-scale',String(settings.touch/100));
    this.screen.style.setProperty('--touch-alpha',String(settings.opacity/100));
    this.screen.innerHTML=`<header class="match-header"><button class="icon-btn" data-game="exit" aria-label="Leave match">${icon('arrow').replace('<svg','<svg class="rotate"')}</button><div class="match-heading"><strong>${online?esc(online.label):local?.season?esc(local.season.title):config.practice?'Practice Arena':config.local?'Local Multiplayer':'Kickoff'}</strong><small>${online?'Online match':config.practice?'Free training':this.current?.config.gameplay??'Match'}</small></div><span id="net-indicator"></span>
      ${config.practice&&!online?'<button class="btn glass arena-tools" data-game="drills">Drills</button><button class="btn glass arena-tools" data-game="reset-drill" hidden>Reset drill</button>':''}
      <button class="icon-btn" data-game="pause" aria-label="Pause or open match menu">${icon('pause')}</button></header>
    <div class="stage">
      <canvas class="field-canvas" aria-label="Football pitch" data-pitch="2D"></canvas>
      <div class="match-score" data-score></div>
      <div class="match-notice" data-notice aria-live="polite"></div>
      <aside class="match-scorer" data-scorer hidden aria-live="polite"></aside>
      <span class="player-nameplate" data-player-name aria-hidden="true" hidden></span>
      ${trainerMarkup}
      <button class="replay-skip btn glass" data-game="skip-replay" hidden>Skip replay</button>
      <div class="touch-controls" ${online?.side===null?'hidden':''}><div class="joystick" aria-label="Virtual movement joystick"><span></span></div>
      <div class="touch-actions"><button data-control="switch">SWITCH</button><button data-control="skill">SKILL</button><button data-control="press">PRESS</button>
      <button data-control="through">THROUGH</button><button data-control="pass">PASS</button><button data-control="shot">SHOOT</button>
      <button data-control="sprint">SPRINT</button><button data-control="cross">CROSS</button><button data-control="close">CLOSE</button><button data-control="shield">SHIELD</button></div></div>
    </div>
    <footer class="match-footer"><div class="athlete-hud" data-athlete></div><canvas class="radar" width="130" height="70" aria-label="Match radar"></canvas><div class="field-help">${icon('keyboard',17)} <span>WASD · J Pass · K Shoot · Q Switch</span><span class="field-tactic" data-tactic></span></div></footer>
    <div class="match-overlay" hidden></div>`;
    document.body.append(this.screen);document.body.classList.add('in-match');
    this.pitch=new Pitch(this.screen.querySelector('.field-canvas')!,this.screen.querySelector('.radar')!);
    this.scorer=this.screen.querySelector('[data-scorer]')!;
    this.playerName=this.screen.querySelector('[data-player-name]')!;
    this.trainer=new MatchTrainer(this.screen);
    this.controls=new Controls(settings.keys,this.screen,()=>this.toggle(),settings.sensitivity/100);
    this.screen.addEventListener('click',e=>{
      const name=(e.target as HTMLElement).closest<HTMLElement>('[data-game]')?.dataset.game ??
        (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if(name==='pause'||name==='resume')this.toggle();
      if(name==='exit')this.exit();
      if(name==='skip-replay')this.finishReplay();
      if(name==='drills')this.showDrills();
      if(name==='reset-drill')this.beginDrill(this.drill);
      if(name?.startsWith('drill:')){
        const drill=drills.find(d=>d.id===name.slice(6));
        if(drill)this.beginDrill(drill.id);
      }
      if(name==='replay-last'&&this.lastGoal){
        this.paused=false;this.overlay().hidden=true;this.startReplay(this.lastGoal,performance.now());
      }
      if(name==='restart'&&this.match){this.match=new Match(this.match.config,sheets);this.result=false;this.paused=false;this.lastEvent=0;
        this.history=[];this.finishReplay();this.overlay().hidden=true;}
    });
    this.frame=requestAnimationFrame(this.loop);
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
    this.history=[];this.lastGoal=undefined;this.lastEvent=0;this.scorerUntil=0;this.recent='';this.toastUntil=0;
    this.finishReplay();this.overlay().hidden=true;
    this.screen.querySelector<HTMLButtonElement>('[data-game="reset-drill"]')!.hidden=drill==='free';
  }
  private startReplay(frames:Snapshot[],now:number){
    this.replay={frames,start:now,duration:3200};
    this.screen.querySelector<HTMLButtonElement>('[data-game="skip-replay"]')!.hidden=false;
  }
  private overlay(){return this.screen.querySelector<HTMLElement>('.match-overlay')!;}
  latency(ms:number){this.screen.querySelector('#net-indicator')!.innerHTML=icon('signal',16)+' <span>'+Math.round(ms)+' ms</span>';}
  connection(message:string){this.disconnected=message;}
  rewards(message:string){
    this.reward=message;
    const target=this.screen.querySelector('[data-reward]');if(target)target.textContent=message;
  }
  update(snapshot:Snapshot){
    if(this.current?.phase==='Full-time'&&snapshot.phase!=='Full-time'){
      this.result=false;this.lastEvent=0;this.paused=false;this.reward='';this.overlay().hidden=true;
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
        this.match.step(this.side===1?[emptyInput,this.lastInput]:[this.lastInput,this.match.config.local?this.controls.read(1):emptyInput]);
        advanced=true;
        if(this.settings.motion&&this.match.phase==='In play'&&this.match.tick%5===0){
          this.history.push(this.match.snapshot());
          if(this.history.length>52)this.history.shift();
        }
      }
      if(this.online?.side!==null&&this.online&&!this.result){
        const control=this.controls.read();
        this.lastInput=this.paused ? {...emptyInput,seq:control.seq}:control;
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
    if(s.phase==='Full-time'&&!this.result){this.result=true;this.showResult(s);}
    if(!this.result){
      const kicker=s.players[this.lastOwner];
      if(s.ball.owner<0&&kicker?.action==='kick')this.sound.play('Pass');
      this.lastOwner=s.ball.owner;
      const since=this.lastEvent;
      for(const ev of s.events){
        if(ev.tick<=since)continue;
        this.sound.play(ev.type);
        if(ev.type==='Goal'&&!this.online&&this.settings.motion&&this.history.length>=12){
          this.lastGoal=[...this.history.slice(-48),s];this.history=[];
          this.startReplay(this.lastGoal,now);
        }
        if(ev.type==='Goal'){
          this.scorerUntil=now+4650;
          const clock=Math.min(90,1+Math.floor(s.clock/60));
          this.scorer.innerHTML=`<span>${ev.ownGoal?'OWN GOAL':'GOAL'} · ${clock}′</span><strong>${esc(ev.player??getClub(s.config,ev.team).name)}</strong><small>${esc([ev.position,ev.number?'No. '+ev.number:'',ev.assist?'Assist: '+ev.assist:''].filter(Boolean).join(' · '))}</small>`;
        }
        if(ev.detail&&this.settings.trainer!=='Off'){this.recent=ev.detail;this.toastUntil=now+1350;}
        else if(!['Shot','Finesse shot','Aerial shot','Save','Goal'].includes(ev.type)){
          this.recent=ev.type+(ev.player?' · '+ev.player:'');
          this.toastUntil=now+1900;
        }
        this.lastEvent=Math.max(this.lastEvent,ev.tick);
      }
      const notice=this.disconnected || (this.replay?'GOAL REPLAY':now<this.toastUntil?this.recent:s.phase==='In play'?'':s.phase);
      const hud=[s.score,s.phase,Math.floor(s.clock),s.selected,s.players[s.selected[this.side]]?.stamina,Math.round(s.power[this.side]*100),s.tactics[this.side],notice].join('|');
      if(hud!==this.hud){this.hud=hud;this.renderHud(s,notice);}
    }
    this.scorer.hidden=this.result||now>=this.scorerUntil;
    let view=this.online?this.interpolate(s,now):s;
    if(this.replay){
      const {frames,start,duration}=this.replay, t=(now-start)/duration;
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
    this.playerName.hidden=!anchor||!card||obscured||meterAbove||this.settings.trainer==='Off';
    if(anchor&&card&&!this.playerName.hidden){
      const label=`${card.number} ${card.name.split(' ').at(-1)}`;
      if(this.playerName.textContent!==label)this.playerName.textContent=label;
      this.playerName.style.transform=`translate(${Math.round(anchor.x)}px,${Math.round(anchor.head-15)}px) translate(-50%,-100%)`;
    }
    this.trainer.update(s,this.side,this.settings.trainer??'Beginner',this.settings.meter??'HUD',this.settings.keys,this.visuals.touchDevice,
      anchor,obscured,
      this.online?.label!=='Ranked Rivals',drill&&drill.id!=='free'?{name:drill.name,tip:drill.tip,success:s.events.some(e=>e.type===drill.success&&e.team===0)}:undefined);
  };
  private finishReplay(){
    this.replay=undefined;
    this.screen.querySelector<HTMLButtonElement>('[data-game="skip-replay"]')!.hidden=true;
    this.controls.reset();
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
    this.screen.querySelector('[data-score]')!.innerHTML=`<div class="score-side" style="--kit:${a.main}"><i></i><span>${a.short}</span><b>${s.score[0]}</b></div><strong>${s.config.practice?'PRACTICE':String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')}</strong><div class="score-side away" style="--kit:${b.main}"><b>${s.score[1]}</b><span>${b.short}</span><i></i></div>`;
    const notify=this.screen.querySelector<HTMLElement>('[data-notice]')!;
    notify.textContent=notice;notify.classList.toggle('visible',!!notice);
    const footerPower=!this.settings.meter||this.settings.meter==='HUD'||this.settings.meter==='Both';
    this.screen.querySelector('[data-athlete]')!.innerHTML=card&&player ? `<b>${card.number}</b><div><strong title="${esc(card.name)}">${esc(card.name)}</strong><div class="meter"><span style="width:${player.stamina}%"></span></div>${footerPower?`<div class="meter power"><span style="width:${Math.round(s.power[this.side]*100)}%"></span></div>`:''}</div>` : '';
    this.screen.querySelector('[data-tactic]')!.textContent=s.tactics[this.side];
  }
  private toggle(){
    if(this.result)return;
    if(this.replay){this.finishReplay();return;}
    this.paused=!this.paused;this.controls.reset();
    const layer=this.overlay();layer.hidden=!this.paused;
    if(!this.paused)return;
    layer.innerHTML=`<div class="match-dialog"><h2>${this.online?'Match menu':'Match paused'}</h2><p>${this.online?'Online play continues while this menu is open.':'Take a breath and get back on the pitch.'}</p>
      <div class="help-grid"><span><kbd>${esc(this.settings.keys.pass.replace('Key',''))}</kbd> Pass / tackle</span><span><kbd>${esc(this.settings.keys.shot.replace('Key',''))}</kbd> Shoot / slide</span><span><kbd>${esc(this.settings.keys.through.replace('Key',''))}</kbd> Through ball</span><span><kbd>${esc(this.settings.keys.cross.replace('Key',''))}</kbd> Cross</span><span><kbd>${esc(this.settings.keys.close.replace('Left',''))}</kbd> Close control / finesse</span><span><kbd>${esc(this.settings.keys.shield.replace('Key',''))}</kbd> Shield / chip</span><span><kbd>${esc(this.settings.keys.press.replace('Key',''))}</kbd> Press / keeper rush</span><span><kbd>${esc(this.settings.keys.tactics.replace('Key',''))}</kbd> Cycle tactics</span></div>
      ${this.match?.config.local?'<p>Player 2 uses the number pad or a second gamepad. Move with 8 / 4 / 2 / 6, pass with 1 and shoot with 3.</p>':''}
      <div class="row">${btn('Resume','resume','primary','play')}${this.lastGoal?btn('Last goal replay','replay-last'):''}${btn('Leave match','exit','secondary','home')}</div></div>`;
  }
  private showResult(s:Snapshot){
    if(s.score[0]!==s.score[1])this.sound.play(s.score[this.side]>s.score[this.side===0?1:0]?'Win':'Loss');
    if(this.local?.season)this.reward=this.local.season.save([s.score[this.side],s.score[this.side===0?1:0]]);
    const layer=this.overlay();layer.hidden=false;
    const [a,b]=s.stats,total=a.poss+b.poss;
    const share=total?Math.round(a.poss/total*100):50;
    const accuracy=(v:typeof a)=>v.passes?Math.round(v.complete/v.passes*100)+'%':'–';
    const rows=[[share+'%','Possession',100-share+'%'],[a.shots,'Shots',b.shots],[a.target,'Shots aimed on target',b.target],[accuracy(a),'Pass accuracy',accuracy(b)],[a.tackles,'Tackles',b.tackles],[a.saves,'Saves',b.saves],[a.fouls,'Fouls',b.fouls]];
    const goals=s.events.filter(e=>e.type==='Goal');
    layer.innerHTML=`<div class="match-dialog result-dialog"><span class="eyebrow">MATCH REPORT</span><h2>Full-time</h2>
      <div class="final-score"><span>${getClub(s.config,0).name}</span><strong>${s.score.join(' : ')}</strong><span>${getClub(s.config,1).name}</span></div>
      ${goals.length?`<p class="goals-list">${goals.map(e=>esc(e.player??'Goal')+(e.assist?' (assist '+esc(e.assist)+')':'')).join(' · ')}</p>`:''}
      <div class="stat-table">${rows.map(([l,key,r])=>`<div><b>${l}</b><span>${key}</span><b>${r}</b></div>`).join('')}</div>
      <p class="reward-text" data-reward>${esc(this.reward || (this.online ? '' : 'Club rewards are available in Play for Club.'))}</p>
      <div class="row">${this.match&&!this.local?.season?btn('Play again','restart','primary','play'):this.online?.label==='Private match'?btn('Back to lobby','exit','primary','home'):''}${this.online?.label==='Private match'?'':btn(this.local?.season?'Return to season':'Return to clubhouse','exit',this.local?.season?'primary':'secondary','home')}</div></div>`;
  }
  exit(){this.destroy();if(!this.result||this.online?.label!=='Private match')this.online?.leave();this.leave();}
  destroy(){cancelAnimationFrame(this.frame);this.controls.destroy();this.screen.remove();document.body.classList.remove('in-match');}
}
