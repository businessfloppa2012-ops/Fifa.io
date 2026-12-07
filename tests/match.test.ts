import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,FIELD,emptyInput,buttons} from '../src/shared/match.ts';
import {roster,starter,byId} from '../src/shared/roster.ts';
import {packState,unpackState} from '../src/shared/wire.ts';
const blank = () => ({...emptyInput});
test('fictional club pool has 260 distinct and valid cards with a usable XI', () => {
  assert.equal(roster.length,260);
  assert.equal(new Set(roster.map(c=>c.name)).size,260);
  assert.equal(new Set(starter).size,11);
  assert.equal(byId.get(starter[0])?.position,'GK');
});
test('kickoff controls a dribbler and sprint consumes stamina', () => {
  const game=new Match({practice:true});
  const p=game.players[game.selected[0]];
  const start=p.x;
  for(let i=0;i<45;i++) game.step([{...blank(),x:1,y:1,bits:buttons.sprint},blank()]);
  assert.ok(p.x-start>75);
  assert.ok(p.stamina<100);
  assert.equal(game.ball.owner,p.id);
});
test('shot charges, leaves the foot and scores by crossing the goal line', () => {
  const game=new Match({practice:true});
  const p=game.players[game.selected[0]];
  p.x=FIELD.w-95;p.y=FIELD.h/2;
  game.players[11].y=60;
  for(let i=0;i<20;i++) game.step([{...blank(),bits:buttons.shot,x:1},blank()]);
  assert.ok(game.power[0]>.5);
  game.step([blank(),blank()]);
  assert.equal(game.ball.owner,-1);
  assert.ok(game.ball.vx>300);
  for(let i=0;i<30;i++) game.step();
  assert.deepEqual(game.score,[1,0]);
  assert.equal(game.events.find(e=>e.type==='Goal')?.player,p.card.name);
});
test('classic touchline creates a throw-in and Arcade rebounds', () => {
  for(const classic of [true,false]){
    const game=new Match({practice:true,classic});
    Object.assign(game.ball,{owner:-1,x:500,y:2,vy:-250});
    game.step();
    assert.equal(game.phase,classic?'Throw-in':'In play');
    if(!classic) assert.ok(game.ball.vy>0);
  }
});
test('complete deterministic match reaches half-time and full-time', () => {
  const a=new Match({seconds:30},undefined,[false,false],123);
  const b=new Match({seconds:30},undefined,[false,false],123);
  for(let i=0;i<3600;i++){a.step();b.step();}
  assert.equal(a.phase,'Full-time');
  assert.equal(a.snapshot().clock,5400);
  assert.ok(a.events.some(e=>e.type==='Half-time'));
  assert.deepEqual(a.snapshot(),b.snapshot());
});
test('an aimed pass detaches the ball and records a completion on reception',()=>{
  const game=new Match({practice:true});
  const passer=game.players[game.selected[0]], receiver=game.players[10];
  Object.assign(passer,{x:310,y:320,dx:1,dy:0});
  Object.assign(receiver,{x:455,y:320,vx:0,vy:0});
  for(const p of game.players)if(p!==passer&&p!==receiver)p.out=true;
  for(let i=0;i<22;i++){
    Object.assign(receiver,{x:455,y:320,vx:0,vy:0});
    game.step([{...blank(),bits:buttons.pass,x:1},blank()]);
  }
  Object.assign(receiver,{x:455,y:320,vx:0,vy:0});
  game.step([blank(),blank()]);
  assert.equal(game.stats[0].passes,1);
  assert.equal(game.ball.owner,-1);
  for(let i=0;i<110&&game.ball.owner===-1;i++){
    Object.assign(receiver,{x:455,y:320,vx:0,vy:0});
    game.step();
  }
  assert.equal(game.stats[0].complete,1);
  assert.equal(game.ball.owner,receiver.id);
});
test('a slide from behind creates a classic foul and card',()=>{
  const game=new Match({practice:true,classic:true});
  const owner=game.players[game.selected[0]],tackler=game.players[game.selected[1]];
  Object.assign(tackler,{x:owner.x-10,y:owner.y});
  game.step([blank(),{...blank(),bits:buttons.shot}]);
  assert.equal(game.phase,'Free kick');
  assert.equal(tackler.yellow,1);
  assert.equal(game.stats[1].fouls,1);
});
test('a goalkeeper collects a reachable shot and the wire format preserves match stats',()=>{
  const game=new Match({practice:true});
  const shot=game.players[game.selected[0]];
  const keeper=game.players[11];
  Object.assign(shot,{x:FIELD.w-160,y:FIELD.h/2});
  Object.assign(keeper,{x:FIELD.w-24,y:FIELD.h/2});
  game.step([{...blank(),bits:buttons.shot,x:1},blank()]);
  game.step([blank(),blank()]);
  for(let i=0;i<50&&game.stats[1].saves===0;i++)game.step();
  const state=game.snapshot(),packet=packState(state),roundTrip=unpackState(packet);
  assert.equal(state.stats[1].saves,1);
  assert.equal(roundTrip.stats[1].saves,1);
  assert.deepEqual(roundTrip.score,state.score);
  assert.equal(roundTrip.ball.owner,state.ball.owner);
  assert.ok(Math.abs(roundTrip.players[0].x-state.players[0].x)<=.5);
  assert.ok(JSON.stringify(packet).length<JSON.stringify(state).length*.5);
});
