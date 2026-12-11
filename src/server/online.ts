import {randomBytes,randomInt,randomUUID} from 'node:crypto';
import type {Server,Socket} from 'socket.io';
import {Match,STEP,clamp,defaultConfig,defaultSheet,emptyInput,inputMask,opponentSheet} from '../shared/match.ts';
import {skills,shotModes,touchKicks} from '../shared/actions.ts';
import type {Skill,ShotMode,TouchKick} from '../shared/actions.ts';
import {packState} from '../shared/wire.ts';
import type {Config,Input,Sheet,Side} from '../shared/match.ts';
import {matchDurations} from '../shared/tempo.ts';
import type {Actor,Store} from './store.ts';
import type {TeamCommand} from '../shared/team.ts';

type Mode='private'|'casual'|'ranked'|'solo';
type Seat={name:string;actor?:Actor;token:string;socket?:Socket;last:number;input:Input;edges:Input[];ready:boolean;sheet:Sheet;limited:{start:number;count:number};joined:number;queueAt:number};
type Room={code:string;id:string;mode:Mode;seats:[Seat,Seat?];config:Config;game?:Match;finished?:number;made:number;watchers:Set<string>};
const textCode=/^[A-F0-9]{6}$/;
const MAX=35;
const record=(data:unknown): Record<string,unknown> => data && typeof data==='object' ? data as Record<string,unknown> : {};
type Response = (data:Record<string,unknown>)=>void;

function config(raw:unknown,mode:Mode):Config {
  const p=record(raw);
  const good=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v);
  const teams=Array.isArray(p.teams)&&p.teams.length===2&&p.teams.every(n=>good(n)&&n>=0&&n<=3)&&p.teams[0]!==p.teams[1] ? p.teams as [number,number] : defaultConfig.teams;
  if(mode==='ranked'||mode==='casual')return {...defaultConfig,classic:true,gameplay:mode==='ranked'?'Competitive':'Authentic',
    passing:mode==='ranked'?'Semi':'Assisted',shooting:mode==='ranked'?'Semi':'Assisted'};
  const durationOK=mode==='private'?good(p.seconds)&&p.seconds>=30&&p.seconds<=1200&&p.seconds%30===0:
    good(p.seconds)&&[...matchDurations,180,300].includes(p.seconds);
  return {...defaultConfig, seconds:durationOK?p.seconds as number:defaultConfig.seconds,
    difficulty:good(p.difficulty)?clamp(p.difficulty,0,5):defaultConfig.difficulty, classic:typeof p.classic==='boolean'?p.classic:defaultConfig.classic,teams,
    weather:p.weather==='Rain'||p.weather==='Snow'?p.weather:'Clear',stadium:p.stadium==='Sunset Bowl'?'Sunset Bowl':'Night Park',
    offside:p.offside!==false,fouls:p.fouls!==false,assist:p.assist!==false,shootout:mode==='private'&&p.shootout===true,knockout:mode==='private'&&p.knockout===true,
    gameplay:p.gameplay==='Arcade'||p.gameplay==='Competitive'?p.gameplay:'Authentic',
    passing:p.passing==='Assisted'||p.passing==='Semi'||p.passing==='Manual'?p.passing:undefined,
    shooting:p.shooting==='Assisted'||p.shooting==='Semi'||p.shooting==='Manual'?p.shooting:undefined};
}
export function installOnline(io:Server,store:Store|undefined,resolve:(cookie:string|undefined)=>Promise<Actor|undefined>){
  const rooms=new Map<string,Room>();
  const queue=new Map<string,{actor?:Actor;seat:Seat;mode:Mode}>();
  const membership=new Map<string,{room:Room;seat?:Seat;side?:Side}>();
  const writes=new Set<Promise<unknown>>();
  const lobby=(room:Room)=>io.to(room.code).emit('lobby',{code:room.code,mode:room.mode,config:room.config,
    players:room.seats.filter(Boolean).map(s=>({name:s!.name,ready:s!.ready,connected:!!s!.socket,formation:s!.sheet.formation})),
    started:Boolean(room.game&&!room.finished), finished:Boolean(room.finished)});
  function create(mode:Mode,p:Config,a:Seat,b?:Seat){
    let code:string;
    do{code=randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));
    const room:Room={code,id:randomUUID(),mode,seats:[a,b],config:p,made:Date.now(),watchers:new Set()};
    rooms.set(code,room);return room;
  }
  function attach(room:Room,socket:Socket,side?:Side){
    const seat=side===undefined?undefined:room.seats[side];
    if(seat){
      if(side===1&&!seat.actor)seat.sheet=opponentSheet;
      if(seat.socket && seat.socket.id!==socket.id){
        membership.delete(seat.socket.id);void seat.socket.leave(room.code);seat.socket.emit('ended','Seat resumed in another tab.');
      }
      seat.socket=socket;seat.input={...emptyInput,cancel:true};seat.edges=[];seat.last=Date.now();
    }else room.watchers.add(socket.id);
    membership.set(socket.id,{room,seat,side});void socket.join(room.code);
    socket.emit('seat',{code:room.code,side:side??null,token:seat?.token,mode:room.mode});
    lobby(room);
    if(room.game)socket.emit('state',packState(room.game.snapshot()));
  }
  function start(room:Room){
    if(room.game&&!room.finished)return;
    room.id=randomUUID();room.finished=undefined;
    for(const seat of room.seats)if(seat){seat.input={...emptyInput};seat.edges=[];seat.last=Date.now();}
    room.game=new Match(room.config,[room.seats[0].sheet,room.seats[1]?.sheet??opponentSheet],[true,room.mode!=='solo'],randomInt(1,0x7fffffff));
    lobby(room);io.to(room.code).emit('state',packState(room.game.snapshot()));
  }
  function erase(room:Room,reason?:string){
    rooms.delete(room.code);
    if(reason)io.to(room.code).emit('ended',reason);
    for(const [id,m] of membership)if(m.room===room)membership.delete(id);
    io.in(room.code).socketsLeave(room.code);
  }
  function detach(socket:Socket,explicit:boolean){
    queue.delete(socket.id);
    const m=membership.get(socket.id);
    if(!m)return;
    membership.delete(socket.id);void socket.leave(m.room.code);m.room.watchers.delete(socket.id);
    if(!m.seat)return;
    m.seat.socket=undefined;m.seat.input={...emptyInput,cancel:true};m.seat.edges=[];m.seat.last=Date.now();m.seat.ready=false;
    if(m.side!==undefined)m.room.game?.cancelInput(m.side);
    if(explicit && m.side===1 && m.room.mode==='private' && !m.room.game){m.room.seats[1]=undefined;lobby(m.room);}
    else if(explicit)erase(m.room,'A player left the match.');
    else lobby(m.room);
  }
  function act(socket:Socket,fn:(data:Record<string,unknown>,actor?:Actor)=>Promise<Record<string,unknown>|void>){
    return async(raw:unknown,cb?:Response)=>{
      if(typeof cb!=='function')return;
      const now=Date.now(), limit=socket.data.limits as {start:number;count:number};
      if(now-limit.start>10000){limit.start=now;limit.count=0;}
      if(++limit.count>28)return cb({error:'Please wait and try again.'});
      if(socket.data.busy)return cb({error:'An online action is already pending.'});
      socket.data.busy=true;
      try{const actor=await resolve(socket.request.headers.cookie);if(!socket.connected)return;const value=await fn(record(raw),actor);cb(value??{ok:true});}
      catch(error){console.error('Online action failed:',error instanceof Error?error.message:'unknown');cb({error:'Online action could not be completed.'});}
      finally{socket.data.busy=false;}
    };
  }
  function newSeat(socket:Socket,actor?:Actor,sheet=defaultSheet):Seat{
    const now=Date.now();
    return {name:actor?.username??'Guest',actor,token:randomBytes(24).toString('hex'),socket,last:now,input:{...emptyInput},edges:[],ready:false,
      sheet,limited:{start:now,count:0},joined:now,queueAt:now};
  }
  function actorIsPlaying(actor?:Actor){
    if(!actor)return false;
    return [...rooms.values()].some(r=>!r.finished&&r.seats.some(s=>s?.actor?.id===actor.id));
  }
  io.on('connection',socket=>{
    socket.data.limits={start:Date.now(),count:0};
    socket.on('open',act(socket,async(p,actor)=>{
      if(membership.has(socket.id)||queue.has(socket.id)||actorIsPlaying(actor))return {error:'Leave the active room first.'};
      if(rooms.size>=MAX)return {error:'All pitches are in use. Try again shortly.'};
      const mode=p.mode;
      if(mode!=='private'&&mode!=='casual'&&mode!=='ranked'&&mode!=='solo')return {error:'Choose a game mode.'};
      if(mode==='solo'&&!actor)return {error:'Sign in first to earn match rewards.'};
      if(mode==='ranked'&&(!actor||actor.username.startsWith('Guest-')))return {error:'Create an account to enter ranked matchmaking.'};
      if((mode==='solo'||mode==='ranked')&&actor&&store&&!await store.lineupReady(actor.id))
        return {error:'Open the Starter Squad Pack and set your lineup first.'};
      const sheet=actor&&store ? await store.sheet(actor.id):defaultSheet;
      if(!socket.connected)return;
      const seat=newSeat(socket,actor,sheet);
      if(mode==='casual'||mode==='ranked'){
        queue.set(socket.id,{actor,seat,mode});return {queued:true};
      }
      const room=create(mode,config(p.config,mode),seat);
      attach(room,socket,0);
      if(mode==='solo')start(room);
    }));
    socket.on('join',act(socket,async(p,actor)=>{
      const code=typeof p.code==='string'?p.code.toUpperCase():'';
      const room=textCode.test(code)?rooms.get(code):undefined;
      if(membership.has(socket.id)||queue.has(socket.id))return {error:'Leave the active room first.'};
      if(!room||room.mode==='solo')return {error:'Room expired or the code is incorrect.'};
      if(p.watch===true){
        if(!room.game || room.watchers.size>=8)return {error:'Spectating is available during a match when a seat is open.'};
        attach(room,socket);return;
      }
      if(room.mode!=='private'||room.game||room.seats[1]||actorIsPlaying(actor))return {error:'That room is no longer accepting players.'};
      const sheet=actor&&store?await store.sheet(actor.id):defaultSheet;
      if(!socket.connected||room.seats[1]||rooms.get(code)!==room)return {error:'That seat is no longer available.'};
      room.seats[1]=newSeat(socket,actor,sheet);attach(room,socket,1);
    }));
    socket.on('resume',act(socket,async(p,actor)=>{
      const room=typeof p.code==='string'?rooms.get(p.code):undefined;
      if(!room||typeof p.token!=='string'||membership.has(socket.id))return {error:'The match could not be recovered.'};
      const side=room.seats.findIndex(s=>s && s.token===p.token && (!s.actor||s.actor.id===actor?.id));
      if(side<0)return {error:'The seat could not be recovered.'};
      attach(room,socket,side as Side);
    }));
    socket.on('ready',act(socket,async()=>{
      const m=membership.get(socket.id);
      if(!m?.seat||m.room.mode!=='private'||(m.room.game&&!m.room.finished))return {error:'Ready is available in a private lobby.'};
      m.seat.ready=!m.seat.ready;lobby(m.room);
      if(m.room.seats[1]&&m.room.seats.every(s=>s?.socket&&s.ready))start(m.room);
    }));
    socket.on('team-command',act(socket,async(p,actor)=>{
      const m=membership.get(socket.id),game=m?.room.game,side=m?.side;
      if(!game||side===undefined||!m?.seat||m.room.finished||m.seat.actor&&m.seat.actor.id!==actor?.id)
        return {error:'Team changes require an active player seat.'};
      const {type,slot,out,incoming}=p;
      const command:TeamCommand|undefined=type==='plan'&&typeof slot==='number'&&Number.isInteger(slot)?{type,slot}:
        type==='cancel-sub'&&typeof out==='number'&&Number.isInteger(out)?{type,out}:
        type==='sub'&&typeof out==='number'&&Number.isInteger(out)&&typeof incoming==='string'?{type,out,incoming}:undefined;
      if(!command)return {error:'Choose a valid team change.'};
      try{game.manageTeam(side,command);}
      catch(error){return {error:(error as Error).message};}
      return {team:game.teamView(side)};
    }));
    socket.on('leave',(_data,cb)=>{detach(socket,true);if(typeof cb==='function')cb({ok:true});});
    socket.on('ping-time',(_data,cb)=>{if(typeof cb==='function')cb({ok:true});});
    socket.on('input',(raw:unknown)=>{
      const m=membership.get(socket.id),p=record(raw);
      if(!m?.seat||!m.room.game||m.room.finished)return;
      const seat=m.seat,now=Date.now();
      if(now-seat.limited.start>1000){seat.limited.start=now;seat.limited.count=0;}
      if(++seat.limited.count>100)return;
      const {x,y,bits,seq,cancel,modern,skill,shotMode,touchKick}=p;
      if(typeof x!=='number'||typeof y!=='number'||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1||Math.abs(y)>1||
        typeof bits!=='number'||!Number.isInteger(bits)||bits<0||bits>inputMask||
        typeof seq!=='number'||!Number.isSafeInteger(seq)||seq<=seat.input.seq||seq>seat.input.seq+100000)return;
      const next:Input=cancel===true?{...emptyInput,seq,cancel:true}:{x,y,bits,seq,modern:modern===true};
      if(skills.includes(skill as Skill))next.skill=skill as Skill;
      if(shotModes.includes(shotMode as ShotMode))next.shotMode=shotMode as ShotMode;
      if(touchKicks.includes(touchKick as TouchKick))next.touchKick=touchKick as TouchKick;
      if(next.cancel)seat.edges.length=0;
      else if(next.bits!==seat.input.bits||next.skill!==seat.input.skill||seat.input.cancel){
        seat.edges.push(next);
        if(seat.edges.length>4)seat.edges.shift();
      }
      seat.input=next;seat.last=now;
    });
    socket.on('disconnect',()=>detach(socket,false));
  });
  let previous=performance.now(), elapsed=0;
  const loop=setInterval(()=>{
    const monotonic=performance.now();
    elapsed+=Math.min(100,monotonic-previous);
    previous=monotonic;
    const steps=Math.floor(elapsed/(STEP*1000));
    if(!steps)return;
    elapsed-=steps*STEP*1000;
    const now=Date.now();
    if(queue.size){
      for(const [id,entry] of queue) if(now-entry.seat.queueAt>120000){
        queue.delete(id);entry.seat.socket?.emit('ended','Matchmaking timed out. You can queue again.');
      }
    }
    if(rooms.size<MAX&&queue.size>1){
      const candidates=[...queue.values()];
      for(let i=0;i<candidates.length;i++){
        const a=candidates[i],aSocket=a.seat.socket;
        if(!aSocket||!queue.has(aSocket.id))continue;
        const b=candidates.slice(i+1).find(x=> x.mode===a.mode&&x.seat.socket&&queue.has(x.seat.socket.id)&&x.actor?.id!== (a.actor?.id??'none')&&
          (a.mode!=='ranked'||Math.abs((x.actor?.rating??1000)-(a.actor?.rating??1000))<150+(now-a.seat.queueAt)/90));
        if(b?.seat.socket){
          queue.delete(aSocket.id);queue.delete(b.seat.socket.id);
          const r=create(a.mode,config({},a.mode),a.seat,b.seat);
          attach(r,aSocket,0);attach(r,b.seat.socket,1);start(r);
          if(rooms.size>=MAX)break;
        }
      }
    }
    for(const room of rooms.values()){
      const game=room.game,[a,b]=room.seats;
      if(room.finished){if(now-room.finished>120000)erase(room,'The match room expired.');continue;}
      if(!game){
        if(now-room.made>5400000||(!a.socket&&now-a.last>45000))erase(room,'The lobby expired.');
        if(b && !b.socket && now-b.last>45000){room.seats[1]=undefined;lobby(room);}
        continue;
      }
      if(!a.socket || (b&&!b.socket)){
        if((!a.socket&&now-a.last>45000)||(b&&!b.socket&&now-b.last>45000))erase(room,'Connection lost. The match expired without a result.');
        continue;
      }
      const input=(seat?:Seat)=>{
        if(!seat)return emptyInput;
        if(now-seat.last<650)return seat.edges.shift()??seat.input;
        seat.edges.length=0;
        return {...emptyInput,seq:seat.input.seq,cancel:true};
      };
      const oldTick=game.tick;
      for(let i=0;i<steps;i++)game.step([input(a),input(b)]);
      if(game.phase==='Full-time'){
        room.finished=now;a.ready=false;if(b)b.ready=false;
        const state=game.snapshot();
        io.to(room.code).emit('state',packState(state));lobby(room);
        if(store&&(room.mode==='ranked'||room.mode==='solo')){
          const done=store.results(room.id,room.mode,state,[a.actor,b?.actor],game.activeTicks)
            .then(()=>io.to(room.code).emit('recorded'))
            .catch(error=>{console.error('Match result failed:',error.message);io.to(room.code).emit('record-failed');});
          writes.add(done);void done.finally(()=>writes.delete(done));
        }
      }else if(Math.floor(game.tick/4)>Math.floor(oldTick/4)) io.to(room.code).volatile.emit('state',packState(game.snapshot()));
    }
  },1000/60);
  return async()=>{clearInterval(loop);await Promise.allSettled(writes);};
}
