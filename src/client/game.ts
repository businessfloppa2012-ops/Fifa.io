import {Match,STEP,clamp,emptyInput,getClub} from '../shared/match.ts';
import type {Config,Input,Sheet,Side,Snapshot} from '../shared/match.ts';
import {byId} from '../shared/roster.ts';
import {Pitch} from './render.ts';
import type {Visuals} from './render.ts';
import {Controls} from './input.ts';
import type {Bindings} from './input.ts';
import {btn,esc,icon} from './ui.ts';
import type {Sound} from './audio.ts';

export interface Settings extends Visuals {volume:number;touch:number;opacity:number;sensitivity:number;fps:number;assist:boolean;keys:Bindings;}
type Online={side:Side|null;send:(c:Input)=>void;leave:()=>void;label:string};
export class MatchScreen {
  private settings:Settings;
  private sound:Sound;
  private screen:HTMLElement;
  private pitch:Pitch;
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
  private marker=0;
  private hud='';
  private lastEvent=0;
  private recent='';
  private toastUntil=0;
  private paused=false;
  private result=false;
  private disconnected='';
  private reward='';
  private lastInput:Input=emptyInput;
  constructor(settings:Settings,sound:Sound,leave:()=>void,config:Partial<Config>,sheets?:[Sheet,Sheet],online?:Online){
    this.settings=settings;this.sound=sound;this.leave=leave;this.online=online;this.side=online?.side??0;
    if(!online){this.match=new Match(config,sheets);this.current=this.match.snapshot();}
    this.screen=document.createElement('section');this.screen.className='match-screen';
    this.screen.style.setProperty('--touch-scale',String(settings.touch/100));
    this.screen.style.setProperty('--touch-alpha',String(settings.opacity/100));
    this.screen.innerHTML=`<header class="match-header"><button class="icon-btn" data-game="exit" aria-label="Leave match">${icon('arrow').replace('<svg','<svg class="rotate"')}</button><div class="match-heading"><strong>${online?esc(online.label):config.practice?'Practice Arena':config.local?'Local Multiplayer':'Kickoff'}</strong><small>${online?'Online match':config.practice?'Free training':config.classic?'Classic rules':'Arcade rules'}</small></div><span id="net-indicator"></span><button class="icon-btn" data-game="pause" aria-label="Pause or open match menu">${icon('pause')}</button></header>
    <div class="stage">
      <canvas class="field-canvas" aria-label="Football pitch"></canvas>
      <div class="match-score" data-score></div>
      <div class="match-notice" data-notice aria-live="polite"></div>
      <div class="touch-controls" ${online?.side===null?'hidden':''}><div class="joystick" aria-label="Virtual movement joystick"><span></span></div>
      <div class="touch-actions"><button data-control="switch">SWITCH</button><button data-control="skill">SKILL</button><button data-control="press">PRESS</button>
      <button data-control="through">THROUGH</button><button data-control="pass">PASS</button><button data-control="shot">SHOOT</button>
      <button data-control="sprint">SPRINT</button><button data-control="cross">CROSS</button></div></div>
    </div>
    <footer class="match-footer"><div class="athlete-hud" data-athlete></div><canvas class="radar" width="130" height="70" aria-label="Match radar"></canvas><div class="field-help">${icon('keyboard',17)} <span>WASD · J Pass · K Shoot · Q Switch</span><span class="field-tactic" data-tactic></span></div></footer>
    <div class="match-overlay" hidden></div>`;
    document.body.append(this.screen);document.body.classList.add('in-match');
    this.pitch=new Pitch(this.screen.querySelector('.field-canvas')!,this.screen.querySelector('.radar')!);
    this.controls=new Controls(settings.keys,this.screen,()=>this.toggle(),settings.sensitivity/100);
    this.screen.addEventListener('click',e=>{
      const name=(e.target as HTMLElement).closest<HTMLElement>('[data-game]')?.dataset.game ??
        (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if(name==='pause'||name==='resume')this.toggle();
      if(name==='exit')this.exit();
      if(name==='restart'&&this.match){this.match=new Match(this.match.config,sheets);this.result=false;this.paused=false;this.lastEvent=0;this.overlay().hidden=true;}
    });
    this.frame=requestAnimationFrame(this.loop);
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
    while(this.left>=STEP){
      this.left-=STEP;
      if(this.match&&!this.paused&&!this.result){
        this.match.step([this.controls.read(),this.match.config.local?this.controls.read(1):emptyInput]);
        this.current=this.match.snapshot();
      }
      if(this.online?.side!==null&&this.online&&!this.result){
        const control=this.controls.read();
        this.lastInput=this.paused ? {...emptyInput,seq:control.seq}:control;
        this.online.send(this.lastInput);
      }
    }
    if(now-this.fps<1000/this.settings.fps-1)return;
    this.fps=now;
    const s=this.current;if(!s)return;
    if(s.phase==='Full-time'&&!this.result){this.result=true;this.showResult(s);}
    if(!this.result){
      for(const ev of s.events){
        if(ev.tick<=this.lastEvent)continue;
        this.sound.play(ev.type);
        if(!['Shot','Finesse shot','Aerial shot','Save'].includes(ev.type)){
          this.recent=ev.type==='Goal'?'GOAL!'+(ev.player?' · '+ev.player:''):ev.type+(ev.player?' · '+ev.player:'');
          this.toastUntil=now+1900;
        }
        this.lastEvent=Math.max(this.lastEvent,ev.tick);
      }
      const notice=this.disconnected || (now<this.toastUntil?this.recent:s.phase==='In play'?'':s.phase);
      const hud=[s.score,s.phase,Math.floor(s.clock),s.selected,s.players[s.selected[this.side]]?.stamina,Math.round(s.power[this.side]*100),s.tactics[this.side],notice].join('|');
      if(hud!==this.hud){this.hud=hud;this.renderHud(s,notice);}
    }
    this.pitch.draw(this.online?this.interpolate(s,now):s,this.side,this.settings,now);
  };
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
    const a=getClub(s.config,0),b=getClub(s.config,1),player=s.players[s.selected[this.side]],card=player?byId.get(player.card):undefined;
    const min=Math.floor(s.clock/60),sec=Math.floor(s.clock%60);
    this.screen.querySelector('[data-score]')!.innerHTML=`<div class="score-side" style="--kit:${a.main}"><i></i><span>${a.short}</span><b>${s.score[0]}</b></div><strong>${s.config.practice?'PRACTICE':String(min).padStart(2,'0')+':'+String(sec).padStart(2,'0')}</strong><div class="score-side away" style="--kit:${b.main}"><b>${s.score[1]}</b><span>${b.short}</span><i></i></div>`;
    const notify=this.screen.querySelector<HTMLElement>('[data-notice]')!;
    notify.textContent=notice;notify.classList.toggle('visible',!!notice);
    this.screen.querySelector('[data-athlete]')!.innerHTML=card&&player ? `<b>${card.number}</b><div><strong>${esc(card.name)}</strong><div class="meter"><span style="width:${player.stamina}%"></span></div><div class="meter power"><span style="width:${Math.round(s.power[this.side]*100)}%"></span></div></div>` : '';
    this.screen.querySelector('[data-tactic]')!.textContent=s.tactics[this.side];
  }
  private toggle(){
    if(this.result)return;
    this.paused=!this.paused;this.controls.reset();
    const layer=this.overlay();layer.hidden=!this.paused;
    if(!this.paused)return;
    layer.innerHTML=`<div class="match-dialog"><h2>${this.online?'Match menu':'Match paused'}</h2><p>${this.online?'Online play continues while this menu is open.':'Take a breath and get back on the pitch.'}</p>
      <div class="help-grid"><span><kbd>${esc(this.settings.keys.pass.replace('Key',''))}</kbd> Pass / tackle</span><span><kbd>${esc(this.settings.keys.shot.replace('Key',''))}</kbd> Shoot / slide</span><span><kbd>${esc(this.settings.keys.through.replace('Key',''))}</kbd> Through ball</span><span><kbd>${esc(this.settings.keys.cross.replace('Key',''))}</kbd> Cross</span><span><kbd>${esc(this.settings.keys.close.replace('Left',''))}</kbd> Close control / finesse</span><span><kbd>${esc(this.settings.keys.shield.replace('Key',''))}</kbd> Shield / chip</span><span><kbd>${esc(this.settings.keys.press.replace('Key',''))}</kbd> Press / keeper rush</span><span><kbd>${esc(this.settings.keys.tactics.replace('Key',''))}</kbd> Cycle tactics</span></div>
      ${this.match?.config.local?'<p>Player 2 uses the number pad or a second gamepad. Move with 8 / 4 / 2 / 6, pass with 1 and shoot with 3.</p>':''}
      <div class="row">${btn('Resume','resume','primary','play')}${btn('Leave match','exit','secondary','home')}</div></div>`;
  }
  private showResult(s:Snapshot){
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
      <div class="row">${this.match?btn('Play again','restart','primary','play'):this.online?.label==='Private match'?btn('Back to lobby','exit','primary','home'):''}${this.online?.label==='Private match'?'':btn('Return to clubhouse','exit','secondary','home')}</div></div>`;
  }
  exit(){this.destroy();if(!this.result||this.online?.label!=='Private match')this.online?.leave();this.leave();}
  destroy(){cancelAnimationFrame(this.frame);this.controls.destroy();this.screen.remove();document.body.classList.remove('in-match');}
}
