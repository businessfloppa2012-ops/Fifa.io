import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,FIELD,emptyInput,buttons} from '../src/shared/match.ts';
import {roster,starter,byId} from '../src/shared/roster.ts';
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
