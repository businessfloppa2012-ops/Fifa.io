import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {Store} from '../src/server/store.ts';
import {draw,packs} from '../src/shared/economy.ts';
import {byId,formations} from '../src/shared/roster.ts';
import {Match} from '../src/shared/match.ts';
import {draftBucket,draftOdds,draftPools,drawBands,drawDraft,earnings,kickoffCards,kickoffLineup} from '../src/shared/kickoff.ts';

test('pack ratings and position pools agree with their disclosed odds',()=>{
  let seed=12477;
  const random=(n:number)=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  for(const pack of packs){
    const counts=drawBands.map(()=>0),n=25000;
    for(let i=0;i<n;i++)for(const id of draw(pack,random)){
      const card=byId.get(id)!;
      if(pack.position)assert.equal(card.position,pack.position);
      counts[drawBands.findIndex(band=>card.overall>=band.min&&card.overall<=band.max)]++;
    }
    assert.equal(pack.odds.reduce<number>((sum,c)=>sum+c,0),100);
    for(let i=0;i<counts.length;i++)assert.ok(Math.abs(counts[i]/(n*pack.count)*100-pack.odds[i])<.65);
  }
});
test('starter cards span every position and draft counters trigger the advertised guaranteed bands',()=>{
  assert.equal(new Set(kickoffCards.map(id=>byId.get(id)!.playerId)).size,14);
  assert.deepEqual(kickoffLineup.map(id=>byId.get(id)!.position),formations['4-3-3']);
  assert.ok(kickoffCards.every(id=>byId.get(id)!.overall<=64));
  assert.deepEqual(draftOdds({withoutEpic:4,withoutLegendary:19}),[0,0,100]);
  for(const pool of draftPools){
    for(let i=2;i<=4;i++)assert.ok(draftBucket(pool.id,i).length>0);
    assert.deepEqual(drawDraft(pool.id,{withoutEpic:4,withoutLegendary:19},()=>0).counters,{withoutEpic:0,withoutLegendary:0});
    const epic=drawDraft(pool.id,{withoutEpic:4,withoutLegendary:16},()=>0);
    assert.equal(epic.tier,1);
    assert.deepEqual(epic.counters,{withoutEpic:0,withoutLegendary:17});
  }
});
test('match rewards follow the posted examples',()=>{
  const state=new Match().snapshot();
  state.score=[3,1];
  state.events=['Passer 1','Passer 2'].map(assist=>({type:'Goal',tick:1,score:[3,1],assist,team:0}));
  assert.equal(earnings(state,0).total,560);
  state.score=[0,0];state.events=[];
  assert.equal(earnings(state,0).total,370);
});
test('starter, rewards, purchases and draft are idempotent and survive reopening the club',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'football-db-')), url='file:'+join(dir,'club.sqlite').replaceAll('\\','/');
  let store=await Store.open(url);
  try{
    const {id,token}=await store.guest();
    const initial=await store.profile(id);
    assert.equal(initial.coins,0);assert.equal(initial.collected,0);assert.deepEqual(initial.squad.ids,[]);
    const [a,b]=await Promise.all([store.starterPack(id),store.starterPack(id)]);
    assert.deepEqual(a,b);assert.equal(a.cards.length,14);
    assert.equal((await store.profile(id)).coins,500);
    await assert.rejects(store.draft(id,'open',randomUUID()),/Earn a Draft Voucher/);
    await assert.rejects(store.buy(id,'pack','standard',randomUUID()),/more coins/);
    const actor=await store.session(token);
    const password='test account passphrase';
    const secured=await store.register('FixtureClub',password,actor,token);
    assert.equal(secured.id,id);assert.equal(await store.session(token),undefined);
    const match=new Match({seconds:30},[await store.sheet(id),await store.sheet('away')]);
    while(match.phase!=='Full-time')match.step();
    const state=match.snapshot();
    state.score=[2,0];state.events=[];
    const member=await store.session(secured.token);
    await store.results('fixture-match','solo',state,[member,undefined],[900,0]);
    await store.results('fixture-match','solo',state,[member,undefined],[900,0]);
    await Promise.all([store.claimKickoff(id,'kickoff-match'),store.claimKickoff(id,'kickoff-match')]);
    assert.equal((await store.profile(id)).kickoff?.vouchers,1);
    const key=randomUUID(),pack=await store.buy(id,'pack','standard',key);
    assert.deepEqual(await store.buy(id,'pack','standard',key),pack);
    await assert.rejects(store.buy(id,'pack','triple',key),/already used/);
    const draftKey=randomUUID(),pull=await store.draft(id,'defense',draftKey);
    assert.deepEqual(await store.draft(id,'defense',draftKey),pull);
    await assert.rejects(store.draft(id,'open',draftKey),/already used/);
    const keeper=kickoffLineup[0],before=await store.profile(id);
    assert.equal(before.coins,500+540+250-1000);
    assert.equal(before.played,1);assert.equal(before.kickoff?.vouchers,0);
    assert.equal(before.kickoff?.drafts,1);assert.equal(before.kickoff?.packs,1);
    assert.equal(before.development[keeper].xp,120);
    const other=await store.guest();
    await assert.rejects(store.upgrade(other.id,keeper,'DEF',0),/unavailable/);
    await store.upgrade(id,keeper,'DEF',0);
    await assert.rejects(store.upgrade(id,keeper,'DEF',0),/has changed/);
    let trained=await store.profile(id);
    const upgraded=new Match({practice:true},[await store.sheet(id),await store.sheet(other.id)]);
    assert.equal(upgraded.players[0].card.attributes.DEF,byId.get(keeper)!.attributes.DEF+1);

    assert.equal(trained.rankPoints,2);
    await assert.rejects(store.rank(id,keeper,0),/requirements/);
    const db=createClient({url});
    await db.execute({sql:'UPDATE footballer_development SET xp=600 WHERE user_id=? AND card_id=?',args:[id,keeper]});
    await db.execute({sql:'UPDATE club_rank_wallet SET points=3 WHERE user_id=?',args:[id]});
    const upgrades=await Promise.allSettled([store.rank(id,keeper,0),store.rank(id,keeper,0)]);
    assert.equal(upgrades.filter(result=>result.status==='fulfilled').length,1);
    trained=await store.profile(id);
    assert.equal(trained.rankPoints,0);assert.equal(trained.development[keeper].rank,1);
    const ranked=new Match({practice:true},[await store.sheet(id),await store.sheet(other.id)]);
    assert.equal(ranked.players[0].card.attributes.DEF,byId.get(keeper)!.attributes.DEF+2);
    await db.execute({sql:"INSERT INTO users(id,username,coins,created) VALUES('legacy','LegacyClub',4370,1)"});
    await db.execute({sql:"INSERT INTO squads VALUES('legacy','Legacy XI','4-3-3','Balanced',?)",args:[JSON.stringify(kickoffLineup)]});
    for(const id of kickoffLineup)await db.execute({sql:"INSERT INTO inventory VALUES('legacy',?,1)",args:[id]});
    db.close();
    const legacy=await store.profile('legacy');
    store.close();store=await Store.open(url);
    assert.deepEqual(await store.profile('legacy'),legacy);
    await assert.rejects(store.starterPack('legacy'),/already owns/);
    const login=await store.login('fixtureclub',password);
    assert.equal(login.id,id);assert.deepEqual(await store.profile(id),trained);
  }finally{store.close();await rm(dir,{recursive:true,force:true,maxRetries:4}).catch(error=>{
    if(error.code!=='EBUSY'||process.platform!=='win32')throw error;
  });}
});
