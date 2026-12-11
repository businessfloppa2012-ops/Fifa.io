import type {Card} from '../shared/roster.ts';
import {FootballerSprites,clubKit,nationalKit} from './footballer-art.ts';
import {clips,SpriteAtlas} from './sprites.ts';
import {skillNames,skills} from '../shared/actions.ts';
import type {Skill} from '../shared/actions.ts';
import type {Facing,Pose} from './sprites.ts';
import {field,option} from './ui.ts';

const poseNames:Partial<Record<Pose,string>>={
  run:'Run',sprint:'Sprint',roll:'Ball roll',dragBack:'Drag back',fakeShot:'Fake shot',balance:'Recover balance',
  croqueta:'La Croqueta',bicycle:'Bicycle kick',celebrate:'Goal celebration',
};
export const spriteInspectorMarkup=()=>`<canvas width="220" height="156" class="sprite-inspector" aria-label="Footballer animation preview"></canvas>
  <div class="form-grid">
    ${field('Animation',`<select data-sprite-pose aria-label="Animation">${Object.keys(clips).map(p=>option(p,poseNames[p as Pose]??p,'run')).join('')}</select>`)}
    ${field('Direction',`<select data-sprite-facing aria-label="Direction">${['right','left','up','down'].map(direction=>option(direction,direction,'right')).join('')}</select>`)}
    ${field('Kit colors','<select data-sprite-kit aria-label="Kit colors"><option value="nation">National</option><option value="club">Club</option></select>')}
    ${field('Playback speed','<select data-sprite-speed aria-label="Playback speed"><option value=".5">Half speed</option><option value="1" selected>Normal</option><option value="1.5">Fast</option></select>')}
  </div><div class="row sprite-buttons"><button class="btn secondary" type="button" data-sprite-toggle>Pause</button>
    <button class="btn secondary" type="button" data-sprite-step>Next frame</button>
    <label><input type="checkbox" data-sprite-grid> Show anchors</label></div><p class="sprite-meta" data-sprite-meta></p>`;

export function inspectSprite(dialog:HTMLDialogElement,card:Card){
  const canvas=dialog.querySelector<HTMLCanvasElement>('canvas.sprite-inspector')!;
  const c=canvas.getContext('2d',{alpha:false})!;
  const poseControl=dialog.querySelector<HTMLSelectElement>('[data-sprite-pose]')!;
  const facingControl=dialog.querySelector<HTMLSelectElement>('[data-sprite-facing]')!;
  const kitControl=dialog.querySelector<HTMLSelectElement>('[data-sprite-kit]')!;
  const speedControl=dialog.querySelector<HTMLSelectElement>('[data-sprite-speed]')!;
  const gridControl=dialog.querySelector<HTMLInputElement>('[data-sprite-grid]')!;
  const toggle=dialog.querySelector<HTMLButtonElement>('[data-sprite-toggle]')!;
  const step=dialog.querySelector<HTMLButtonElement>('[data-sprite-step]')!;
  const meta=dialog.querySelector<HTMLElement>('[data-sprite-meta]')!;
  const art=new FootballerSprites(),national=nationalKit(card.art!)!,club=clubKit(card.art!);
  if(!club)kitControl.options[1].disabled=true;
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start=0,offset=0,displayed=0,lastPose:Pose|undefined,lastFacing='',nextPaint=0;
  const describe=()=>{toggle.textContent=playing?'Pause':'Play';};
  describe();
  toggle.addEventListener('click',()=>{
    playing=!playing;
    offset=displayed;
    start=performance.now();
    describe();
  });
  step.addEventListener('click',()=>{
    playing=false;
    offset=(displayed+1)%clips[poseControl.value as Pose].frames.length;
    describe();
  });
  speedControl.addEventListener('change',()=>{start=performance.now();offset=displayed;});
  function draw(now:number){
    if(!canvas.isConnected||!dialog.open)return;
    requestAnimationFrame(draw);
    if(now<nextPaint)return;
    nextPaint=now+30;
    const pose=poseControl.value as Pose,dir=facingControl.value as Facing,clip=clips[pose];
    if(lastPose!==pose||lastFacing!==dir){
      lastPose=pose;lastFacing=dir;start=now;offset=0;
    }
    const time=playing?offset+Math.max(0,Math.floor((now-start)/1000*clip.fps*Number(speedControl.value))):offset;
    displayed=Math.min(time%(clip.frames.length+(clip.loop?0:3)),clip.frames.length-1);
    meta.textContent=`Frame ${displayed+1} of ${clip.frames.length}${clip.contact!==undefined?' · Contact frame '+(clip.contact+1):''}`;
    c.fillStyle='#182947';c.fillRect(0,0,220,156);
    c.fillStyle='#335474';c.fillRect(15,131,190,2);
    c.imageSmoothingEnabled=false;
    const showNational=kitControl.value==='nation';
    art.draw(c,card,showNational?national:club??national,dir,110,131,103,pose,displayed,false,showNational);
    if(gridControl.checked){
      const contact=clip.contact===displayed;
      c.fillStyle='#a6eabb';c.fillRect(105,131,11,1);c.fillRect(110,127,1,9);
      if(contact){c.fillStyle='#ffd95d';c.fillRect(dir==='left'?73:141,125,6,6);}
    }
  }
  requestAnimationFrame(draw);
}

export const skillPreviewMarkup=(initial:Skill)=>`<canvas width="164" height="102" class="sprite-inspector" data-skill-preview aria-label="Skill animation preview"></canvas>
  ${field('Preview move',`<select data-preview-move>${skills.map(skill=>option(skill,skillNames[skill],initial)).join('')}</select>`)}`;
export function previewSkill(dialog:HTMLDialogElement,card:Card,motion:boolean){
  const canvas=dialog.querySelector<HTMLCanvasElement>('[data-skill-preview]')!;
  const select=dialog.querySelector<HTMLSelectElement>('[data-preview-move]')!;
  const c=canvas.getContext('2d',{alpha:false})!;
  const art=new SpriteAtlas(),kit={main:'#32bba5',shade:'#206270',shorts:'#17223e'};
  let prior='',start=0,lastFrame=-1;
  const draw=(now:number)=>{
    if(!canvas.isConnected||!dialog.open)return;
    const move=select.value as Skill,clip=clips[move];
    if(prior!==move){prior=move;start=now;lastFrame=-1;}
    const frame=motion?Math.min(Math.floor((now-start)*clip.fps/1000)%(clip.frames.length+3),clip.frames.length-1):clip.contact??0;
    if(frame!==lastFrame){
      c.fillStyle='#173449';c.fillRect(0,0,164,102);c.fillStyle='#2d5265';c.fillRect(0,89,164,2);
      c.imageSmoothingEnabled=false;
      art.draw(c,76,87,82,card.look,kit,'right',move,frame);
      lastFrame=frame;
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
