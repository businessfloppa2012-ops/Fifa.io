import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store} from '../src/server/store.ts';
import {materialPreview,participation,trainingMaterials} from '../src/shared/development.ts';
import {FIELD,Match,defaultSheet,opponentSheet} from '../src/shared/match.ts';
import {kickoffCards,kickoffLineup} from '../src/shared/kickoff.ts';
import {byId} from '../src/shared/roster.ts';
import {blankPlan,editTeamSetup,teamSetup} from '../src/shared/team.ts';
import {packState,unpackState} from '../src/shared/wire.ts';

const inventory=Object.fromEntries(kickoffCards.map(id=>[id,1]));
const reserves=kickoffCards.filter(id=>!kickoffLineup.includes(id));
const keeper=reserves.find(id=>byId.get(id)!.position==='GK')!;
const midfielder=reserves.find(id=>byId.get(id)!.position==='CM')!;
const plan={...blankPlan('4-2-4',0),name:'Late attack',mentality:2,width:1,press:1,tempo:1} as const;

test('a Game Plan changes shape and leaves players at their live positions',()=>{
  const team=editTeamSetup(undefined,kickoffLineup,inventory,{type:'plan',slot:0,plan});
  const game=new Match({seconds:30},[{...defaultSheet,ids:kickoffLineup,team},opponentSheet]);
  while(game.phase!=='In play')game.step();
  const positions=game.players.map(p=>[p.x,p.y]),before=game.players.map(p=>[p.home.x,p.home.y,p.role]);
  game.manageTeam(0,{type:'plan',slot:0});
  assert.deepEqual(game.players.map(p=>[p.x,p.y]),positions);
  assert.notDeepEqual(game.players.slice(0,11).map(p=>[p.home.x,p.home.y,p.role]),before.slice(0,11));
  assert.deepEqual(game.players.slice(11).map(p=>[p.home.x,p.home.y,p.role]),before.slice(11));
  assert.equal(game.teamView(0)?.formation,'4-2-4');
  assert.deepEqual(unpackState(packState(game.snapshot())).management,game.snapshot().management);
  game.manageTeam(0,{type:'plan',slot:-1});
  assert.equal(game.teamView(0)?.formation,'4-3-3');
});

test('substitutions wait for a stoppage and track the actual players who appeared',()=>{
  const team=teamSetup(undefined,kickoffLineup,inventory);
  const game=new Match({seconds:30},[{...defaultSheet,ids:kickoffLineup,team},opponentSheet]);
  while(game.phase!=='In play')game.step();
  for(let i=0;i<100;i++)game.step();
  const replaced=game.players[6].card.id;
  assert.throws(()=>game.manageTeam(0,{type:'sub',out:6,incoming:keeper}),/eligible/);
  assert.throws(()=>game.manageTeam(0,{type:'sub',out:17,incoming:midfielder}),/eligible/);
  game.manageTeam(0,{type:'sub',out:6,incoming:midfielder});
  assert.equal(game.players[6].card.id,replaced);
  assert.equal(game.teamView(0)?.pending.length,1);
  Object.assign(game.ball,{x:FIELD.w*.4,y:-20,owner:-1,vx:0,vy:-240,z:0});
  game.step();
  assert.equal(game.phase,'Throw-in');
  assert.equal(game.players[6].card.id,midfielder);
  assert.equal(game.teamView(0)?.used,1);
  assert.equal(game.teamView(0)?.windows,1);
  assert.ok(game.snapshot().events.some(e=>e.type==='Substitution'&&e.card===midfielder&&e.detail?.includes(byId.get(replaced)!.name)));
  assert.throws(()=>game.manageTeam(0,{type:'sub',out:6,incoming:midfielder}),/eligible/);
  while(game.phase!=='Full-time')game.step();
  const result=game.snapshot();
  const shares=result.appearances!.filter(p=>[replaced,midfielder].includes(p.card));
  assert.equal(shares.length,2);
  assert.ok(shares.every(p=>p.share>0&&p.share<1));
  assert.equal(participation(result,0).filter(p=>[replaced,midfielder].includes(p.id)).length,2);
});

test('configured penalty taker is selected at the actual restart',()=>{
  const penalty=kickoffLineup[6];
  const team=editTeamSetup(undefined,kickoffLineup,inventory,{type:'roles',roles:{penalty,captain:penalty}});
  const game=new Match({},[{...defaultSheet,ids:kickoffLineup,team},opponentSheet]);
  assert.equal(game.teamView(0)?.captain,penalty);
  Reflect.get(game,'award').call(game,'Penalty',0,{x:FIELD.w-FIELD.penalty,y:FIELD.h/2},'Fixture penalty.');
  for(let i=0;i<160&&!game.snapshot().restart?.ready;i++)game.step();
  assert.equal(game.snapshot().restart?.taker,6);
});

test('training protects the lineup, bench, individual cards and existing development',()=>{
  const target=kickoffLineup[0];
  const team=teamSetup(undefined,kickoffLineup,inventory);
  const club={inventory,squad:{ids:kickoffLineup},team,development:{}};
  assert.deepEqual(trainingMaterials(club,target),[]);
  assert.deepEqual(trainingMaterials({...club,team:{...team,bench:[],protected:[keeper]}},target),[]);
  club.team={...team,bench:[]};
  assert.deepEqual(trainingMaterials(club,target).map(x=>x.id),[keeper]);
  assert.deepEqual(trainingMaterials({...club,development:{[keeper]:{xp:1,boosts:{}}}},target),[]);
  assert.throws(()=>materialPreview(club,target,[midfielder]),/eligible/);
  assert.throws(()=>materialPreview(club,target,[keeper,keeper]),/different/);
  assert.throws(()=>materialPreview({...club,development:{[target]:{xp:600,boosts:{}}}},target,[keeper]),/cap/);
});

test('saved plans and the training debit persist and retries cannot consume a second card',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'football-team-'));
  const url='file:'+join(directory,'club.sqlite').replaceAll('\\','/');
  let store=await Store.open(url);
  try{
    const {id}=await store.guest();
    await store.starterPack(id);
    const before=await store.profile(id),target=kickoffLineup[0];
    await store.configureTeam(id,{type:'plan',slot:0,plan});
    await store.configureTeam(id,{type:'bench',ids:[]});
    await store.configureTeam(id,{type:'protect',card:keeper,enabled:true});
    await assert.rejects(store.trainMaterials(id,target,[keeper],randomUUID()),/eligible/);
    assert.equal((await store.profile(id)).coins,before.coins);
    await store.configureTeam(id,{type:'protect',card:keeper,enabled:false});
    const key=randomUUID();
    await Promise.all([store.trainMaterials(id,target,[keeper],key),store.trainMaterials(id,target,[keeper],key)]);
    await assert.rejects(store.trainMaterials(id,target,[midfielder],key),/already in use/);
    const after=await store.profile(id);
    assert.equal(after.coins,before.coins-50);
    assert.equal(after.inventory[keeper],undefined);
    assert.ok(after.development[target].xp>0);
    store.close();store=await Store.open(url);
    assert.deepEqual(await store.profile(id),after);
    assert.deepEqual((await store.sheet(id)).team?.plans[0],plan);
  }finally{
    store.close();await rm(directory,{recursive:true,force:true,maxRetries:4}).catch(error=>{
      if(error.code!=='EBUSY'||process.platform!=='win32')throw error;
    });
  }
});
