import {createClient} from '@libsql/client';
import type {Client,Transaction} from '@libsql/client';
import {createHash,randomBytes,randomInt,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdir,readFile} from 'node:fs/promises';
import {byId,formations,roster,starter,tactics} from '../shared/roster.ts';
import {defaultSheet} from '../shared/match.ts';
import type {Sheet,Side,Snapshot} from '../shared/match.ts';
import {draw,objectives,packs,price} from '../shared/economy.ts';
import type {Profile} from '../shared/economy.ts';
import {participation,train,trainings,untrained} from '../shared/development.ts';
import type {Development,Training} from '../shared/development.ts';
const derive=promisify(scrypt);
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const day=86400000;
export class ApiError extends Error {
  status:number;
  constructor(status:number,message:string){super(message);this.status=status;}
}
function required(value:unknown,pattern:RegExp,msg:string) {
  if(typeof value!=='string'||!pattern.test(value))throw new ApiError(400,msg);
  return value;
}
export type Actor = {id:string;username:string;rating:number};
export class Store {
  private lane:Promise<unknown>=Promise.resolve();
  private db:Client;
  private constructor(db:Client){this.db=db;}
  static async open(url:string,authToken?:string){
    if(url.startsWith('file:') && url!=='file::memory:') await mkdir('data',{recursive:true});
    const db=createClient({url,authToken});
    for(const name of ['001_initial.sql','002_footballer_development.sql']){
      const sql=await readFile(new URL('../../migrations/'+name,import.meta.url),'utf8');
      await db.executeMultiple(sql);
    }
    const stmts=roster.map(c=>({sql:'INSERT INTO player_definitions(id,definition) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET definition=excluded.definition',args:[c.id,JSON.stringify(c)]}));
    for(let i=0;i<stmts.length;i+=65)await db.batch(stmts.slice(i,i+65),'write');
    await db.execute({sql:`WITH new_cards(card_id) AS (VALUES ${starter.map(()=>'(?)').join(',')})
      INSERT OR IGNORE INTO inventory(user_id,card_id,quantity) SELECT users.id,new_cards.card_id,1 FROM users CROSS JOIN new_cards`,args:starter});
    return new Store(db);
  }
  private write<T>(fn:(tx:Transaction)=>Promise<T>):Promise<T>{
    const result=this.lane.then(async()=>{
      const tx=await this.db.transaction('write');
      try{const value=await fn(tx);await tx.commit();return value;}
      catch(error){await tx.rollback();throw error;}
      finally{tx.close();}
    });
    this.lane=result.catch(()=>{});
    return result;
  }
  async session(token:string|undefined):Promise<Actor|undefined>{
    if(!token||!/^[a-f0-9]{64}$/.test(token))return;
    const r=await this.db.execute({sql:'SELECT u.id,u.username,u.rating FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.digest=? AND expires>?',args:[digest(token),Date.now()]});
    if(r.rows[0])return {id:String(r.rows[0].id), username:String(r.rows[0].username),rating:Number(r.rows[0].rating)};
  }
  private async sessionFor(tx:Transaction,id:string) {
    const token=randomBytes(32).toString('hex');
    await tx.execute({sql:'INSERT INTO sessions(digest,user_id,expires) VALUES(?,?,?)',args:[digest(token),id,Date.now()+30*day]});
    return token;
  }
  private async insert(tx:Transaction,username:string,password:string|null){
    const id=randomUUID(),now=Date.now();
    await tx.execute({sql:'INSERT INTO users(id,username,password,created) VALUES(?,?,?,?)',args:[id,username,password,now]});
    for(const card of starter)await tx.execute({sql:'INSERT INTO inventory(user_id,card_id,quantity) VALUES(?,?,1)',args:[id,card]});
    await tx.execute({sql:'INSERT INTO squads VALUES(?,?,?,?,?)',args:[id,'First XI',defaultSheet.formation,defaultSheet.tactic,JSON.stringify(starter)]});
    await tx.execute({sql:'INSERT INTO currency_transactions VALUES(?,?,?,?,?,?)',args:[id,'starter','starter',5000,'{}',now]});
    return id;
  }
  async guest(){
    return this.write(async tx=>{
      const id=await this.insert(tx,'Guest-'+randomBytes(6).toString('hex'),null);
      return {id,token:await this.sessionFor(tx,id)};
    });
  }
  async register(rawName:unknown,rawPassword:unknown,actor?:Actor,token?:string){
    const username=required(rawName,/^(?!guest[-_])[A-Za-z0-9][A-Za-z0-9_-]{2,19}$/i,'Use 3–20 letters, numbers, hyphens or underscores.');
    const password=required(rawPassword,/^[\s\S]{10,128}$/,'Use a password of 10–128 characters.');
    const salt=randomBytes(16).toString('hex'), hash=(await derive(password,salt,64) as Buffer).toString('hex');
    const record=salt+':'+hash;
    return this.write(async tx=>{
      const exists=await tx.execute({sql:'SELECT id FROM users WHERE username=?',args:[username]});
      if(exists.rows.length)throw new ApiError(409,'That username is taken.');
      let id=actor?.id;
      if(id){
        const updated=await tx.execute({sql:'UPDATE users SET username=?,password=? WHERE id=? AND password IS NULL',args:[username,record,id]});
        if(!updated.rowsAffected)throw new ApiError(409,'Sign out before creating a different account.');
        if(token) await tx.execute({sql:'DELETE FROM sessions WHERE digest=?',args:[digest(token)]});
      }else id=await this.insert(tx,username,record);
      return {id,token:await this.sessionFor(tx,id)};
    });
  }
  async login(rawName:unknown,rawPassword:unknown){
    const username=required(rawName,/^[A-Za-z0-9_-]{3,20}$/,'Invalid username or password.');
    const password=required(rawPassword,/^[\s\S]{10,128}$/,'Invalid username or password.');
    const {rows}=await this.db.execute({sql:'SELECT id,password FROM users WHERE username=?',args:[username]});
    const record=rows[0]?.password;
    const [salt,hash]=typeof record==='string'?record.split(':'):['0'.repeat(32),'0'.repeat(128)];
    const actual=await derive(password,salt,64) as Buffer;
    if(!record||!timingSafeEqual(actual,Buffer.from(hash,'hex')))throw new ApiError(401,'Invalid username or password.');
    const id=String(rows[0].id);
    return this.write(async tx=>({id,token:await this.sessionFor(tx,id)}));
  }
  async logout(token?:string){if(token)await this.db.execute({sql:'DELETE FROM sessions WHERE digest=?',args:[digest(token)]});}
  async profile(id:string):Promise<Profile>{
    const [account,inventory,squads,records,summary,claims,training]=await this.db.batch([
      {sql:'SELECT username,password IS NULL AS guest,coins,xp,rating,best FROM users WHERE id=?',args:[id]},
      {sql:'SELECT card_id,quantity FROM inventory WHERE user_id=?',args:[id]},
      {sql:'SELECT label,formation,tactic,lineup FROM squads WHERE user_id=?',args:[id]},
      {sql:'SELECT m.*,p.side,p.coins,p.xp,p.rating_delta FROM match_users p JOIN matches m ON m.id=p.match_id WHERE p.user_id=? ORDER BY m.created DESC LIMIT 12',args:[id]},
      {sql:'SELECT COUNT(*) AS played,SUM(goals>against) AS wins,SUM(goals=against) AS draws,SUM(goals) AS goals,SUM(against) AS against FROM (SELECT CASE p.side WHEN 0 THEN m.score0 ELSE m.score1 END AS goals,CASE p.side WHEN 0 THEN m.score1 ELSE m.score0 END AS against FROM match_users p JOIN matches m ON m.id=p.match_id WHERE p.user_id=?)',args:[id]},
      {sql:'SELECT objective_id FROM achievements WHERE user_id=?',args:[id]},
      {sql:'SELECT card_id,xp,boosts FROM footballer_development WHERE user_id=?',args:[id]},
    ],'read');
    const a=account.rows[0],s=squads.rows[0],tot=summary.rows[0];
    if(!a)throw new ApiError(401,'Sign in to continue.');
    return {username:String(a.username),guest:Boolean(a.guest),coins:Number(a.coins),xp:Number(a.xp),rating:Number(a.rating),best:Number(a.best),
      inventory:Object.fromEntries(inventory.rows.map(r=>[String(r.card_id),Number(r.quantity)])),
      development:Object.fromEntries(training.rows.map(r=>[String(r.card_id),{xp:Number(r.xp),boosts:JSON.parse(String(r.boosts))}])),
      squad:{name:String(s.label),formation:s.formation as Sheet['formation'],tactic:s.tactic as Sheet['tactic'],ids:JSON.parse(String(s.lineup))},
      history:records.rows.map(r=>({id:String(r.id),mode:String(r.mode),for:Number(r.side?r.score1:r.score0),against:Number(r.side?r.score0:r.score1),coins:Number(r.coins),xp:Number(r.xp),rating:Number(r.rating_delta),date:Number(r.created)})),
      claims:claims.rows.map(r=>String(r.objective_id)),played:Number(tot.played),wins:Number(tot.wins),draws:Number(tot.draws),goals:Number(tot.goals),against:Number(tot.against),collected:inventory.rows.length};
  }
  async sheet(id:string):Promise<Sheet>{
    const [squad,training]=await this.db.batch([
      {sql:'SELECT formation,tactic,lineup FROM squads WHERE user_id=?',args:[id]},
      {sql:'SELECT card_id,xp,boosts FROM footballer_development WHERE user_id=?',args:[id]},
    ],'read');
    const s=squad.rows[0];
    return s?{formation:s.formation as Sheet['formation'],tactic:s.tactic as Sheet['tactic'],ids:JSON.parse(String(s.lineup)),
      development:Object.fromEntries(training.rows.map(r=>[String(r.card_id),{xp:Number(r.xp),boosts:JSON.parse(String(r.boosts))}]))}:defaultSheet;
  }
  async squad(id:string,body:Record<string,unknown>){
    const name=required(body.name,/^[\p{L}\p{N} _-]{1,24}$/u,'Choose a squad name of 1–24 characters.');
    const formation=body.formation as Sheet['formation'],tactic=body.tactic as Sheet['tactic'];
    const ids=body.ids;
    if(!Object.hasOwn(formations,formation)||!tactics.includes(tactic)||!Array.isArray(ids)||ids.length!==11||ids.some(value=>typeof value!=='string'||!byId.has(value))||new Set(ids.map(value=>byId.get(value)?.playerId)).size!==11)
      throw new ApiError(400,'Choose 11 different footballers, a formation and a tactic.');
    await this.write(async tx=>{
      const {rows}=await tx.execute({sql:'SELECT card_id FROM inventory WHERE user_id=?',args:[id]});
      const owned=new Set(rows.map(r=>r.card_id));
      if(ids.some(value=>!owned.has(value)))throw new ApiError(400,'Your lineup contains a card you do not own.');
      await tx.execute({sql:'UPDATE squads SET label=?,formation=?,tactic=?,lineup=? WHERE user_id=?',args:[name,formation,tactic,JSON.stringify(ids),id]});
    });
  }
  async upgrade(id:string,cardId:unknown,rawField:unknown,expected:unknown){
    const card=typeof cardId==='string'?byId.get(cardId):undefined,field=rawField as Training;
    if(!card||!trainings.includes(field)||!Number.isInteger(expected))throw new ApiError(400,'Choose a footballer and valid attribute.');
    return this.write(async tx=>{
      const {rows}=await tx.execute({sql:'SELECT xp,boosts FROM footballer_development WHERE user_id=? AND card_id=?',args:[id,card.id]});
      const row=rows[0];
      const state:Development=row?{xp:Number(row.xp),boosts:JSON.parse(String(row.boosts))}:untrained;
      if((state.boosts[field]??0)!==expected)throw new ApiError(409,'This footballer has changed. Reopen the development screen.');
      const next=train(card,state,field);
      if(!next)throw new ApiError(409,'This upgrade is unavailable.');
      await tx.execute({sql:'UPDATE footballer_development SET boosts=? WHERE user_id=? AND card_id=?',args:[JSON.stringify(next.boosts),id,card.id]});
    });
  }
  async buy(id:string,kind:'pack'|'recruit'|'exchange',rawItem:unknown,rawKey:unknown) {
    const key=required(rawKey,/^[a-f0-9-]{36}$/,'Invalid transaction key.');
    const item=required(rawItem,/^[a-z0-9-]{1,28}$/,'Invalid item.');
    const action=kind+':'+item;
    return this.write(async tx=>{
      const {rows}=await tx.execute({sql:'SELECT action,result FROM currency_transactions WHERE user_id=? AND request=?',args:[id,key]});
      if(rows[0]){
        if(rows[0].action!==action)throw new ApiError(409,'Transaction key was already used.');
        return JSON.parse(String(rows[0].result)) as {cards:string[];delta:number};
      }
      const card=byId.get(item),pack=packs.find(p=>p.id===item);
      if(!(kind==='pack'?pack:card))throw new ApiError(404,'That item is unavailable.');
      const delta=kind==='pack'?-pack!.price:kind==='recruit'?-price(card!.rarity):Math.floor(price(card!.rarity)*.18);
      const update=await tx.execute({sql:'UPDATE users SET coins=coins+? WHERE id=? AND coins+?>=0',args:[delta,id,delta]});
      if(!update.rowsAffected)throw new ApiError(409,'You need more coins.');
      if(kind==='exchange'){
        const dec=await tx.execute({sql:'UPDATE inventory SET quantity=quantity-1 WHERE user_id=? AND card_id=? AND quantity>1',args:[id,item]});
        if(!dec.rowsAffected)throw new ApiError(409,'Only duplicate cards can be exchanged.');
      }
      if(kind==='recruit'){
        const owned=await tx.execute({sql:'SELECT 1 FROM inventory WHERE user_id=? AND card_id=?',args:[id,item]});
        if(owned.rows.length)throw new ApiError(409,'This footballer is already in your collection.');
      }
      const cards=kind==='pack'?draw(pack!,randomInt):kind==='recruit'?[item]:[];
      for(const c of cards)await tx.execute({sql:'INSERT INTO inventory VALUES(?,?,1) ON CONFLICT(user_id,card_id) DO UPDATE SET quantity=quantity+1',args:[id,c]});
      const result={cards,delta};
      await tx.execute({sql:'INSERT INTO currency_transactions VALUES(?,?,?,?,?,?)',args:[id,key,action,delta,JSON.stringify(result),Date.now()]});
      return result;
    });
  }
  async claim(id:string,key:unknown){
    const objective=objectives.find(x=>x.id===key);
    if(!objective)throw new ApiError(404,'Unknown objective.');
    const profile=await this.profile(id);
    if(profile[objective.metric]<objective.goal)throw new ApiError(409,'Objective is still in progress.');
    return this.write(async tx=>{
      const now=Date.now();
      const added=await tx.execute({sql:'INSERT OR IGNORE INTO achievements VALUES(?,?,?)',args:[id,objective.id,now]});
      if(!added.rowsAffected)return;
      await tx.execute({sql:'UPDATE users SET coins=coins+?,xp=xp+100 WHERE id=?',args:[objective.reward,id]});
      await tx.execute({sql:'INSERT INTO currency_transactions VALUES(?,?,?,?,?,?)',args:[id,'objective:'+objective.id,'objective',objective.reward,'{}',now]});
    });
  }
  async leaders(){
    const {rows}=await this.db.execute('SELECT username,rating,best FROM users WHERE password IS NOT NULL AND EXISTS(SELECT 1 FROM match_users p WHERE p.user_id=users.id AND p.rating_delta<>0) ORDER BY rating DESC, username LIMIT 50');
    return rows.map(r=>({username:String(r.username),rating:Number(r.rating),best:Number(r.best)}));
  }
  async results(id:string,mode:string,s:Snapshot,actors:[Actor|undefined,Actor|undefined],active:[number,number]) {
    return this.write(async tx=>{
      const now=Date.now();
      const insert=await tx.execute({sql:'INSERT OR IGNORE INTO matches VALUES(?,?,?,?,?,?,?)',args:[id,mode,s.score[0],s.score[1],JSON.stringify(s.events),JSON.stringify(s.stats),now]});
      if(!insert.rowsAffected)return;
      const required=Math.max(70,Math.ceil(s.config.seconds*6));
      for(const side of [0,1] as Side[]){
        const actor=actors[side],opponent=actors[side===0?1:0];
        if(!actor||active[side]<required||(mode==='ranked'&&(!opponent||active[side===0?1:0]<required)))continue;
        const diff=s.score[side]-s.score[side===0?1:0], result=diff>0?1:diff===0?.5:0;
        const coins=180+(diff>0?250:diff===0?90:0),xp=65+Math.round(result*60);
        const rating=mode==='ranked'&&opponent ? Math.round(28*(result-1/(1+10**((opponent.rating-actor.rating)/400)))) : 0;
        await tx.execute({sql:'UPDATE users SET coins=coins+?,xp=xp+?,rating=MAX(100,rating+?),best=MAX(best,rating+?) WHERE id=?',args:[coins,xp,rating,rating,actor.id]});
        await tx.execute({sql:'INSERT INTO match_users VALUES(?,?,?,?,?,?)',args:[id,actor.id,side,coins,xp,rating]});
        await tx.execute({sql:'INSERT INTO currency_transactions VALUES(?,?,?,?,?,?)',args:[actor.id,'match:'+id,'match',coins,'{}',now]});
        for(const player of participation(s,side))await tx.execute({sql:`INSERT INTO footballer_development(user_id,card_id,xp)
          SELECT user_id,card_id,? FROM inventory WHERE user_id=? AND card_id=?
          ON CONFLICT(user_id,card_id) DO UPDATE SET xp=xp+excluded.xp`,args:[player.xp,actor.id,player.id]});
      }
    });
  }
  close(){this.db.close();}
}
