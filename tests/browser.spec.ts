import {test,expect} from '@playwright/test';

test('clubhouse starts a live practice pitch, charges a shot, pauses and exits',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'THE PITCH IS YOURS.'})).toBeVisible();
  await page.getByRole('button',{name:/Practice Arena/}).click();
  await expect(page.locator('.field-canvas')).toBeVisible();
  const pitch=page.locator('.field-canvas');
  await expect.poll(()=>pitch.evaluate((c:HTMLCanvasElement)=>c.toDataURL().length)).toBeGreaterThan(10000);
  const before=await pitch.evaluate((c:HTMLCanvasElement)=>c.toDataURL());
  await page.keyboard.down('KeyD');await page.waitForTimeout(480);await page.keyboard.up('KeyD');
  expect(await pitch.evaluate((c:HTMLCanvasElement)=>c.toDataURL())).not.toBe(before);
  await page.keyboard.down('KeyK');
  await expect.poll(async()=>parseFloat((await page.locator('.meter.power span').getAttribute('style'))?.split(':')[1]??'0')).toBeGreaterThan(20);
  await page.keyboard.up('KeyK');
  await page.keyboard.press('Escape');await expect(page.getByRole('heading',{name:'Match paused'})).toBeVisible();
  await page.locator('.match-dialog').getByRole('button',{name:'Leave match'}).click();
  await expect(page.getByRole('heading',{name:'THE PITCH IS YOURS.'})).toBeVisible();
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
  await context.close();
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
  await page.getByRole('button',{name:'Collection',exact:true}).click();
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
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1650);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(2400);
  await page.keyboard.up('KeyA');
  await expect(page.getByRole('heading',{name:'Full-time'})).toBeVisible({timeout:55000});
  await expect(page.locator('[data-reward]')).toContainText('XP');
  await page.getByRole('button',{name:'Return to clubhouse'}).click();
  await page.getByRole('button',{name:/Guest Club Level/}).click();
  await expect(page.getByRole('cell',{name:'Play for Club',exact:true})).toBeVisible();
});
