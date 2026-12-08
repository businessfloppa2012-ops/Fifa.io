import type {Side,Snapshot} from '../shared/match.ts';
import {chargeNames} from '../shared/tempo.ts';
import type {Bindings} from './input.ts';

export const trainerModes=['Beginner','Controls','Advanced','Shooting','Passing','Defending','Skills','Keeper','Off'] as const;
export type TrainerMode=typeof trainerModes[number];
export const meterPositions=['HUD','Above player','Below player','Both','Off'] as const;
export type MeterPosition=typeof meterPositions[number];

type Anchor={x:number;y:number;head:number};
function keyLabel(code:string){return code.replace(/^Key/,'').replace(/^Digit/,'').replace('ShiftLeft','Shift');}
function trainerMessage(s:Snapshot,side:Side,mode:TrainerMode,keys:Bindings,touch:boolean){
  const p=s.players[s.selected[side]],hasBall=s.ball.owner===p?.id,other=s.players[s.ball.owner];
  const key=(action:keyof Bindings,text:string)=>touch?text:keyLabel(keys[action])+' '+text;
  if(!p||s.phase!=='In play')return '';
  if(s.ball.owner<0&&s.ball.z>6&&Math.hypot(p.x-s.ball.x,p.y-s.ball.y)<45){
    if(mode==='Shooting'||mode==='Beginner'||mode==='Advanced')return key('shot',s.ball.z>=20?'Header':'Volley')+' as the ball arrives';
  }
  if(mode==='Keeper')return p.role==='GK'?key('press','Rush')+' when the striker takes a heavy touch':key('switch','Switch')+' to take manual control';
  if(mode==='Defending'||!hasBall){
    if(mode==='Shooting'||mode==='Passing'||mode==='Skills')return '';
    if(other?.team===side)return key('switch','Switch')+' toward the teammate receiving the ball';
    return (touch?key('pass','Tap Pass to tackle'):key('close','Jockey')+'  ·  '+key('pass','Tackle'))+' when within reach';
  }
  if(mode==='Shooting')return key('shot','Hold Shoot')+' to charge. Release to strike.';
  if(mode==='Passing')return key('pass','Hold Pass')+' and aim toward a teammate';
  if(mode==='Skills')return key('sprint','Sprint')+' + '+key('skill','Skill')+' for a rainbow with 4★';
  return (touch?'Hold Pass or Shoot, then release':key('pass','Pass')+'  ·  '+key('shot','Shoot'))+(mode==='Advanced'?'  ·  '+key('press','Send a runner'):'');
}

export const trainerMarkup='<div class="pitch-training" data-training hidden><strong></strong><span></span></div>'+
  '<div class="pitch-power float-power" data-float-power hidden aria-hidden="true"><span></span><i></i></div>'+
  '<div class="pitch-power hud-power" data-hud-power hidden role="meter" aria-label="Kick power" aria-valuemin="0" aria-valuemax="100"><span></span><i></i></div>';

export class MatchTrainer {
  private tips:HTMLElement;
  private float:HTMLElement;
  private hud:HTMLElement;
  private lastText='';
  private lastTrial='';
  constructor(root:HTMLElement){
    this.tips=root.querySelector('[data-training]')!;
    this.float=root.querySelector('[data-float-power]')!;
    this.hud=root.querySelector('[data-hud-power]')!;
  }
  update(s:Snapshot,side:Side,mode:TrainerMode,placement:MeterPosition,keys:Bindings,touch:boolean,anchor:Anchor|undefined,
      stopped:boolean,showHints:boolean,trial?:{name:string;tip:string;success:boolean}){
    const selected=s.selected[side],power=s.power[side],kind=s.charge?.[side];
    const charging=!stopped&&power>0&&s.ball.owner===selected&&placement!=='Off';
    const float=charging&&Boolean(anchor)&&['Above player','Below player','Both'].includes(placement);
    this.float.hidden=!float;
    this.hud.hidden=!charging||!['HUD','Both'].includes(placement);
    if(float&&anchor){
      this.float.style.left=Math.round(anchor.x)+'px';
      this.float.style.top=Math.round(placement==='Below player'?anchor.y+8:anchor.head-29)+'px';
    }
    if(charging){
      const label=kind?chargeNames[kind]:'Kick';
      for(const meter of [this.hud,this.float]){
        if(meter.hidden)continue;
        const text=meter.firstElementChild!;
        if(text.textContent!==label)text.textContent=label;
        meter.style.setProperty('--charge',String(power));
      }
      if(!this.hud.hidden)this.hud.setAttribute('aria-valuenow',String(Math.round(power*100)));
    }
    const hint=stopped||charging||!showHints||mode==='Off'?'':trial?(trial.success?'Completed · Reset to repeat':trial.tip):trainerMessage(s,side,mode,keys,touch);
    this.tips.hidden=!hint;
    if(!hint)return;
    const title=trial?.name??'Trainer';
    if(title!==this.lastTrial){this.tips.firstElementChild!.textContent=title;this.lastTrial=title;}
    if(hint!==this.lastText){this.tips.lastElementChild!.textContent=hint;this.lastText=hint;}
  }
}
