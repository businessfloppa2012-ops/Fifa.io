import {test,expect} from '@playwright/test';

test('clubhouse starts a live practice pitch, charges a shot, pauses and exits',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'RETRO LEAGUE',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Practice Arena/}).click();
  await expect(page.locator('.field-canvas')).toBeVisible();
  const pitch=page.locator('.field-canvas');
  const thumbnail=()=>pitch.evaluate((surface:HTMLCanvasElement)=>{
    const image=document.createElement('canvas');image.width=64;image.height=36;
    image.getContext('2d')!.drawImage(surface,0,0,64,36);
    return image.toDataURL();
  });
  await expect.poll(async()=>(await thumbnail()).length,{timeout:12000}).toBeGreaterThan(700);
  const before=await thumbnail();
  await page.keyboard.down('KeyD');await page.waitForTimeout(480);await page.keyboard.up('KeyD');
  expect(await thumbnail()).not.toBe(before);
  await page.keyboard.down('KeyK');
  await expect.poll(async()=>parseFloat((await page.locator('.meter.power span').getAttribute('style'))?.split(':')[1]??'0')).toBeGreaterThan(20);
  await page.keyboard.up('KeyK');
  await page.keyboard.press('Escape');await expect(page.getByRole('heading',{name:'Match paused'})).toBeVisible();
  await page.locator('.match-dialog').getByRole('button',{name:'Leave match'}).click();
  await expect(page.getByRole('heading',{name:'RETRO LEAGUE',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
});
test('desktop, phone and tablet widths stay inside the viewport',async({page},info)=>{
  await page.goto('/');
  await page.evaluate(()=>document.fonts.ready);
  for(const [width,height] of [[360,640],[390,844],[844,390],[768,1024],[1024,768],[1366,768],[1920,1080],[2560,1080]]){
    await page.setViewportSize({width,height});
    await expect(page.locator('.hero')).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    if(info.project.name==='chromium'&&(width===1366||width===390))await page.screenshot({path:info.outputPath('clubhouse-'+width+'.png'),fullPage:true});
  }
});
test('landscape touch uses the joystick and holds a shot simultaneously',async({browser,browserName})=>{
  test.skip(browserName==='firefox','Playwright Firefox mobile touch emulation is unavailable');
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  await page.goto('/');await page.getByRole('button',{name:/Practice Arena/}).click();
  const joystick=page.locator('.joystick'),shoot=page.getByRole('button',{name:'SHOOT',exact:true});
  await expect(joystick).toBeVisible();await expect(shoot).toBeVisible();
  await expect(page.locator('.match-screen')).toHaveAttribute('data-quality','Low');
  expect((await shoot.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const fire=async(selector:string,id:number)=>{
    await page.locator(selector).evaluate((el,id)=>{
      const r=el.getBoundingClientRect();const handler=el as HTMLElement;
      handler.setPointerCapture=()=>{};
      el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:id,pointerType:'touch',clientX:r.x+r.width*.79,clientY:r.y+r.height*.62,bubbles:true}));
    },id);
  };
  await fire('.joystick',31);await fire('[data-control=shot]',32);
  await expect.poll(async()=>parseFloat((await page.locator('.meter.power span').getAttribute('style'))?.split(':')[1]??'0')).toBeGreaterThan(18);
  await expect(shoot).toHaveClass(/held/);
  await page.screenshot({path:test.info().outputPath('landscape-match.png')});
  await page.locator('[data-control=shot]').evaluate(el=>el.dispatchEvent(new PointerEvent('pointerup',{pointerId:32,pointerType:'touch',bubbles:true})));
  await expect(shoot).not.toHaveClass(/held/);
  await page.setViewportSize({width:390,height:844});
  await expect(joystick).toBeVisible();await expect(shoot).toBeVisible();
  const bounds=(await shoot.boundingBox())!;
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y+bounds.height).toBeLessThanOrEqual(844);
  await context.close();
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
      await touch.goto('/');await touch.getByRole('button',{name:/Practice Arena/}).click();
      const match=touch.locator('.match-screen');
      await expect(match).toHaveAttribute('data-quality','Low');
      await expect(match).toHaveAttribute('data-fps','30');
      await expect(touch.locator('[data-player-name]')).toBeVisible();
      expect((await touch.getByRole('button',{name:'SHOOT',exact:true}).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }finally{await context.close();}
  }
  await page.addInitScript(useSettings,settings);await page.goto('/');
  await page.getByRole('button',{name:/Practice Arena/}).click();
  await expect(page.locator('.match-screen')).toHaveAttribute('data-quality','High');
  await expect(page.locator('.match-screen')).toHaveAttribute('data-fps','60');
});

test('featured practice selects the real athlete and the drills remain available',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Featured practice is covered once');
  await page.goto('/');
  await page.getByRole('button',{name:/Featured Players/}).click();
  await expect(page.getByRole('button',{name:/Chloë Kelly.*Arsenal Women/})).toBeVisible();
  await page.getByRole('button',{name:/Jamal Musiala/}).click();
  await expect(page.locator('[data-player-name]')).toHaveText('10 Musiala');
  await page.getByRole('button',{name:'Drills',exact:true}).click();
  await page.getByRole('button',{name:/Rainbow flick/}).click();
  await expect(page.getByRole('button',{name:'Reset drill'})).toBeVisible();
  await page.keyboard.down('Space');await page.keyboard.down('KeyE');
  try{await expect(page.locator('[data-training]')).toContainText('Completed');}
  finally{await page.keyboard.up('KeyE');await page.keyboard.up('Space');}
});
test('a guest can open a pack, see cards and restore the collection after reload',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Guest Club profile'}).click();
  await page.getByRole('button',{name:'Create guest club'}).click();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('5,000');
  await page.getByRole('button',{name:'Packs',exact:true}).click();
  await page.getByRole('button',{name:'750',exact:true}).click();
  await page.getByRole('button',{name:'Open pack'}).click();
  await expect(page.getByRole('heading',{name:'Pack opened'})).toBeVisible();
  await expect(page.locator('.reveal-grid .player-card')).toHaveCount(3);
  await page.getByRole('button',{name:'Done'}).click();
  await page.reload();
  await expect(page.getByRole('button',{name:'Club coins'})).toHaveText('4,250');
  await page.getByRole('button',{name:'Roster',exact:true}).click();
  await expect(page.locator('.player-card')).not.toHaveCount(0);
});
test('two isolated browsers join a private room, synchronize, spectate, and resume a seat',async({browser})=>{
  const [a,b,c]=await Promise.all([browser.newContext(),browser.newContext(),browser.newContext()]);
  const [host,away,watch]=await Promise.all([a.newPage(),b.newPage(),c.newPage()]);
  await Promise.all([host.goto('/'),away.goto('/')]);
  await host.getByRole('button',{name:'Online Play',exact:true}).click();
  await host.getByRole('button',{name:/Private Match Create/}).click();
  await host.getByRole('button',{name:'Create room',exact:true}).click();
  const room=await host.getByRole('heading',{name:/^Room [A-F0-9]{6}$/}).textContent();
  const code=room!.slice(-6);
  await away.goto('/?room='+code);
  await away.getByRole('button',{name:'Join room'}).click();
  await expect(away.getByRole('heading',{name:'Room '+code})).toBeVisible();
  await host.getByRole('button',{name:'Ready up'}).click();await away.getByRole('button',{name:'Ready up'}).click();
  await expect(host.locator('.field-canvas')).toBeVisible();
  await expect(away.locator('.field-canvas')).toBeVisible();
  await watch.goto('/?room='+code);
  await watch.getByRole('button',{name:'Spectate',exact:true}).click();
  await expect(watch.getByText('Spectating',{exact:true})).toBeVisible();
  await expect.poll(async()=>host.locator('.match-score strong').textContent()).not.toEqual('00:00');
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
  for(const page of [a,b])await page.getByRole('button',{name:'Online Play',exact:true}).click();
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
  await page.getByRole('button',{name:'My Squad',exact:true}).click();
  await page.getByRole('button',{name:'Play for Club'}).click();
  await page.getByLabel('Match length').selectOption('30');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect(page.locator('.field-canvas')).toBeVisible();
  await expect.poll(()=>page.locator('.match-score strong').textContent()).not.toEqual('00:00');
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
  const portrait=page.locator('.spotlight-player img').first();
  await portrait.scrollIntoViewIfNeeded();
  await expect.poll(()=>portrait.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBe(64);
  await page.getByRole('button',{name:'Play Kickoff',exact:true}).click();
  await expect(page.getByLabel('Home kit')).toBeVisible();
  await page.getByLabel('Away kit').selectOption('alternate');
  await page.getByRole('button',{name:'Start match'}).click();
  await expect(page.locator('[data-pitch="2D"]')).toBeVisible();
  await expect.poll(()=>page.locator('[data-pitch="2D"]').evaluate((c:HTMLCanvasElement)=>c.width)).toBeGreaterThan(360);
  expect(unsupported).toEqual([]);
});

test('a season fixture updates standings and persists its result and facilities',async({page,browserName})=>{
  test.skip(browserName!=='chromium','Season save is covered once');
  test.setTimeout(75000);
  await page.goto('/');
  await page.getByRole('navigation',{name:'Main menu'}).getByRole('button',{name:'Front office'}).click();
  await page.getByRole('heading',{name:'Medical centre',exact:true}).locator('..').getByRole('button',{name:/Upgrade/}).click();
  await expect(page.getByRole('meter',{name:'Medical centre level'})).toHaveAttribute('aria-valuenow','1');
  await page.getByRole('navigation',{name:'Main menu'}).getByRole('button',{name:'Season',exact:true}).click();
  await expect(page.getByLabel('Fixture schedule').locator('.current')).toContainText('MD 1');
  await page.getByRole('button',{name:'Match preview',exact:true}).click();
  await page.getByLabel('Match length').selectOption('30');
  await page.getByRole('button',{name:'Start match',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Full-time'})).toBeVisible({timeout:62000});
  await expect(page.locator('[data-reward]')).toContainText('Fixture saved');
  await page.getByRole('button',{name:'Return to season',exact:true}).click();
  await expect(page.getByLabel('Fixture schedule').locator('.current')).toContainText('MD 2');
  await page.reload();
  await page.getByRole('navigation',{name:'Main menu'}).getByRole('button',{name:'Standings',exact:true}).click();
  await expect(page.locator('.career-home td').nth(1)).toHaveText('1');
});
