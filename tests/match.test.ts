import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,FIELD,emptyInput,buttons,defaultSheet,opponentSheet} from '../src/shared/match.ts';
import {roster,starter,byId} from '../src/shared/roster.ts';
import {featuredCardId,featuredPlayers} from '../src/shared/featured.ts';
import {packState,unpackState} from '../src/shared/wire.ts';
import {skills,skillNames} from '../src/shared/actions.ts';
const blank = () => ({...emptyInput});
test('both default XIs have distinct real footballers and legacy identities are retained', () => {
  const legacy=roster.filter(card=>card.playerId.startsWith('person-'));
  assert.equal(legacy.length,260);
  assert.equal(new Set(legacy.map(c=>c.name)).size,260);
  assert.equal(new Set(starter).size,11);
  assert.equal(byId.get(starter[0])?.position,'GK');
  const players=[...defaultSheet.ids,...opponentSheet.ids].map(id=>byId.get(id));
  assert.equal(new Set(players.map(card=>card?.playerId)).size,22);
  assert.ok(players.every(card=>card?.art));
});
test('kickoff controls a dribbler and sprint consumes stamina', () => {
  const game=new Match({practice:true});
  const p=game.players[game.selected[0]];
  const start=p.x;
  for(let i=0;i<45;i++) game.step([{...blank(),x:1,y:1,bits:buttons.sprint},blank()]);
  assert.ok(p.x-start>20&&p.x-start<35);
  assert.ok(p.stamina<100);
  assert.equal(game.ball.owner,p.id);
});
test('kickoff keeps both teams on their own side before play starts',()=>{
  const game=new Match();
  const check=()=>assert.ok(game.players.every(p=>p.team?p.x>FIELD.w/2:p.x<FIELD.w/2));
  check();
  while(game.phase==='Kickoff')game.step();
  check();
  const carrier=game.players[game.ball.owner];
  assert.equal(carrier.team,0);
  assert.ok(game.players.filter(p=>p.team===1).every(p=>Math.hypot(p.x-carrier.x,p.y-carrier.y)>100));
});
test('off-ball defenders keep their shape when the ball carrier slows at midfield',()=>{
  const game=new Match({seconds:30,difficulty:3});
  while(game.phase==='Kickoff')game.step();
  const carrier=game.players[game.ball.owner];
  for(let i=0;i<150&&game.ball.owner===carrier.id;i++){
    game.step([{...blank(),x:1,bits:buttons.close},blank()]);
    const near=game.players.filter(p=>p.team===1&&Math.hypot(p.x-carrier.x,p.y-carrier.y)<55);
    assert.ok(near.length<=1,`${near.length} defenders in the carrier's lane at tick ${game.tick}`);
  }
  assert.ok(carrier.x>FIELD.w/2+25);
});
test('manual selection persists while a teammate has possession and movement stops after release', () => {
  const game=new Match({practice:true});
  const owner=game.ball.owner;
  game.step([{...blank(),bits:buttons.switch},blank()]);
  const selected=game.selected[0],p=game.players[selected],start={x:p.x,y:p.y};
  assert.notEqual(selected,owner);
  for(let i=0;i<40;i++)game.step([{...blank(),x:1,y:-1},blank()]);
  assert.equal(game.selected[0],selected);
  assert.equal(game.ball.owner,owner);
  assert.ok(p.x>start.x+13&&p.y<start.y-13);
  for(let i=0;i<35;i++)game.step([blank(),blank()]);
  assert.equal(Math.hypot(p.vx,p.vy),0);
});
test('input cancellation discards an unfinished charge',()=>{
  const game=new Match({practice:true});
  const owner=game.ball.owner;
  for(let i=0;i<18;i++)game.step([{...blank(),bits:buttons.shot},blank()]);
  assert.ok(game.power[0]>.5);
  game.step([{...blank(),cancel:true},blank()]);
  assert.equal(game.ball.owner,owner);
  assert.equal(game.power[0],0);
  assert.equal(game.stats[0].shots,0);
});
test('modern skills have individual contact outcomes and are limited by skill stars',()=>{
  for(const skill of skills){
    const game=new Match({practice:true});
    game.preparePractice('rainbow');
    const player=game.players[game.selected[0]];
    player.card={...player.card,stars:5};
    game.step([{...blank(),modern:true,bits:buttons.skill,skill},blank()]);
    for(let i=0;i<16;i++)game.step([blank(),blank()]);
    assert.ok(game.events.some(event=>event.type===skillNames[skill]),skill);
    assert.ok(player.stamina<100,skill);
  }
  const game=new Match({practice:true});
  const player=game.players[game.selected[0]];
  player.card={...player.card,stars:2};
  game.step([{...blank(),modern:true,bits:buttons.skill,skill:'rainbow'},blank()]);
  assert.ok(game.events.some(event=>event.type==='Needs 4 skill stars'));
});
test('modern M1 does not lunge at a carrier, while slide produces its own action',()=>{
  const game=new Match({practice:true,classic:false});
  game.preparePractice('defending');
  const player=game.players[game.selected[0]];
  game.step([{...blank(),modern:true,bits:buttons.shot},blank()]);
  assert.notEqual(player.action,'slide');
  game.step([{...blank(),modern:true,bits:buttons.slide},blank()]);
  assert.equal(player.action,'slide');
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
  assert.equal(game.events.find(e=>e.type==='Goal')?.card,p.card.id);
});
test('classic touchline creates a throw-in and Arcade rebounds', () => {
  for(const classic of [true,false]){
    const game=new Match({practice:true,classic});
    Object.assign(game.ball,{owner:-1,x:500,y:2,vy:-250});
    game.step();
    assert.equal(game.phase,'In play');
    assert.ok(game.ball.y<0,'the ball overlaps the line');
    game.step();
    assert.equal(game.phase,classic?'Throw-in':'In play');
    if(classic){
      const event=game.events.at(-1)!;
      assert.equal(event.decision?.restart?.side,1);
      assert.equal(event.decision?.restart?.spot.y,0);
    }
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
test('throw-in holds the ball over the line until release and uses an overhead throw',()=>{
  const match=new Match({practice:true,practiceRestart:'Throw-in'});
  while(!match.snapshot().restart?.ready)match.step();
  assert.equal(match.phase,'Throw-in');
  const p=match.players[match.snapshot().restart!.taker];
  assert.ok(p.y<0);
  for(let i=0;i<18;i++)match.step([{...blank(),bits:buttons.pass,x:1,y:1},blank()]);
  assert.equal(match.ball.owner,-1);
  assert.ok(match.power[0]>.4);
  match.step([blank(),blank()]);
  assert.equal(match.phase,'In play');
  assert.ok(match.ball.vy>100&&match.ball.vz>55);
  assert.equal(p.action,'throw');
  assert.equal(unpackState(packState(match.snapshot())).players[p.id].action,'throw');
});
test('defending a penalty holds the keeper on the goal line and responds to a dive',()=>{
  const match=new Match({practice:true,practiceRestart:'Penalty',practiceDefense:true});
  while(!match.snapshot().restart?.ready)match.step();
  const keeper=match.players[0];
  for(let i=0;i<12;i++)match.step([{...blank(),x:1},blank()]);
  assert.equal(keeper.x,0);
  assert.ok(keeper.y>FIELD.h/2);
  assert.equal(match.ball.owner,-1);
  while(match.phase==='Penalty')match.step();
  match.step([{...blank(),bits:buttons.sprint,x:-1,y:-1},blank()]);
  assert.equal(keeper.action,'dive');
  assert.ok(keeper.vy<0);
});
test('an excessive slide from behind produces a direct red and removes the player',()=>{
  const match=new Match({practice:true});
  const tackler=match.players[match.selected[0]],victim=match.players[match.selected[1]];
  Object.assign(tackler,{x:600,y:340,dx:1,dy:0,vx:145});
  Object.assign(victim,{x:617,y:340,dx:1,dy:0,vx:0});
  Object.assign(match.ball,{x:620,y:340,owner:victim.id,last:victim.id});
  match.step([{...blank(),bits:buttons.slide,modern:true,x:1},blank()]);
  assert.equal(tackler.out,true);
  assert.equal(tackler.yellow,0);
  assert.match(match.events.find(event=>event.type==='Red card')!.decision!.reason,/Excessive force/);
});
test('tied knockout matches reach extra time and then a shootout',()=>{
  const match=new Match({knockout:true,local:true,seconds:30});
  for(let i=0;i<5000&&!match.snapshot().shootout;i++)match.step([blank(),blank()]);
  assert.equal(match.half,4);
  assert.ok(match.events.some(event=>event.type==='Extra time'));
  assert.ok(match.events.some(event=>event.type==='Extra-time interval'));
  assert.ok(match.snapshot().shootout);
});
test('a whole shootout runs to a winner without changing the regulation score',()=>{
  const match=new Match({shootout:true});
  for(let i=0;i<13000&&match.phase!=='Full-time';i++)match.step();
  const state=unpackState(packState(match.snapshot()));
  assert.equal(state.phase,'Full-time');
  assert.ok(state.shootout?.winner===0||state.shootout?.winner===1);
  assert.deepEqual(state.score,[0,0]);
  assert.equal(state.events.at(-1)?.type,'Shootout victory');
  assert.ok(Math.abs(state.shootout.results[0].length-state.shootout.results[1].length)<=1);
});
test('a sprint reversal keeps momentum and the ball follows with a separate velocity',()=>{
  const game=new Match({practice:true});
  const p=game.players[game.selected[0]];
  for(let i=0;i<20;i++)game.step([{...blank(),x:1,bits:buttons.sprint},blank()]);
  const previous=p.vx;
  assert.ok(previous>30&&previous<55);
  game.step([{...blank(),x:-1,bits:buttons.sprint},blank()]);
  assert.ok(p.vx>0&&p.vx<previous);
  assert.ok(Math.hypot(game.ball.x-p.x,game.ball.y-p.y)>6);
  assert.notEqual(game.ball.vx,p.vx);
});
test('a charged through ball follows raw aim and does not snap toward a wide receiver',()=>{
  const game=new Match({practice:true,passing:'Assisted'});
  const actor=game.players[game.selected[0]],wide=game.players[10];
  Object.assign(actor,{x:320,y:340,dx:1,dy:0});
  Object.assign(game.ball,{x:330,y:340});
  for(const p of game.players)if(p!==actor&&p!==wide)p.out=true;
  for(let tick=0;tick<20;tick++){
    Object.assign(wide,{x:465,y:480,vx:0,vy:0});
    game.step([{...blank(),x:1,bits:buttons.through},blank()]);
  }
  assert.ok(game.power[0]>.45);
  Object.assign(wide,{x:465,y:480,vx:0,vy:0});
  game.step([blank(),blank()]);
  assert.equal(game.ball.owner,-1);assert.ok(game.ball.vx>255);
  assert.ok(Math.abs(game.ball.vy)<game.ball.vx*.22);
});
test('a side impact can unbalance a dribbler while leaving directional control active',()=>{
  const game=new Match({practice:true});
  const carrier=game.players[game.selected[0]],rival=game.players[game.selected[1]];
  Object.assign(carrier,{x:400,y:340,dx:1,dy:0});
  Object.assign(rival,{x:400,y:352,vx:0,vy:-80,dx:0,dy:-1});
  Object.assign(game.ball,{x:410,y:340});
  for(const p of game.players)if(p!==carrier&&p!==rival)p.out=true;
  game.step([blank(),{...blank(),y:-1}]);
  assert.match(carrier.action,/^balance/);assert.equal(game.ball.owner,carrier.id);
  const x=carrier.x;
  for(let i=0;i<25;i++)game.step([{...blank(),x:1},blank()]);
  assert.ok(carrier.x>x+7);
  const packet=packState(game.snapshot());
  assert.equal(unpackState(packet).players[carrier.id].action,carrier.action);
});
test('a manual pass can still put a receiver offside',()=>{
  const game=new Match({practice:true,classic:true,passing:'Manual'});
  const passer=game.players[game.selected[0]],receiver=game.players[10];
  const defenders=[game.players[12],game.players[13]];
  for(const p of game.players)if(p!==passer&&p!==receiver&&!defenders.includes(p))p.out=true;
  Object.assign(passer,{x:645,y:340,dx:1,dy:0});
  Object.assign(game.ball,{x:655,y:340,owner:passer.id,last:passer.id});
  const setup=()=>{
    Object.assign(receiver,{x:796,y:340,vx:0,vy:0});
    for(let i=0;i<2;i++)Object.assign(defenders[i],{x:708+12*i,y:80+i*24,vx:0,vy:0});
  };
  for(let tick=0;tick<15;tick++){setup();game.step([{...blank(),bits:buttons.pass},blank()]);}
  setup();game.step([blank(),blank()]);
  for(let tick=0;tick<100&&game.phase==='In play';tick++){setup();game.step([blank(),blank()]);}
  assert.equal(game.phase,'Offside');
  assert.equal(game.stats[0].complete,0);
  const call=unpackState(packState(game.snapshot())).events.at(-1)!;
  assert.equal(call.decision?.review?.attacker.x,796);
  assert.equal(call.decision?.review?.line,708);
  assert.equal(call.decision?.restart?.side,1);
  assert.ok(Number(call.decision?.review?.tick)<call.tick);
});
test('assisted passing selects the onside option ahead of an offside runner',()=>{
  const game=new Match({practice:true,classic:true,passing:'Assisted'});
  const passer=game.players[game.selected[0]],offside=game.players[10],onside=game.players[8];
  const defenders=[game.players[12],game.players[13]];
  for(const p of game.players)if(![passer,offside,onside,...defenders].includes(p))p.out=true;
  Object.assign(passer,{x:640,y:340,dx:1,dy:0});
  Object.assign(game.ball,{x:650,y:340,owner:passer.id,last:passer.id});
  const resetPositions=()=>{
    Object.assign(offside,{x:799,y:340,vx:0,vy:0});
    Object.assign(onside,{x:750,y:362,vx:0,vy:0});
    for(let i=0;i<2;i++)Object.assign(defenders[i],{x:768+12*i,y:80+i*24,vx:0,vy:0});
  };
  for(let i=0;i<15;i++){resetPositions();game.step([{...blank(),bits:buttons.pass},blank()]);}
  resetPositions();game.step([blank(),blank()]);
  assert.equal(game.selected[0],onside.id);
  assert.equal(game.stats[0].passes,1);
});
test('faster footballers cover more ground under the same sprint input',()=>{
  const run=(rating:number)=>{
    const match=new Match({practice:true}),p=match.players[match.selected[0]];
    p.card={...p.card,attributes:{...p.card.attributes,PAC:rating}};
    for(const mate of match.players)if(mate!==p)mate.out=true;
    const x=p.x;
    for(let i=0;i<90;i++)match.step([{...blank(),x:1,bits:buttons.sprint},blank()]);
    return p.x-x;
  };
  assert.ok(run(90)>run(60)+8);
});

test('Authentic defaults to six minutes and sprint pace stays independent of AI difficulty',()=>{
  assert.equal(new Match().config.seconds,360);
  const pace=(gameplay:Match['config']['gameplay'],difficulty=0)=>{
    const match=new Match({practice:true,gameplay,difficulty}),p=match.players[match.selected[0]];
    for(const other of match.players)if(other!==p)other.out=true;
    for(let i=0;i<75;i++)match.step([{...blank(),x:1,bits:buttons.sprint},blank()]);
    return p.vx/10;
  };
  const authentic=pace('Authentic');
  assert.ok(authentic>7.5&&authentic<9);
  assert.equal(pace('Authentic',5),authentic);
  assert.ok(pace('Arcade')>pace('Competitive')&&pace('Competitive')>authentic);
});

test('charged finesse and power modes survive wire compression',()=>{
  const game=new Match({practice:true});
  for(let i=0;i<28;i++)game.step([{...blank(),bits:buttons.shot|buttons.close},blank()]);
  assert.equal(unpackState(packState(game.snapshot())).charge?.[0],'finesse');
  game.step([{...blank(),bits:buttons.shot},blank()]);
  const state=unpackState(packState(game.snapshot()));
  assert.equal(state.charge?.[0],'power');
  assert.ok(state.power[0]>.78);
});

test('practice rainbow requires contact and the bicycle drill creates an aerial strike',()=>{
  const rainbow=new Match({practice:true});rainbow.preparePractice('rainbow');
  const flick=rainbow.players[rainbow.selected[0]];
  rainbow.step([{...blank(),bits:buttons.sprint|buttons.skill},blank()]);
  assert.equal(rainbow.ball.owner,flick.id);
  for(let i=0;i<16;i++)rainbow.step();
  assert.ok(rainbow.ball.owner===-1&&rainbow.ball.z>8);
  assert.ok(rainbow.events.some(e=>e.type==='Rainbow flick'));
  const bicycle=new Match({practice:true});bicycle.preparePractice('bicycle');
  for(let i=0;i<59;i++)bicycle.step();
  assert.ok(bicycle.ball.z>12);
  bicycle.step([{...blank(),bits:buttons.shield|buttons.shot},blank()]);
  assert.equal(bicycle.events.at(-1)?.type,'Bicycle kick');
  assert.ok(bicycle.ball.vx>200);
});

test('featured players can train locally without entering the club pool or standard matches',()=>{
  for(const player of featuredPlayers){
    const id=featuredCardId(player.id),slot={CM:6,ST:9,WG:10}[player.position];
    const sheets:[typeof defaultSheet,typeof defaultSheet]=[{...defaultSheet,ids:starter.map((card,i)=>i===slot?id:card)},defaultSheet];
    const practice=new Match({practice:true},sheets);
    assert.equal(practice.players[practice.ball.owner].card.name,player.name);
    assert.equal(practice.players[practice.selected[0]].card.ability,player.ability);
    assert.equal(byId.has(id),false);
    assert.notEqual(new Match({},sheets).players[slot].card.id,id);
  }
});
