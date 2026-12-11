import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCareer,careerForm,initialCareer,leagueTable,nextCampaign,schedule,upgradeFacility} from '../src/shared/season.ts';
import {clips,SPRITE} from '../src/client/sprites.ts';

test('season records the player score correctly at home and away and prevents duplicate points',()=>{
  let c=initialCareer();
  c=advanceCareer(c,1,0,[2,1]);
  assert.deepEqual(c.rounds[0][0].score,[2,1]);
  assert.equal(advanceCareer(c,1,0,[9,0]),c);
  c=advanceCareer(c,1,1,[3,0]);
  assert.deepEqual(c.rounds[1][0].score,[0,3]);
  assert.deepEqual(careerForm(c),['W','W']);
  assert.equal(leagueTable(c).find(row=>row.id===0)?.points,6);
  assert.equal(leagueTable(c).reduce((sum,row)=>sum+row.played,0),8);
});

test('facility spending and season rollover are bounded and carry over improvements',()=>{
  let c=upgradeFacility(initialCareer(),'medical');
  assert.equal(c.funds,150);
  assert.equal(upgradeFacility(c,'training'),c);
  for(let i=0;i<schedule.length;i++)c=advanceCareer(c,1,i,[4,0]);
  assert.equal(c.titles,1);
  assert.equal(c.fitness,76);
  const next=nextCampaign(c);
  assert.equal(next.number,2);
  assert.equal(next.facilities.medical,1);
  assert.equal(next.rounds.length,0);
  assert.equal(next.titles,1);
});

test('pixel clip metadata has one stable frame size and valid contact frames',()=>{
  assert.deepEqual(SPRITE,{width:32,height:32,footX:16,footY:26});
  for(const clip of Object.values(clips)){
    assert.ok(clip.fps>0&&clip.frames.length>=2);
    if(clip.contact!==undefined)assert.ok(clip.contact>=0&&clip.contact<clip.frames.length);
  }
  assert.equal(clips.rainbow.contact!/clips.rainbow.fps,12/60);
  assert.equal(clips.heel.contact!/clips.heel.fps,8/60);
});
test('seeded fixture difficulty is repeatable and trends up without a scripted ladder',async()=>{
  const {fixtureDifficulty,initialCareer,schedule}=await import('../src/shared/season.ts');
  let first=0,last=0,lateEasy=0;
  const schedules=new Set<string>();
  for(let seed=0;seed<1000;seed++){
    const career=initialCareer(seed);
    const tiers=schedule.map((_,round)=>fixtureDifficulty(career,round));
    assert.deepEqual(tiers,schedule.map((_,round)=>fixtureDifficulty(JSON.parse(JSON.stringify(career)),round)));
    assert.ok(Math.max(...tiers.slice(0,2))<=3);
    first+=tiers[0]+tiers[1];last+=tiers[4]+tiers[5];
    lateEasy+=tiers.slice(4).filter(tier=>tier===1).length;
    schedules.add(tiers.join(','));
  }
  assert.ok(last>first+1400);
  assert.ok(lateEasy>40);
  assert.ok(schedules.size>100);
});
