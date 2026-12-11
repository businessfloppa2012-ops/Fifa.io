import test from 'node:test';
import assert from 'node:assert/strict';
import {FIELD,Match} from '../src/shared/match.ts';
import type {Side} from '../src/shared/match.ts';
import {keeperVolumes,sweptContact} from '../src/shared/keeper.ts';
import {packState,unpackState} from '../src/shared/wire.ts';

function shot(side:Side,diveDirection:-1|0|1,height:number,lateral:number,z:number,options:{goalLine?:boolean;pastLine?:boolean;speed?:number}={}){
  const game=new Match({practice:true});
  game.human=[false,false];
  game.tick=200;
  for(const player of game.players)player.out=player.id!==side*11;
  const keeper=game.players[side*11],forward=side?-1:1,goal=side?FIELD.w:0;
  Object.assign(keeper,{x:goal+forward*(options.goalLine?0:30),y:FIELD.h/2,vx:0,vy:0,action:'dive',anim:.3,
    dive:{at:game.tick-10,direction:diveDirection,height}});
  const x=options.pastLine?goal-forward*5:keeper.x+forward*32;
  Object.assign(game.ball,{x,y:keeper.y+lateral,z,vx:-forward*(options.speed??3200),vy:0,vz:0,owner:-1,last:side?9:20,lock:0});
  Reflect.set(game,'shot',{team:side?0:1,on:true,at:185});
  game.step();
  return {game,keeper,forward};
}

test('a fast ball hits only a moving active glove at the right height and direction',()=>{
  for(const side of [0,1] as const)for(const direction of [-1,1] as const){
    const right=shot(side,direction,1,direction*22,27);
    assert.equal(right.keeper.action,'parry');
    assert.equal(right.game.stats[side].saves,1);
    assert.ok(right.game.ball.vx*right.forward>0);
    assert.deepEqual(unpackState(packState(right.game.snapshot())).players[side*11].dive,right.keeper.dive);
    const low=shot(side,direction,-1,direction*22,4);
    assert.equal(low.keeper.action,'parry');
    assert.equal(low.game.stats[side].saves,1);
    for(const wrong of [shot(side,direction,-1,direction*22,27),shot(side,direction,1,-direction*22,27),shot(side,direction,1,direction*42,27)]){
      assert.equal(wrong.game.stats[side].saves,0);
      assert.ok(wrong.game.ball.vx*wrong.forward<0);
    }
  }
});

test('keeper contact on the same tick precedes a goal only while part of the ball is in play',()=>{
  for(const side of [0,1] as const){
    const before=shot(side,1,1,22,27,{goalLine:true});
    assert.deepEqual(before.game.score,[0,0]);assert.equal(before.game.stats[side].saves,1);
    const after=shot(side,1,1,22,27,{goalLine:true,pastLine:true});
    assert.equal(after.game.score[side?0:1],1);assert.equal(after.game.stats[side].saves,0);
  }
});

test('body contact deflects a shot without making a catch',()=>{
  const {game,keeper,forward}=shot(0,1,1,1,3);
  assert.equal(game.ball.owner,-1);
  assert.equal(game.ball.last,keeper.id);
  assert.ok(game.ball.vx*forward>0);
});

test('gloves are inactive during push-off and after extension',()=>{
  const keeper={team:0 as const,x:12,y:20,dive:{at:100,direction:1 as const,height:1}};
  for(const tick of [100,103,125])assert.equal(keeperVolumes(keeper,tick).length,1);
  const glove=keeperVolumes(keeper,111)[1];
  assert.ok(sweptContact({x:26,y:glove.center.y,z:glove.center.z},{x:6,y:glove.center.y,z:glove.center.z},
    {...glove.center,x:27},glove,4)!>=0);
});
