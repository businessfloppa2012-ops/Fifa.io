import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import type {Input} from '../src/shared/match.ts';
import {kickoffCards,kickoffLineup} from '../src/shared/kickoff.ts';
import {byId} from '../src/shared/roster.ts';

type Diagnostics={phase:string;selected:number;x:number;y:number;vx:number;vy:number;owner:number;input:Input;charge:string|null;
  power:number;shots:number;passes:number;action:string;ack:number;paused:boolean};
async function state(page:Page):Promise<Diagnostics>{
  return JSON.parse((await page.locator('[data-controls]').textContent())||'{}');
}

function tab(page:Page,name:string){
  return page.getByRole('navigation',{name:'Clubhouse tabs'}).getByRole('button',{name,exact:true});
}
async function openAcademy(page:Page){
  await tab(page,'Play').click();
  await page.getByRole('button',{name:/^Football Academy /}).click();
}
async function openPractice(page:Page){
  await tab(page,'Play').click();
  await page.getByRole('button',{name:/^Practice Arena /}).click();
}
async function openKickoff(page:Page){
  await tab(page,'Play').click();
  await page.getByRole('button',{name:/^Quick Match /}).click();
}
async function openStars(page:Page){
  await tab(page,'Club').click();
  await page.getByRole('navigation',{name:'Club pages'}).getByRole('button',{name:'Players',exact:true}).click();
  await page.getByRole('button',{name:'International stars',exact:true}).click();
}

test('clubhouse starts a live practice pitch, charges a shot, pauses and exits',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?controls=1');
  await expect(page.locator('.clubhouse-brand')).toContainText('RETRO LEAGUE');
  await openPractice(page);
  await expect(page.locator('.field-canvas')).toBeVisible();
  const pitch=page.locator('.field-canvas');
  const thumbnail=()=>pitch.evaluate((surface:HTMLCanvasElement)=>{
    const image=document.createElement('canvas');image.width=64;image.height=36;
    image.getContext('2d')!.drawImage(surface,0,0,64,36);
    return image.toDataURL();
  });
  await expect.poll(async()=>(await thumbnail()).length,{timeout:12000}).toBeGreaterThan(700);
  await expect.poll(async()=>(await state(page)).phase).toBe('In play');
  for(const [key,axis,direction] of [['KeyD','x',1],['KeyA','x',-1],['KeyW','y',-1],['KeyS','y',1]] as const){
    const start=(await state(page))[axis];
    await page.keyboard.down(key);
    await expect.poll(async()=>((await state(page))[axis]-start)*direction).toBeGreaterThan(6);
    await page.keyboard.up(key);
    await expect.poll(async()=>Math.hypot((await state(page)).vx,(await state(page)).vy)).toBe(0);
  }
  const before=await state(page);
  await page.keyboard.press('Tab');
  await expect.poll(async()=>(await state(page)).selected).not.toBe(before.selected);
  const switched=await state(page);
  await page.keyboard.down('KeyD');await page.keyboard.down('KeyW');
  await expect.poll(async()=>{const next=await state(page);return Math.min(next.x-switched.x,switched.y-next.y);}).toBeGreaterThan(6);
  await page.keyboard.up('KeyD');await page.keyboard.up('KeyW');
  expect((await state(page)).selected).toBe(switched.selected);
  await page.keyboard.press('Tab');
  await expect.poll(async()=>(await state(page)).selected).toBe(before.owner);
  const bounds=(await pitch.boundingBox())!;
  await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5);
  await page.keyboard.down('KeyQ');await page.keyboard.down('KeyC');await page.mouse.down();
  await expect.poll(async()=>(await state(page)).charge).toBe('power');
  await page.keyboard.up('KeyQ');await page.keyboard.up('KeyC');
  await expect.poll(async()=>parseFloat((await page.locator('.meter.power span').getAttribute('style'))?.split(':')[1]??'0')).toBeGreaterThan(20);
  await page.keyboard.press('KeyP');await expect(page.getByRole('heading',{name:'Match paused'})).toBeVisible();
  await page.mouse.up();
  await page.getByRole('button',{name:'Resume',exact:true}).click();
  await expect.poll(async()=>(await state(page)).power).toBe(0);
  expect((await state(page)).shots).toBe(0);
  await page.mouse.down({button:'right'});
  await expect.poll(async()=>(await state(page)).charge).toBe('pass');
  await page.mouse.move(0,0);await page.mouse.up({button:'right'});
  await expect.poll(async()=>(await state(page)).passes).toBe(1);
  await page.keyboard.press('Escape');await expect(page.getByRole('heading',{name:'Match paused'})).toBeVisible();
  await page.locator('.match-dialog').getByRole('button',{name:'Leave match'}).click();
  await expect(page.locator('.clubhouse-brand')).toContainText('RETRO LEAGUE');
  expect(errors).toEqual([]);
});
test('close dribble uses two generated walk frames and shows the controlled footballer',async({page,browserName},info)=>{
  test.skip(browserName==='firefox','Walk frames are covered in Chromium and WebKit');
  await page.setViewportSize({width:1264,height:452});
  await page.addInitScript(()=>{
    const columns=new Set<number>();
    Object.defineProperty(window,'walkColumns',{value:columns});
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(this:CanvasRenderingContext2D,...args:Parameters<CanvasRenderingContext2D['drawImage']>){
      const atlas=args[0];
      if(this.canvas.classList.contains('field-canvas')&&atlas instanceof HTMLCanvasElement&&atlas.width===384&&atlas.height===64&&args[1]<128)columns.add(args[1]);
      return Reflect.apply(draw,this,args);
    } as typeof draw;
  });
  await page.goto('/?controls=1');
  await openPractice(page);
  await expect(page.locator('[data-player-name]')).toHaveText('7 Ronaldo');
  await expect(page.locator('.athlete-identity img')).toHaveAttribute('src',/ronaldo-portrait.png$/);
  await page.screenshot({path:info.outputPath('match-capture-viewport.png')});
  const start=await state(page);
  await page.keyboard.down('KeyQ');await page.keyboard.down('KeyD');
  await expect.poll(async()=>(await state(page)).x-start.x).toBeGreaterThan(8);
  await expect.poll(()=>page.evaluate(()=>Array.from((window as unknown as {walkColumns:Set<number>}).walkColumns).sort((a,b)=>a-b))).toEqual([0,64]);
  await page.keyboard.up('KeyD');await page.keyboard.up('KeyQ');
});
test('Academy changes its rule preview and runs a playable penalty and event timeline',async({page,browserName})=>{
  test.skip(browserName==='firefox','Academy is covered in Chromium and WebKit');
  await page.goto('/?controls=1');
  await openAcademy(page);
  await expect(page.getByRole('heading',{name:'Football Academy'})).toBeVisible();
  await page.getByLabel('Decision',{exact:true}).selectOption('3');
  await expect(page.locator('[data-academy-preview]')).toContainText('indirect free kick');
  await page.locator('[data-academy-line]').fill('670');
  await expect(page.locator('[data-academy-review]')).toContainText('Onside');
  const penalty=page.locator('.academy-lesson').filter({has:page.getByRole('heading',{name:'Penalties',exact:true})});
  await penalty.getByRole('button',{name:'Practise',exact:true}).click();
  await expect(page.locator('[data-set-piece]')).toContainText(/Hold M1/);
  await expect(page.locator('.penalty-target')).toBeVisible();
  const stage=await page.locator('.field-canvas').boundingBox();
  await page.mouse.move(stage!.x+stage!.width/2,stage!.y+stage!.height/2);
  await page.keyboard.down('KeyD');await page.mouse.down();
  await expect.poll(async()=>(await state(page)).power).toBeGreaterThan(.2);
  await page.keyboard.up('KeyD');await page.mouse.up();
  await expect.poll(async()=>(await state(page)).shots).toBe(1);
  await page.keyboard.press('Escape');
  if(await page.getByRole('button',{name:'Pause or open match menu'}).isVisible()&&!(await page.getByRole('button',{name:'Match events',exact:true}).isVisible()))await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Match events',exact:true}).click();
  await expect(page.locator('.match-events')).toContainText('Penalty taken');
});
test('offline Auto Play waits ten simulation seconds and yields to movement',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Auto Play timing is covered once');
  await page.addInitScript(()=>localStorage.setItem('football-settings',JSON.stringify({autoPlay:true})));
  await page.goto('/?controls=1');
  await openKickoff(page);
  // This seeded kickoff stays in open play long enough to measure the full idle threshold.
  await page.getByRole('combobox',{name:'AI difficulty'}).selectOption('2');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect.poll(async()=>(await state(page)).phase).toBe('In play');
  const tick=async()=>(await state(page) as Diagnostics&{tick:number}).tick;
  await expect.poll(tick,{timeout:18000}).toBeGreaterThan(570);
  await expect(page.locator('[data-auto-status]')).toBeHidden();
  await expect(page.locator('[data-auto-status]')).toBeVisible({timeout:16000});
  expect(await tick()).toBeGreaterThanOrEqual(650);
  await page.keyboard.down('KeyW');
  await expect(page.locator('[data-auto-status]')).toBeHidden();
  await page.keyboard.up('KeyW');
});
test('desktop, phone and tablet widths stay inside the viewport',async({page},info)=>{
  await page.goto('/');
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080],[2560,1080]]){
    await page.setViewportSize({width,height});
    await expect(page.locator('.home-fixture')).toBeVisible();
    await expect(page.getByRole('navigation')).toHaveCount(1);
    await expect(page.getByRole('navigation',{name:'Clubhouse tabs'}).getByRole('button')).toHaveCount(5);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    if(info.project.name==='chromium'&&(width===1366||width===390))await page.screenshot({path:info.outputPath('clubhouse-'+width+'.png'),fullPage:true});
  }
});
test('landscape touch uses the joystick and holds a shot simultaneously',async({browser,browserName})=>{
  test.skip(browserName==='firefox','Playwright Firefox mobile touch emulation is unavailable');
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  await page.goto('/?controls=1');await openPractice(page);
  const joystick=page.locator('.joystick'),shoot=page.getByRole('button',{name:'SHOOT',exact:true});
  await expect(joystick).toBeVisible();await expect(shoot).toBeVisible();
  await expect(page.locator('.touch-actions button')).toHaveCount(4);
  await expect(page.locator('.match-screen')).toHaveAttribute('data-quality','Low');
  expect((await shoot.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const fire=async(selector:string,id:number)=>{
    await page.locator(selector).evaluate((el,id)=>{
      const r=el.getBoundingClientRect();const handler=el as HTMLElement;
      handler.setPointerCapture=()=>{};
      el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:id,pointerType:'touch',clientX:r.x+r.width*.79,clientY:r.y+r.height*.62,bubbles:true}));
    },id);
  };
  const initial=await state(page);
  await fire('.joystick',31);await fire('[data-control=shot]',32);
  await expect.poll(async()=>parseFloat((await page.locator('.meter.power span').getAttribute('style'))?.split(':')[1]??'0')).toBeGreaterThan(18);
  await expect(shoot).toHaveClass(/held/);
  await expect.poll(async()=>(await state(page)).x-initial.x).toBeGreaterThan(8);
  await page.screenshot({path:test.info().outputPath('landscape-match.png')});
  await page.locator('[data-control=shot]').evaluate(el=>{
    const r=el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerup',{pointerId:32,pointerType:'touch',bubbles:true,clientX:r.x+r.width*.79,clientY:r.y+r.height*.62}));
  });
  await expect.poll(async()=>(await state(page)).shots).toBe(1);
  await expect(page.locator('[data-slot-control="topRight"]')).not.toHaveClass(/held/);
  await page.setViewportSize({width:390,height:844});
  const primary=page.locator('[data-slot-control="topRight"]');
  await expect(joystick).toBeVisible();await expect(primary).toBeVisible();
  const bounds=(await primary.boundingBox())!;
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(844);
  await context.close();
});

test('mobile controls suppress long-press browser gestures and release a cancelled shot safely',async({browser,browserName})=>{
  test.skip(browserName==='firefox','Touch emulation uses Chromium and WebKit');
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  try{
    await page.goto('/?controls=1');await openPractice(page);
    const joystick=page.locator('.joystick'),sprint=page.locator('[data-slot-control=bottomRight]'),shot=page.locator('[data-slot-control=topRight]');
    await expect(sprint).toBeVisible();
    expect(await sprint.evaluate(el=>{
      const selection=getComputedStyle(el).userSelect;
      return [selection,...['contextmenu','selectstart','dragstart'].map(name=>!el.dispatchEvent(new Event(name,{cancelable:true,bubbles:true})))];
    })).toEqual(['none',true,true,true]);
    const pointer=(el:typeof shot,type:string,id:number,delta=0)=>el.evaluate((button,{type,id,delta})=>{
      const r=button.getBoundingClientRect();(button as HTMLElement).setPointerCapture=()=>{};
      button.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,clientX:r.x+r.width*.8+delta,clientY:r.y+r.height*.5}));
    },{type,id,delta});
    await pointer(joystick,'pointerdown',1);await pointer(sprint,'pointerdown',2);
    await expect.poll(async()=>(await state(page)).input.bits&1).toBe(1);
    await pointer(shot,'pointerdown',3);
    await expect.poll(async()=>(await state(page)).power).toBeGreaterThan(.13);
    await pointer(shot,'pointercancel',3);
    await expect.poll(async()=>(await state(page)).power).toBe(0);
    await pointer(sprint,'pointerup',2,55);
    await expect.poll(async()=>(await state(page)).input.bits).toBe(0);
    expect((await state(page)).shots).toBe(0);
    await expect(sprint).not.toHaveClass(/held/);
    const before=(await state(page)).x;
    await pointer(joystick,'pointerdown',4);
    await expect.poll(async()=>(await state(page)).x-before).toBeGreaterThan(5);
    await pointer(joystick,'pointerup',4);
  }finally{await context.close();}
});

test('WebKit phone and tablet use the touch graphics settings independently of PC',async({browser,browserName,page})=>{
  test.skip(browserName!=='webkit','Runs in WebKit with touch and desktop contexts');
  const useSettings=(settings:{fps:number;quality:string;mobileFps:number;mobileQuality:string})=>
    localStorage.setItem('football-settings',JSON.stringify(settings));
  const settings={fps:60,quality:'High',mobileFps:30,mobileQuality:'Low'};
  for(const viewport of [{width:844,height:390},{width:1024,height:768}]){
    const context=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:2});
    try{
      const touch=await context.newPage();await touch.addInitScript(useSettings,settings);
      await touch.goto('/');await openPractice(touch);
      const match=touch.locator('.match-screen');
      await expect(match).toHaveAttribute('data-quality','Low');
      await expect(match).toHaveAttribute('data-fps','30');
      await expect(touch.locator('[data-player-name]')).toBeVisible();
      expect((await touch.getByRole('button',{name:'SHOOT',exact:true}).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }finally{await context.close();}
  }
  await page.addInitScript(useSettings,settings);await page.goto('/');
  await openPractice(page);
  await expect(page.locator('.match-screen')).toHaveAttribute('data-quality','High');
  await expect(page.locator('.match-screen')).toHaveAttribute('data-fps','60');
});

test('featured practice selects the real athlete and the drills remain available',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Featured practice is covered once');
  await page.goto('/');
  await tab(page,'Play').click();
  await page.getByRole('button',{name:/^Featured Players /}).click();
  await expect(page.getByRole('button',{name:/Chloë Kelly.*Arsenal Women/})).toBeVisible();
  await page.getByRole('button',{name:/Jamal Musiala/}).click();
  await expect(page.locator('[data-player-name]')).toHaveText('10 Musiala');
  await page.getByRole('button',{name:'Drills',exact:true}).click();
  await page.getByRole('button',{name:/Rainbow flick/}).click();
  await expect(page.getByRole('button',{name:'Reset drill'})).toBeVisible();
  await page.keyboard.press('Digit3');
  await expect(page.locator('[data-training]')).toContainText('Completed');
});
test('a standard gamepad controls movement, charges a finesse shot and pauses',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Standard Gamepad API simulation');
  await page.addInitScript(()=>{
    const pad={mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(window,'retroTestPad',{value:pad});
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  const pad=async(axes:number[],buttons:number[])=>page.evaluate(({axes,buttons})=>{
    const input=(window as unknown as {retroTestPad:{axes:number[];buttons:{pressed:boolean;value:number}[]}}).retroTestPad;
    input.axes=axes;
    input.buttons.forEach((button,i)=>{button.pressed=buttons.includes(i);button.value=Number(button.pressed);});
  },{axes,buttons});
  await page.goto('/?controls=1');
  await openPractice(page);
  await expect.poll(async()=>(await state(page)).phase).toBe('In play');
  const before=await state(page);
  await pad([.8,-.55,0,0],[]);
  await expect.poll(async()=>Math.min((await state(page)).x-before.x,before.y-(await state(page)).y)).toBeGreaterThan(5);
  await pad([0,0,0,0],[5,1]);
  await expect.poll(async()=>(await state(page)).charge).toBe('finesse');
  expect((await state(page)).selected).toBe(before.selected);
  await pad([0,0,0,0],[9]);
  await expect(page.getByRole('heading',{name:'Match paused'})).toBeVisible();
});
test('browser club keeps earned cards and the selected formation when the server has no account database',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Browser store persistence is covered once');
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/api/capabilities',route=>route.fulfill({json:{online:true,progression:false,ranked:false,version:'test'}}));
  await page.goto('/');
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create local club'}).click();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('0');
  await page.getByRole('button',{name:'Open starter pack'}).click();
  await expect(page.locator('.reveal-grid .player-card')).toHaveCount(14);
  await expect.poll(()=>page.locator('[data-walkout]').evaluate((canvas:HTMLCanvasElement)=>
    canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data.some((value,i)=>i%4===3&&value>0))).toBe(true);
  await page.getByRole('button',{name:'Build Team'}).click();
  await page.getByLabel('Formation',{exact:true}).selectOption('4-2-4');
  await page.getByRole('button',{name:'Save squad'}).click();
  await page.reload();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('500');
  await tab(page,'Club').click();
  await expect(page.getByLabel('Formation',{exact:true})).toHaveValue('4-2-4');
  await expect(page.locator('.squad-slot')).toHaveCount(11);
  expect(errors).toEqual([]);
});
test('new guest collects a legal XI and reserves exactly once',async({page})=>{
  let finish!:()=>void;
  const startup=new Promise<void>(resolve=>{finish=resolve;});
  await page.route('**/api/capabilities',async route=>{await startup;await route.continue();},{times:1});
  await page.goto('/');
  try{await expect(page.locator('#app')).toHaveAttribute('aria-busy','true');}
  finally{finish();}
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create guest club'}).click();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('0');
  await page.getByRole('button',{name:'Open starter pack'}).click();
  await expect(page.locator('.reveal-grid .player-card')).toHaveCount(14);
  await page.getByRole('button',{name:'Build Team'}).click();
  await expect(page.locator('.squad-slot')).toHaveCount(11);
  await expect(page.locator('.squad-reserves .player-card')).toHaveCount(3);
  await page.reload();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('500');
  await openAcademy(page);
  await page.getByRole('button',{name:'Guided practice',exact:true}).click();
  await expect(page.getByRole('button',{name:'Open starter pack'})).toHaveCount(0);
});
test('the movement lesson completes after real input and resumes at sprint after reload',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Training progression is covered once');
  await page.goto('/?controls=1');
  await openAcademy(page);
  await page.getByRole('button',{name:'Guided practice',exact:true}).click();
  await page.getByRole('button',{name:'Start Academy',exact:true}).click();
  await page.getByRole('button',{name:'Start practice',exact:true}).click();
  await expect(page.locator('.lesson-guide')).toContainText('Find space');
  await page.keyboard.down('KeyS');
  await expect(page.getByRole('heading',{name:'Lesson complete'})).toBeVisible();
  await page.keyboard.up('KeyS');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.reload();
  await openAcademy(page);
  await page.getByRole('button',{name:'Guided practice',exact:true}).click();
  await page.getByRole('button',{name:'Start practice',exact:true}).click();
  await expect(page.locator('.lesson-guide')).toContainText('Break into a sprint');
  await expect(page.locator('.lesson-guide')).toContainText('Hold Shift');
});
test('Quick Start and Skip reach the starter squad, and the skill editor retains touch assignments',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Onboarding and skill settings covered once');
  await page.route('**/api/capabilities',route=>route.fulfill({json:{online:true,progression:false,ranked:false,version:'test'}}));
  await page.goto('/?controls=1');
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create local club'}).click();
  await page.getByRole('button',{name:'Quick Start',exact:true}).click();
  await expect(page.getByText('Make a pass',{exact:true})).toBeVisible();
  await expect(page.getByText('Break into a sprint',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Skip for now',exact:true}).click();
  await expect(page.locator('#starter-squad')).toBeFocused();
  await page.getByRole('button',{name:'Open starter pack'}).click();
  await expect(page.locator('.reveal-grid .player-card')).toHaveCount(14);
  await page.getByRole('button',{name:'Build Team'}).click();
  const openSkills=async()=>{
    await page.getByRole('button',{name:'Settings',exact:true}).click();
    await page.getByRole('button',{name:/^Controls /}).click();
    await page.getByRole('button',{name:/^Skill Moves /}).click();
  };
  await openSkills();await page.getByRole('combobox',{name:'Swipe right',exact:true}).selectOption('rainbow');
  await expect(page.getByRole('combobox',{name:'Preview move',exact:true})).toHaveValue('rainbow');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading',{name:'My Squad'})).toBeVisible();
  await page.reload();
  await openSkills();
  await expect(page.getByRole('combobox',{name:'Swipe right',exact:true})).toHaveValue('rainbow');
});
test('a phone-sized clubhouse saves a plan and spends a reserve only after review',async({page,browserName})=>{
  test.skip(browserName==='firefox','Phone-sized club flow covered on Chromium and WebKit');
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/capabilities',route=>route.fulfill({json:{online:true,progression:false,ranked:false,version:'test'}}));
  await page.goto('/?controls=1');
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create local club'}).click();
  await page.getByRole('button',{name:'Open starter pack'}).click();
  await page.getByRole('button',{name:'Build Team'}).click();
  await page.getByRole('button',{name:'Game Plans and bench'}).click();
  await page.getByLabel('Plan name').fill('Late push');
  await page.getByLabel('Game Plan formation').selectOption('4-2-4');
  await page.getByRole('button',{name:'Save Game Plan'}).click();
  await expect(page.getByRole('button',{name:'Late push',exact:true})).toBeVisible();
  const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>('body *')).filter(el=>
    el.getBoundingClientRect().right>innerWidth+.5).map(el=>[el.tagName,el.className,Math.round(el.getBoundingClientRect().right)]));
  expect(overflow).toEqual([]);
  const keeper=byId.get(kickoffLineup[0])!;
  const reserve=kickoffCards.map(id=>byId.get(id)!).find(c=>c.position==='GK'&&c.id!==keeper.id)!;
  await page.getByRole('button',{name:'Bench',exact:true}).click();
  await page.getByRole('checkbox',{name:new RegExp(reserve.name)}).uncheck();
  await page.getByRole('button',{name:'Save bench'}).click();
  await expect(page.getByText('Matchday bench saved.',{exact:true})).toBeVisible();
  await page.reload();
  await tab(page,'Club').click();
  await page.getByRole('button',{name:'Game Plans and bench'}).click();
  await expect(page.getByLabel('Game Plan formation')).toHaveValue('4-2-4');
  await page.getByRole('button',{name:'Back to My Team'}).click();
  await page.getByRole('button',{name:'Play for Club'}).click();
  await page.getByLabel('Match length').selectOption('30');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect.poll(async()=>(await state(page)).phase).toBe('In play');
  await page.getByRole('button',{name:'Team',exact:true}).click();
  await page.getByRole('button',{name:/Late push 4-2-4/}).click();
  await expect(page.getByText('Current formation')).toContainText('4-2-4');
  await page.getByRole('button',{name:'Queue substitution'}).click();
  const feedback=page.locator('[data-team-feedback]');
  await expect(feedback).toContainText('Substitution queued');
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(feedback).toContainText('Substitution cancelled');
  await page.getByRole('button',{name:'Back to match'}).click();
  await page.getByRole('button',{name:'Pause or open match menu'}).click();
  await page.locator('.match-dialog').getByRole('button',{name:'Leave match'}).click();
  await tab(page,'Club').click();
  await page.getByRole('navigation',{name:'Club pages'}).getByRole('button',{name:'Players',exact:true}).click();
  const collection=page.locator('#card-results');
  const card=page.getByRole('button',{name:'Develop footballer'});
  await page.getByPlaceholder('Player or club').fill(keeper.name);
  await collection.getByRole('button',{name:new RegExp(keeper.name)}).click();
  await card.click();
  await page.getByRole('button',{name:'Add training materials'}).click();
  await page.getByRole('checkbox',{name:new RegExp(reserve.name)}).check();
  await expect(page.locator('[data-training-preview]')).toContainText('50 coins');
  await page.getByRole('button',{name:'Review training'}).click();
  await expect(page.getByRole('dialog')).toContainText(reserve.name);
  await page.getByRole('button',{name:'Confirm training'}).click();
  await expect(page.getByText('Training applied.',{exact:true})).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText(/Level|level/);
  await page.getByRole('button',{name:'Close dialog'}).click();
  await page.getByPlaceholder('Player or club').fill(reserve.name);
  await expect(collection.getByRole('button',{name:new RegExp(reserve.name)})).toHaveCount(0);
});
test('two isolated browsers join a private room, synchronize, spectate, and resume a seat',async({browser})=>{
  const [a,b,c]=await Promise.all([browser.newContext(),browser.newContext(),browser.newContext()]);
  const [host,away,watch]=await Promise.all([a.newPage(),b.newPage(),c.newPage()]);
  await Promise.all([host.goto('/?controls=1'),away.goto('/?controls=1')]);
  await tab(host,'Play').click();
  await host.getByRole('button',{name:/^Online Play /}).click();
  await host.getByRole('button',{name:/Private Match Create/}).click();
  await host.getByRole('button',{name:'Create room',exact:true}).click();
  const room=await host.getByRole('heading',{name:/^Room [A-F0-9]{6}$/}).textContent();
  const code=room!.slice(-6);
  await away.goto('/?controls=1&room='+code);
  await away.getByRole('button',{name:'Join room'}).click();
  await expect(away.getByRole('heading',{name:'Room '+code})).toBeVisible();
  await host.getByRole('button',{name:'Ready up'}).click();await away.getByRole('button',{name:'Ready up'}).click();
  await expect(host.locator('.field-canvas')).toBeVisible();
  await expect(away.locator('.field-canvas')).toBeVisible();
  await watch.goto('/?room='+code);
  await watch.getByRole('button',{name:'Spectate',exact:true}).click();
  await expect(watch.getByText('Spectating',{exact:true})).toBeVisible();
  await expect.poll(async()=>host.locator('.match-score strong').textContent()).not.toEqual('00:00');
  const initial=await state(host);
  await host.keyboard.press('Tab');
  await expect.poll(async()=>(await state(host)).selected).not.toBe(initial.selected);
  const moved=await state(host);
  await host.keyboard.down('KeyW');
  await expect.poll(async()=>moved.y-(await state(host)).y).toBeGreaterThan(7);
  await host.keyboard.up('KeyW');
  await expect.poll(async()=>(await state(host)).vy).toBe(0);
  await away.reload();
  await expect(away.locator('.field-canvas')).toBeVisible();
  await expect(away.locator('.athlete-hud strong')).not.toBeEmpty();
  await expect.poll(async()=>{
    const convert=(clock:string|null)=>{const [m,s]=String(clock).split(':').map(Number);return m*60+s;};
    const times=await Promise.all([host.locator('.match-score strong').textContent(),away.locator('.match-score strong').textContent()]);
    const [one,two]=times.map(convert);
    return Math.abs(one-two);
  }).toBeLessThan(45);
  await expect.poll(async()=>{
    const read=(page:typeof host)=>page.locator('.score-side b').allTextContents();
    const [homeScore,awayScore]=await Promise.all([read(host),read(away)]);
    return homeScore.join(':')===awayScore.join(':');
  }).toBe(true);
  await Promise.all([a.close(),b.close(),c.close()]);
});
test('two visitors enter public casual matchmaking',async({browser,browserName})=>{
  test.skip(browserName!=='chromium','Public queue covered once in Chromium');
  const [a,b]=await Promise.all([browser.newPage(),browser.newPage()]);
  await Promise.all([a.goto('/'),b.goto('/')]);
  for(const page of [a,b]){await tab(page,'Play').click();await page.getByRole('button',{name:/^Online Play /}).click();}
  for(const page of [a,b])await page.getByRole('button',{name:/Casual Match Find/}).click();
  await expect(a.getByText('Casual match',{exact:true})).toBeVisible();
  await expect(b.locator('.field-canvas')).toBeVisible();
  await Promise.all([a.close(),b.close()]);
});
test('a complete server-run club match grants XP and records the score',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Full server match covered once in Chromium');
  test.setTimeout(70000);
  await page.goto('/');
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create guest club'}).click();
  await page.getByRole('button',{name:'Open starter pack'}).click();
  await page.getByRole('button',{name:'Build Team'}).click();
  await page.getByRole('button',{name:'Game Plans and bench'}).click();
  await page.getByLabel('Plan name').fill('Press high');
  await page.getByLabel('Game Plan formation').selectOption('4-3-3 Attack');
  await page.getByRole('button',{name:'Save Game Plan'}).click();
  await expect(page.getByRole('button',{name:'Press high',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Player roles'}).click();
  await page.getByRole('combobox',{name:'Penalties',exact:true}).selectOption(kickoffLineup[6]);
  await page.getByRole('button',{name:'Save roles'}).click();
  await expect(page.getByText('Player roles saved.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back to My Team'}).click();
  await page.getByRole('button',{name:'Play for Club'}).click();
  await page.getByLabel('Match length').selectOption('30');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect(page.locator('.field-canvas')).toBeVisible();
  await expect.poll(()=>page.locator('.match-score strong').textContent()).not.toEqual('00:00');
  await page.getByRole('button',{name:'Team',exact:true}).click();
  await page.getByRole('button',{name:/Press high 4-3-3 Attack/}).click();
  await expect(page.locator('[data-team-feedback]')).toHaveText('Game Plan updated.');
  await expect(page.getByText('Current formation')).toContainText('4-3-3 Attack');
  await page.getByRole('button',{name:'Back to match'}).click();
  // Exercise several lanes for longer than the 3-second activity requirement.
  // A single straight run can stall at a touchline or against a defender.
  for(const key of ['KeyD','KeyS','KeyA','KeyW','KeyD','KeyS']){
    await page.keyboard.down(key);
    await page.waitForTimeout(1130);
    await page.keyboard.up(key);
  }
  await expect(page.getByRole('heading',{name:'Full-time'})).toBeVisible({timeout:55000});
  await expect(page.locator('[data-reward]')).toContainText('XP');
  await page.getByRole('button',{name:'Return to clubhouse'}).click();
  await page.getByRole('button',{name:/Guest Club Level/}).click();
  await expect(page.getByRole('cell',{name:'Play for Club',exact:true})).toBeVisible();
  await page.getByRole('navigation',{name:'Clubhouse tabs'}).getByRole('button',{name:'Events',exact:true}).click();
  await page.locator('#kickoff-match').getByRole('button',{name:'Claim',exact:true}).click();
  await expect(page.getByRole('button',{name:'Draft vouchers'})).toHaveText('1');
  await page.getByRole('button',{name:'Draft vouchers'}).click();
  await page.getByRole('button',{name:'Draft · 1 voucher'}).click();
  await page.getByRole('button',{name:'Confirm draft'}).click();
  await expect(page.getByRole('heading',{name:'Draft complete'})).toBeVisible();
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await expect(page.getByRole('button',{name:'Draft vouchers'})).toHaveText('0');
  await page.getByRole('navigation',{name:'Clubhouse tabs'}).getByRole('button',{name:'Store',exact:true}).click();
  await page.getByRole('button',{name:'1,000',exact:true}).click();
  await page.getByRole('button',{name:'Open pack',exact:true}).click();
  await expect(page.locator('.reveal-grid .player-card')).toHaveCount(1);
});
test('Retro League plays on Canvas 2D with WebGL disabled and assets present',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Canvas dependency smoke check');
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      return type.startsWith('webgl')?null:Reflect.apply(get,this,[type,...args]);
    }});
  });
  const unsupported:string[]=[];
  page.on('request',r=>{if(/\.glb(?:$|\?)/.test(r.url()))unsupported.push(r.url());});
  await page.goto('/');
  await expect(page).toHaveTitle('Retro League');
  await openStars(page);
  const portrait=page.locator('.spotlight-player img').first();
  await portrait.scrollIntoViewIfNeeded();
  await expect.poll(()=>portrait.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(80);
  await openKickoff(page);
  await expect(page.getByLabel('Home kit')).toBeVisible();
  await page.getByLabel('Away kit').selectOption('alternate');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect(page.locator('[data-pitch="2D"]')).toBeVisible();
  await expect.poll(()=>page.locator('[data-pitch="2D"]').evaluate((c:HTMLCanvasElement)=>c.width)).toBeGreaterThan(360);
  expect(unsupported).toEqual([]);
});
test('Ronaldo and Messi use different player art and sliding uses a generated frame on the pitch',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Generated sprite frame selection is covered once');
  await page.addInitScript(()=>{
    const canvas=CanvasRenderingContext2D.prototype;
    const draw=canvas.drawImage,frames:number[]=[];
    Object.defineProperty(window,'footballerFrames',{value:frames});
    canvas.drawImage=function(this:CanvasRenderingContext2D,img:CanvasImageSource,...args:number[]){
      if(this.canvas.matches('[data-pitch]')&&img instanceof HTMLCanvasElement&&img.width===256&&img.height===64&&args.length===8)frames.push(args[0]);
      return Reflect.apply(draw,this,[img,...args]);
    } as typeof draw;
  });
  await page.goto('/?controls=1');
  await openStars(page);
  await expect(page.getByRole('button',{name:/Cristiano Ronaldo/}).locator('img')).toHaveAttribute('src',/ronaldo-body\.png$/);
  await expect(page.getByRole('button',{name:/Lionel Messi/}).locator('img')).toHaveAttribute('src',/messi-body\.png$/);
  await page.getByRole('button',{name:/Cristiano Ronaldo/}).click();
  await expect(page.getByText('Al Nassr',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Preview animations'}).click();
  const inspector=page.getByRole('dialog');
  await expect(inspector.getByRole('heading',{name:/Ronaldo.*Animations/})).toBeVisible();
  await inspector.getByLabel('Direction',{exact:true}).selectOption('up');
  await inspector.getByLabel('Kit colors',{exact:true}).selectOption('club');
  await inspector.getByRole('button',{name:'Next frame'}).click();
  await expect(inspector.getByRole('button',{name:'Play',exact:true})).toBeVisible();
  await expect(inspector.locator('[data-sprite-meta]')).toContainText(' of ');
  await inspector.getByRole('button',{name:'Close dialog'}).click();
  await page.getByRole('button',{name:/Cristiano Ronaldo/}).click();
  await page.getByRole('button',{name:'Train with Ronaldo'}).click();
  await expect(page.locator('[data-player-name]')).toHaveText('7 Ronaldo');
  const drawn=()=>page.evaluate(()=>(window as unknown as {footballerFrames:number[]}).footballerFrames);
  await expect.poll(async()=>(await drawn()).includes(0)).toBeTruthy();
  await page.keyboard.down('KeyQ');await page.keyboard.down('KeyD');
  await expect.poll(async()=>(await drawn()).includes(128)).toBeTruthy();
  await page.keyboard.up('KeyD');await page.keyboard.up('KeyQ');
  await page.getByRole('button',{name:'Drills',exact:true}).click();
  await page.getByRole('button',{name:/Win the ball/}).click();
  await page.keyboard.press('KeyE');
  await expect.poll(async()=>(await drawn()).includes(192)).toBeTruthy();
});

test('a season fixture updates standings and persists its result and facilities',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Season save is covered once');
  test.setTimeout(75000);
  await page.goto('/');
  await tab(page,'Club').click();
  await page.getByRole('navigation',{name:'Club pages'}).getByRole('button',{name:'Front office'}).click();
  await page.getByRole('heading',{name:'Medical centre',exact:true}).locator('..').getByRole('button',{name:/Upgrade/}).click();
  await expect(page.getByRole('meter',{name:'Medical centre level'})).toHaveAttribute('aria-valuenow','1');
  await page.getByRole('button',{name:'Season',exact:true}).click();
  await expect(page.getByLabel('Fixture schedule').locator('.current')).toContainText('MD 1');
  await page.getByRole('button',{name:'Match preview',exact:true}).click();
  await page.getByLabel('Match length').selectOption('30');
  await page.getByRole('button',{name:'Start match',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Full-time'})).toBeVisible({timeout:62000});
  await expect(page.locator('[data-reward]')).toContainText('Fixture saved');
  await page.getByRole('button',{name:'Return to season',exact:true}).click();
  await expect(page.getByLabel('Fixture schedule').locator('.current')).toContainText('MD 2');
  await page.reload();
  await tab(page,'Play').click();
  await page.getByRole('button',{name:/^Season Play/}).click();
  await page.getByRole('button',{name:'Standings',exact:true}).click();
  await expect(page.locator('.career-home td').nth(1)).toHaveText('1');
});
