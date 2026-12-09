import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store} from '../src/server/store.ts';
import {draw,packs,price} from '../src/shared/economy.ts';
import {byId,rarities,roster} from '../src/shared/roster.ts';
import {Match} from '../src/shared/match.ts';

test('pack odds agree with seeded outcomes for every tier',()=>{
  let seed=12477;
  const random=(n:number)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(const pack of packs){
    const counts=rarities.map(()=>0),n=25000;
    for(let i=0;i<n;i++)for(const id of draw(pack,random))counts[rarities.indexOf(byId.get(id)!.rarity)]++;
    assert.equal(pack.odds.reduce<number>((sum,c)=>sum+c,0),100);
    for(let i=0;i<counts.length;i++){
      if(pack.odds[i]===0)assert.equal(counts[i],0);
      else assert.ok(Math.abs(counts[i]/(n*pack.count)*100-pack.odds[i])<.65);
    }
  }
});
test('concurrent requests debit once, invalid purchases roll back, account survives a reopen',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'football-db-')), url='file:'+join(dir,'club.sqlite').replaceAll('\\','/');
  let store=await Store.open(url);
  try{
    const {id,token}=await store.guest();
    const key=randomUUID(), initial=await store.profile(id);
    assert.equal(initial.coins,5000);assert.equal(initial.collected,11);
    const [a,b]=await Promise.all([store.buy(id,'pack','touchline',key),store.buy(id,'pack','touchline',key)]);
    assert.deepEqual(a,b);
    assert.equal((await store.profile(id)).coins,4250);
    await assert.rejects(store.buy(id,'pack','night',key),/already used/);
    const present=Object.keys(initial.inventory).find(id=>!a.cards.includes(id))!;
    await assert.rejects(store.buy(id,'exchange',present,randomUUID()),/duplicate/);
    assert.equal((await store.profile(id)).coins,4250);
    const rare=roster.find(c=>c.rarity==='Immortal')!;
    await assert.rejects(store.buy(id,'recruit',rare.id,randomUUID()),/more coins/);
    const starters=new Set(initial.squad.ids.map(id=>byId.get(id)!.playerId));
    const candidate=roster.find(c=>c.rarity==='Common'&&!a.cards.includes(c.id)&&!starters.has(c.playerId))!;
    await store.buy(id,'recruit',candidate.id,randomUUID());
    await assert.rejects(store.buy(id,'recruit',candidate.id,randomUUID()),/already in/);
    const saved={...initial.squad,name:'Matchday XI',tactic:'High Press',ids:[...initial.squad.ids.slice(0,10),candidate.id]};
    await store.squad(id,saved);
    assert.deepEqual((await store.profile(id)).squad,saved);
    const actor=await store.session(token);
    const password='test account passphrase';
    const secured=await store.register('FixtureClub',password,actor,token);
    assert.equal(secured.id,id);assert.equal(await store.session(token),undefined);
    const match=new Match({seconds:30});
    while(match.phase!=='Full-time')match.step();
    const state=match.snapshot();
    state.score=[2,0];
    state.events=[];
    await store.results('fixture-match','solo',state,[await store.session(secured.token),undefined],[900,0]);
    await store.results('fixture-match','solo',state,[await store.session(secured.token),undefined],[900,0]);
    await Promise.all([store.claim(id,'first'),store.claim(id,'first')]);
    const before=await store.profile(id);
    assert.equal(before.played,1);assert.equal(before.wins,1);assert.equal(before.coins,4250-price(candidate.rarity)+430+500);
    const keeper=initial.squad.ids[0];
    assert.equal(before.development[keeper].xp,120);
    const other=await store.guest();
    await assert.rejects(store.upgrade(other.id,keeper,'DEF',0),/unavailable/);
    await store.upgrade(id,keeper,'DEF',0);
    await assert.rejects(store.upgrade(id,keeper,'DEF',0),/has changed/);
    const trained=await store.profile(id);
    assert.equal(trained.development[keeper].boosts.DEF,1);
    const upgraded=new Match({practice:true},[await store.sheet(id),await store.sheet(other.id)]);
    assert.equal(upgraded.players[0].card.attributes.DEF,byId.get(keeper)!.attributes.DEF+1);
    assert.equal(upgraded.players[11].card.attributes.DEF,byId.get(keeper)!.attributes.DEF);
    store.close();store=await Store.open(url);
    const login=await store.login('fixtureclub',password);
    assert.equal(login.id,id);assert.deepEqual(await store.profile(id),trained);
  }finally{store.close();await rm(dir,{recursive:true,force:true,maxRetries:4}).catch(error=>{
    if(error.code!=='EBUSY' || process.platform!=='win32')throw error;
  });}
});
