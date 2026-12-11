import {buttons,emptyInput} from '../shared/match.ts';
import type {Input} from '../shared/match.ts';
import {skillNames} from '../shared/actions.ts';
import type {ShotMode,Skill,TouchKick} from '../shared/actions.ts';

const skillKeys=['stepover','heel','rainbow','roulette','elastico','roll','dragBack','fakeShot','croqueta','sombrero'] as const;
export const controlsVersion=3;
const versionTwo={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',sprint:'Space',pass:'Mouse2',shot:'Mouse0',through:'KeyR',cross:'KeyT',
  switch:'Tab',press:'KeyH',close:'KeyQ',shield:'ShiftLeft',slide:'KeyE',run:'KeyY',rush:'KeyU',tactics:'KeyV',pause:'Escape',
  stepover:'Digit1',heel:'Digit2',rainbow:'Digit3',roulette:'Digit4',elastico:'Digit5',roll:'Digit6',dragBack:'Digit7',fakeShot:'Digit8',croqueta:'Digit9',sombrero:'Digit0'};
export const bindings={...versionTwo,sprint:'ShiftLeft',stand:'Space',shield:'KeyC',run:'KeyV',tactics:'KeyY',
  finesse:'KeyF',chip:'KeyG',roulette:'Digit2',heel:'Digit4',roll:'Digit5',elastico:'Digit6',
  fakeShot:'Digit7',croqueta:'Digit8',dragBack:'Digit9'};
export type Bindings = typeof bindings;
type Bindable=keyof Bindings;

const previousDefaults:Partial<Record<Bindable,string>> = {pass:'KeyJ',shot:'KeyK',through:'KeyL',cross:'KeyI',switch:'KeyQ',press:'KeyR',
  close:'ShiftLeft',shield:'KeyC',tactics:'KeyT'};
export const bindingLabel=(code:string)=>({Mouse0:'M1',Mouse2:'M2',Mouse1:'Middle mouse',ShiftLeft:'Shift',ShiftRight:'Right Shift'}[code]??
  code.replace(/^Key/,'').replace(/^Digit/,''));
export const bindingName=(key:Bindable)=>skillNames[key as Skill]??({shot:'Shoot',switch:'Switch player',close:'Close dribble',shield:'Shield / jockey',
  stand:'Standing tackle / dive',finesse:'Finesse shot',chip:'Chip shot',run:'Teammate run',press:'Teammate press',rush:'Goalkeeper rush',slide:'Slide tackle'}[key as string]??key);
export function migrateBindings(raw:Partial<Bindings>|undefined,version:number|undefined):Bindings{
  const result={...bindings}, custom=new Set<Bindable>();
  for(const key of Object.keys(bindings) as Bindable[]){
    const oldSkill=(raw as Partial<Bindings>&{skill?:string}|undefined)?.skill;
    const code=raw?.[key]??(key==='stepover'&&oldSkill!=='KeyE'?oldSkill:undefined);
    const oldDefault=versionTwo[key as keyof typeof versionTwo];
    const priorDefault=version===2?oldDefault:previousDefaults[key]??oldDefault;
    if(typeof code!=='string'||!code||(version??1)<controlsVersion&&code===priorDefault)continue;
    if(Object.keys(result).some(other=>custom.has(other as Bindable)&&result[other as Bindable]===code))continue;
    const conflict=(Object.keys(result) as Bindable[]).find(other=>other!==key&&result[other]===code);
    if(conflict)result[conflict]=result[key];
    result[key]=code;
    custom.add(key);
  }
  return result;
}

type Options={active:()=>boolean;defending:(side:number)=>boolean;sensitivity:number;touchSkills:TouchSkills;swapPadKick:boolean};
type Gesture={action:keyof typeof buttons|'sprintSkill';x:number;y:number;at:number;defending:boolean;el:HTMLElement;heldSprint:boolean};
type PadState={paused:boolean;blocked:boolean;shoulders:number;at:number;stick:boolean;shot?:ShotMode};
const kickKeys=['shot','pass','through','cross'] as const;
const actionKeys=(Object.keys(buttons) as (keyof typeof buttons)[]).filter((key):key is Exclude<keyof typeof buttons,'skill'>=>key!=='skill');
export const defaultTouchSkills = {tap:'stepover',up:'rainbow',right:'heel',down:'roll',left:'roulette'} as const;
export type TouchSkills=Record<keyof typeof defaultTouchSkills,Skill>;

export class Controls {
  private down=new Set<string>();
  private pending=new Set<string>();
  private touch=new Map<number,Gesture>();
  private touchPulse=0;
  private touchRushUntil=0;
  private touchRelease?:{bit:number;kind:TouchKick};
  private queuedSkill?:Skill;
  private usedSkill=false;
  private stick={x:0,y:0};
  private pointer?:number;
  private seq=0;
  private abort=new AbortController();
  private cancelled=[false,false];
  private pads:PadState[]=[{paused:false,blocked:false,shoulders:0,at:0,stick:false},{paused:false,blocked:false,shoulders:0,at:0,stick:false}];
  private hadPad=[false,false];
  private previousBits=0;
  private shotMode?:ShotMode;
  private lastKey='';
  lastEvent='';
  private map:Bindings;
  private root:HTMLElement;
  private surface:HTMLCanvasElement;
  private pause:()=>void;
  private options:Options;

  constructor(map:Bindings,root:HTMLElement,surface:HTMLCanvasElement,pause:()=>void,options:Options) {
    this.map=map;this.root=root;this.surface=surface;this.pause=pause;this.options=options;
    const signal=this.abort.signal;
    const editable=(event:KeyboardEvent)=>event.target instanceof HTMLElement&&event.target.matches('input,select,textarea,[contenteditable],button,a');
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||!root.isConnected)return;
      if((e.code===map.pause||e.code==='KeyP'||e.code==='Escape')&&!e.repeat){
        e.preventDefault();pause();return;
      }
      if(!options.active()||editable(e)||e.code==='Tab'&&document.activeElement!==surface)return;
      if(!Object.values(map).includes(e.code)&&!e.code.startsWith('Arrow')&&!e.code.startsWith('Numpad')&&e.code!=='ShiftRight')return;
      e.preventDefault();
      if(!e.repeat)this.press(e.code);
    },{signal});
    window.addEventListener('keyup',e=>this.release(e.code),{signal});
    surface.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&options.active())e.preventDefault();},{signal});
    surface.addEventListener('mousedown',e=>{
      if(!options.active())return;
      e.preventDefault();this.focus();
      this.press('Mouse'+e.button);
    },{signal});
    window.addEventListener('mouseup',e=>this.release('Mouse'+e.button),{signal});
    const blockMenu=(e:Event)=>{if(options.active())e.preventDefault();};
    for(const type of ['contextmenu','selectstart','dragstart']){
      surface.addEventListener(type,blockMenu,{signal});
      root.querySelector('.touch-controls')?.addEventListener(type,blockMenu,{signal});
    }
    window.addEventListener('blur',()=>this.reset(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.reset();},{signal});
    matchMedia('(orientation: landscape)').addEventListener('change',()=>this.reset(),{signal});

    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-control]')){
      b.addEventListener('pointerdown',e=>{
        if(!options.active()||e.pointerType==='mouse'&&e.button!==0)return;
        e.preventDefault();b.setPointerCapture(e.pointerId);
        const action=b.dataset.control as Gesture['action'];
        this.touch.set(e.pointerId,{action,x:e.clientX,y:e.clientY,at:performance.now(),defending:options.defending(0),el:b,heldSprint:false});
        if(action==='switch'||action==='slide'||action==='stand')this.touchPulse|=buttons[action];
        b.classList.add('held');
      },{signal});
      b.addEventListener('pointerup',e=>this.finishTouch(e),{signal});
      for(const type of ['pointercancel','lostpointercapture'])b.addEventListener(type,e=>{
        if(this.touch.has((e as PointerEvent).pointerId))this.reset();
      },{signal});
    }
    const pad=root.querySelector<HTMLElement>('.joystick');
    const move=(e:PointerEvent)=>{
      if(!pad||e.pointerId!==this.pointer)return;
      const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
      const span=r.width*.31,length=Math.max(span,Math.hypot(dx,dy));
      this.stick= Math.hypot(dx,dy)<span*.12?{x:0,y:0}:{x:dx/length,y:dy/length};
      pad.style.setProperty('--jx',this.stick.x*span+'px');pad.style.setProperty('--jy',this.stick.y*span+'px');
    };
    pad?.addEventListener('pointerdown',e=>{
      if(!options.active()||this.pointer!==undefined)return;
      e.preventDefault();this.pointer=e.pointerId;pad.setPointerCapture(e.pointerId);move(e);
    },{signal});
    pad?.addEventListener('pointermove',move,{signal});
    pad?.addEventListener('pointerup',e=>{if(e.pointerId===this.pointer)this.clearStick();},{signal});
    for(const type of ['pointercancel','lostpointercapture'])pad?.addEventListener(type,e=>{
      if((e as PointerEvent).pointerId===this.pointer)this.reset();
    },{signal});
  }

  private press(code:string){
    if(!this.down.has(code))this.pending.add(code);
    this.down.add(code);this.lastKey=code;this.lastEvent='press '+code;
  }
  private release(code:string){
    if(this.down.delete(code))this.lastEvent='release '+code;
  }
  private clearStick(){
    this.pointer=undefined;this.stick={x:0,y:0};
    const pad=this.root.querySelector<HTMLElement>('.joystick');
    pad?.style.setProperty('--jx','0px');pad?.style.setProperty('--jy','0px');
  }
  focus(){this.surface.focus({preventScroll:true});}
  private finishTouch(e:PointerEvent){
    const gesture=this.touch.get(e.pointerId);
    if(!gesture)return;
    this.touch.delete(e.pointerId);
    if(!Array.from(this.touch.values()).some(t=>t.el===gesture.el))gesture.el.classList.remove('held');
    if(gesture.defending!==this.options.defending(0)&&gesture.action!=='sprintSkill')return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    const direction=Math.hypot(dx,dy)>25?(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'):undefined;
    const quick=performance.now()-gesture.at<=180;
    if(gesture.action==='sprintSkill'){
      if(gesture.heldSprint||gesture.defending!==this.options.defending(0))return;
      if(gesture.defending){if(quick&&!direction)this.touchPulse|=buttons.stand;}
      else if(direction)this.queuedSkill=this.options.touchSkills[direction];
      else if(quick)this.queuedSkill=this.options.touchSkills.tap;
    }else if(gesture.action==='press'&&direction==='down'){
      this.touchRushUntil=performance.now()+650;
    }else if(kickKeys.some(k=>k===gesture.action)){
      const bit=buttons[gesture.action];
      if(gesture.action==='shot'&&direction==='left'){
        this.touchRelease={kind:'fakeShot',bit};
        this.queuedSkill='fakeShot';
        return;
      }
      const kind=direction&&(gesture.action==='shot'?({up:'chip',right:'power',down:'finesse',left:undefined} as const)[direction]:
        gesture.action==='pass'?({up:'cross',right:'driven',down:'passAndGo',left:undefined} as const)[direction]:
        gesture.action==='through'&&direction==='up'?'lob':undefined);
      if(kind)this.touchRelease={kind,bit};
      if(!(this.previousBits&bit))this.touchPulse|=bit;
    }
  }

  read(side=0):Input {
    const seq=++this.seq,active=this.options.active();
    const pads=navigator.getGamepads?.();
    let index=0, gamepad:Gamepad|undefined;
    if(pads)for(const pad of pads)if(pad?.connected&&pad.mapping==='standard'&&index++===side){gamepad=pad;break;}
    const pad=this.pads[side];
    const b=(i:number)=>Boolean(gamepad?.buttons[i]?.pressed||(gamepad?.buttons[i]?.value??0)>.48);
    const paused=b(9),wasPaused=pad.paused;pad.paused=paused;
    if(paused&&!wasPaused&&side===0){this.pause();return {...emptyInput,seq,cancel:true,modern:true};}
    const dropped=this.hadPad[side]&&!gamepad;this.hadPad[side]=Boolean(gamepad);
    if(dropped)this.reset();
    if(this.cancelled[side]||!active){this.cancelled[side]=false;return {...emptyInput,seq,cancel:true,modern:true};}

    const held=(...codes:string[])=>codes.some(code=>this.down.has(code));
    const tapped=(code:string)=>held(code)||this.pending.has(code);
    let x=0,y=0,bits=0,skill:Skill|undefined,mode:ShotMode|undefined,touchKick:TouchKick|undefined;
    if(side===0){
      x=Number(held(this.map.right,'ArrowRight'))-Number(held(this.map.left,'ArrowLeft'));
      y=Number(held(this.map.down,'ArrowDown'))-Number(held(this.map.up,'ArrowUp'));
      if(!x&&!y)({x,y}=this.stick);
      for(const key of actionKeys)if(tapped(this.map[key]))bits|=buttons[key];
      if(this.map.sprint==='ShiftLeft'&&held('ShiftRight'))bits|=buttons.sprint;
      const dedicated=tapped(this.map.finesse)?'finesse':tapped(this.map.chip)?'chip':undefined;
      if(dedicated)bits|=buttons.shot;
      skill=skillKeys.find(key=>tapped(this.map[key]));
      const defending=this.options.defending(side);
      for(const [id,gesture] of this.touch){
        if(gesture.action!=='sprintSkill'&&gesture.defending!==defending){
          this.touch.delete(id);
          gesture.el.classList.remove('held');
          continue;
        }
        if(gesture.action==='sprintSkill'){
          if(performance.now()-gesture.at>180){gesture.heldSprint=true;bits|=buttons.sprint|(defending?buttons.press:0);}
        }else if(gesture.action!=='switch'&&gesture.action!=='slide'&&gesture.action!=='stand')bits|=buttons[gesture.action];
      }
      bits|=this.touchPulse;this.touchPulse=0;
      if(defending&&performance.now()<this.touchRushUntil)bits|=buttons.rush;
      skill??=this.queuedSkill;this.queuedSkill=undefined;
      if(bits&buttons.shot){
        const close=Boolean(bits&buttons.close),shield=Boolean(bits&buttons.shield);
        if(!(this.previousBits&buttons.shot))this.shotMode=dedicated??(close&&shield?'power':close?'chip':shield?'finesse':undefined);
        mode=this.shotMode;
      }
    }else{
      x=Number(held('Numpad6'))-Number(held('Numpad4'));y=Number(held('Numpad2'))-Number(held('Numpad8'));
      const keys=['Numpad0','Numpad1','Numpad3','Numpad5','Numpad7','Numpad9','NumpadDecimal','NumpadEnter'];
      const actions=[buttons.sprint,buttons.pass,buttons.shot,buttons.through,buttons.cross,buttons.switch,buttons.skill,buttons.slide];
      keys.forEach((key,i)=>{if(tapped(key))bits|=actions[i];});
    }
    if(gamepad){
      const a=gamepad.axes[0]??0,vertical=gamepad.axes[1]??0;
      const magnitude=Math.hypot(a,vertical);
      if(pad.blocked&&magnitude<=.18&&![0,1,2,3,4,5,6,7,12,13,14,15].some(b))pad.blocked=false;
      if(!pad.blocked&&magnitude>.18){
        const scale=Math.min(1,(magnitude-.18)/.82*this.options.sensitivity)/magnitude;
        x=a*scale;y=vertical*scale;
      }
      if(!pad.blocked){
        if(b(12)||b(13))y=Number(b(13))-Number(b(12));
        if(b(14)||b(15))x=Number(b(15))-Number(b(14));
        const shooting=b(this.options.swapPadKick?0:1);
        if(b(this.options.swapPadKick?1:0))bits|=buttons.pass;
        if(b(3))bits|=buttons.through;
        if(b(2))bits|=this.options.defending(side)?buttons.slide:buttons.cross;
        if(b(6))bits|=buttons.close;
        if(b(7))bits|=buttons.sprint;
        const shoulders=Number(b(4))+2*Number(b(5));
        const now=performance.now();
        if(shoulders!==pad.shoulders){pad.at=now;pad.shoulders=shoulders;pad.shot=undefined;}
        if(shooting){
          bits|=buttons.shot;
          mode=shoulders===3?'power':shoulders===2?'finesse':shoulders===1?'chip':mode;
          pad.shot=mode??'shot';
        }else if(!pad.shot&&now-pad.at>125){
          if(b(4))bits|=buttons.switch;
          if(b(5))bits|=buttons.press;
        }
        const rx=gamepad.axes[2]??0,ry=gamepad.axes[3]??0,r=Math.hypot(rx,ry);
        if(r>.72&&!pad.stick){
          const angle=(Math.round(Math.atan2(ry,rx)*4/Math.PI)+8)%8;
          skill??=(['heel','croqueta','roll','dragBack','roulette','elastico','rainbow','sombrero'] as const)[angle];
        }
        if(r>.72)pad.stick=true;
        if(r<.35)pad.stick=false;
      }
    }
    if(side===0){
      const pending=this.touchRelease;
      if(pending&&!(bits&pending.bit)){
        if(this.previousBits&pending.bit)touchKick=pending.kind;
        this.touchRelease=undefined;
      }
      this.previousBits=bits;
      const secondary=(code:string)=>code.startsWith('Numpad');
      for(const code of this.pending)if(!secondary(code))this.pending.delete(code);
      if(skill&&this.usedSkill){this.queuedSkill=skill;skill=undefined;}
      this.usedSkill=Boolean(skill);
    }else for(const code of this.pending)if(code.startsWith('Numpad'))this.pending.delete(code);
    if(skill)bits|=buttons.skill;
    return {x,y,bits,seq,modern:true,...(skill?{skill}:{}),...(mode?{shotMode:mode}:{}),...(touchKick?{touchKick}:{})};
  }
  reset(){
    this.down.clear();this.pending.clear();this.touch.clear();this.clearStick();
    this.touchPulse=0;this.touchRushUntil=0;this.touchRelease=undefined;this.queuedSkill=undefined;this.usedSkill=false;this.previousBits=0;
    this.cancelled=[true,true];this.lastEvent='cancel '+this.lastKey;
    for(const p of this.pads){p.blocked=true;p.stick=true;}
    for(const control of this.root.querySelectorAll('.touch-actions .held'))control.classList.remove('held');
  }
  destroy(){this.abort.abort();this.reset();}
}
