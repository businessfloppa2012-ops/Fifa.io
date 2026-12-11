import {chromium,webkit} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const origin=process.env.FOOTBALL_PROFILE_ORIGIN??'http://127.0.0.1:4173';
const directory=resolve(process.argv[2]??'test-results/profile');
await mkdir(directory,{recursive:true});
const cases=[
  {name:'desktop',viewport:{width:1920,height:1080}},
  {name:'phone',viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2},
  {name:'tablet',viewport:{width:1024,height:768},hasTouch:true,isMobile:true,deviceScaleFactor:2},
];
for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
    for(const {name,...options} of cases){
      const page=await browser.newPage(options), errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.addInitScript(()=>{
        const frames=[];
        const fill=CanvasRenderingContext2D.prototype.fillRect;
        CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){
          if(x===0&&y===0&&w===this.canvas.width&&h===this.canvas.height&&this.canvas.dataset.pitch==='2D'&&frames.length<1800)frames.push(performance.now());
          return fill.call(this,x,y,w,h);
        };
        window.retroFrames=frames;
      });
      await page.goto(origin);
      await page.getByRole('navigation',{name:'Clubhouse tabs'}).getByRole('button',{name:'Play',exact:true}).click();
      await page.getByRole('button',{name:/Practice Arena/}).click();
      await page.locator('[data-pitch="2D"]').waitFor();
      await page.waitForTimeout(1200);
      const summary=await page.evaluate(async()=>{
        const start=performance.now(),stamps=window.retroFrames;stamps.length=0;
        for(const code of ['KeyD','KeyS','KeyA']){
          dispatchEvent(new KeyboardEvent('keydown',{code}));
          await new Promise(done=>setTimeout(done,1400));
          dispatchEvent(new KeyboardEvent('keyup',{code}));
        }
        const end=performance.now(),canvas=document.querySelector('[data-pitch="2D"]');
        const intervals=stamps.slice(1).map((time,i)=>time-stamps[i]).sort((a,b)=>a-b);
        const p95=intervals[Math.floor(intervals.length*.95)];
        return {fps:+(stamps.length*1000/(end-start)).toFixed(1),p95Ms:p95===undefined?null:+p95.toFixed(1),
          quality:document.querySelector('.match-screen').dataset.quality,pixels:canvas.width+'×'+canvas.height};
      });
      await page.screenshot({path:resolve(directory,`${engine.name()}-${name}.png`)});
      console.log(JSON.stringify({engine:engine.name(),name,...summary,errors}));
      await page.close();
    }
  }finally{await browser.close();}
}
