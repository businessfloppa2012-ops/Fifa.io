import {buttons,emptyInput} from '../shared/match.ts';
import type {Input} from '../shared/match.ts';

export const bindings = {up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',sprint:'Space',pass:'KeyJ',shot:'KeyK',through:'KeyL',cross:'KeyI',
  switch:'KeyQ',skill:'KeyE',press:'KeyR',close:'ShiftLeft',shield:'KeyC',tactics:'KeyT',pause:'Escape'};
export type Bindings = typeof bindings;

export class Controls {
  private down = new Set<string>();
  private touch = new Map<number,number>();
  private stick = {x:0,y:0};
  private pointer?:number;
  private seq=0;
  private abort=new AbortController();
  private map:Bindings;
  private sensitivity:number;
  private clearPointerVisuals:()=>void;
  constructor(map:Bindings,root:HTMLElement,pause:()=>void,sensitivity=1) {
    this.map=map;this.sensitivity=sensitivity;
    const signal=this.abort.signal;
    const editable=(event:KeyboardEvent)=>event.target instanceof HTMLElement && ['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName);
    window.addEventListener('keydown',e=>{
      if(editable(e))return;
      if(Object.values(map).includes(e.code)||e.code.startsWith('Arrow'))e.preventDefault();
      if(e.code===map.pause && !e.repeat){pause();return;}
      this.down.add(e.code);
    },{signal});
    window.addEventListener('keyup',e=>this.down.delete(e.code),{signal});
    window.addEventListener('blur',()=>this.reset(),{signal});
    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-control]')){
      const key=b.dataset.control as keyof typeof buttons;
      b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.touch.set(e.pointerId,buttons[key]);b.classList.add('held');},{signal});
      for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,e=>{
        this.touch.delete((e as PointerEvent).pointerId);b.classList.remove('held');
      },{signal});
    }
    const pad=root.querySelector<HTMLElement>('.joystick');
    this.clearPointerVisuals=()=>{
      for(const control of root.querySelectorAll('.touch-actions .held'))control.classList.remove('held');
      pad?.style.setProperty('--jx','0px');pad?.style.setProperty('--jy','0px');
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.reset();},{signal});
    const move=(e:PointerEvent)=>{
      if(!pad || e.pointerId!==this.pointer)return;
      const r=pad.getBoundingClientRect(), dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
      const span=r.width*.31,length=Math.max(span,Math.hypot(dx,dy));
      this.stick={x:dx/length,y:dy/length};
      pad.style.setProperty('--jx',this.stick.x*span+'px');pad.style.setProperty('--jy',this.stick.y*span+'px');
    };
    pad?.addEventListener('pointerdown',e=>{if(this.pointer!==undefined)return;e.preventDefault();this.pointer=e.pointerId;pad.setPointerCapture(e.pointerId);move(e);},{signal});
    pad?.addEventListener('pointermove',move,{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])pad?.addEventListener(event,e=>{
      if((e as PointerEvent).pointerId!==this.pointer)return;
      this.pointer=undefined;this.stick={x:0,y:0};pad.style.setProperty('--jx','0px');pad.style.setProperty('--jy','0px');
    },{signal});
  }
  read(side=0):Input {
    const d=(...codes:string[])=>codes.some(k=>this.down.has(k));
    let x=0,y=0,bits=0;
    if(side===0){
      x=Number(d(this.map.right,'ArrowRight'))-Number(d(this.map.left,'ArrowLeft')) || this.stick.x;
      y=Number(d(this.map.down,'ArrowDown'))-Number(d(this.map.up,'ArrowUp')) || this.stick.y;
      for(const key of Object.keys(buttons) as (keyof typeof buttons)[])if(d(this.map[key]))bits|=buttons[key];
      for(const bit of this.touch.values())bits|=bit;
    }else{
      x=Number(d('Numpad6'))-Number(d('Numpad4'));y=Number(d('Numpad2'))-Number(d('Numpad8'));
      const keys=['Numpad0','Numpad1','Numpad3','Numpad5','Numpad7','Numpad9','NumpadDecimal'];
      const actions=[buttons.sprint,buttons.pass,buttons.shot,buttons.through,buttons.cross,buttons.switch,buttons.skill];
      keys.forEach((key,i)=>{if(d(key))bits|=actions[i];});
    }
    const gamepad=Array.from(navigator.getGamepads?.()??[]).filter(Boolean)[side];
    if(gamepad){
      const a=gamepad.axes[0]??0,b=gamepad.axes[1]??0;
      if(Math.hypot(a,b)>.17){x=Math.max(-1,Math.min(1,a*this.sensitivity));y=Math.max(-1,Math.min(1,b*this.sensitivity));}
      const set=[buttons.pass,buttons.shot,buttons.cross,buttons.through,buttons.switch,buttons.press,buttons.close,buttons.sprint,buttons.skill];
      set.forEach((bit,i)=>{if(gamepad.buttons[i]?.pressed)bits|=bit;});
      if(gamepad.buttons[12]?.pressed)y=-1;if(gamepad.buttons[13]?.pressed)y=1;
      if(gamepad.buttons[14]?.pressed)x=-1;if(gamepad.buttons[15]?.pressed)x=1;
    }
    return {...emptyInput,x,y,bits,seq:++this.seq};
  }
  reset(){this.down.clear();this.touch.clear();this.pointer=undefined;this.stick={x:0,y:0};this.clearPointerVisuals();}
  destroy(){this.abort.abort();this.reset();}
}
