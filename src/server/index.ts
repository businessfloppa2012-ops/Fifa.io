import express from 'express';
import type {Request,Response,NextFunction} from 'express';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {Server} from 'socket.io';
import {ApiError,Store} from './store.ts';
import {installOnline} from './online.ts';

const prod=process.env.NODE_ENV==='production';
const isDev=process.argv.includes('--dev')&&!prod;
const port=Number(process.env.PORT??4173);
const version=process.env.RENDER_GIT_COMMIT?.slice(0,8) ?? process.env.BUILD_VERSION??'0.1.0';
const database=process.env.DATABASE_URL || (!prod?'file:./data/football.sqlite':undefined);
if(prod && database && (!/^(libsql|https):\/\//.test(database)||!process.env.DATABASE_AUTH_TOKEN))
  throw new Error('Production account storage requires remote libSQL and DATABASE_AUTH_TOKEN.');
const store=database?await Store.open(database,process.env.DATABASE_AUTH_TOKEN):undefined;
const publicOrigin=process.env.PUBLIC_BASE_URL ? new URL(process.env.PUBLIC_BASE_URL).origin : undefined;
const cookieName=prod?'__Host-football':'football';
const token=(header?:string)=>header?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
const authorize=(header?:string)=>store?.session(token(header))??Promise.resolve(undefined);
const allowed=(origin:string,host:string|undefined)=>{
  try{return publicOrigin ? new URL(origin).origin===publicOrigin : new URL(origin).host===host;}catch{return false;}
};

const app=express();
if(prod)app.set('trust proxy',1);
app.disable('x-powered-by');
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
  if(!isDev)res.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'");
  next();
});
let stopping=false;
app.get('/health',(_req,res)=>res.status(stopping?503:200).json({ok:!stopping,version}));
app.get('/api/capabilities',(_req,res)=>{
  res.set('Cache-Control','no-store').json({online:true,progression:!!store,ranked:!!store,version,
    database:store?(prod?'remote-libsql':'local-or-configured'):'disabled'});
});
app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
const limits=new Map<string,{until:number;count:number}>();
const limit=(req:Request,window:number,max:number,group:string)=>{
  const key=group+':'+req.ip,now=Date.now();
  let r=limits.get(key);
  if(!r||r.until<now){r={until:now+window,count:0};limits.set(key,r);}
  if(++r.count>max)throw new ApiError(429,'Too many requests. Try again shortly.');
};
const clearLimits=setInterval(()=>{const now=Date.now();for(const [key,r] of limits)if(r.until<now)limits.delete(key);},60000);
clearLimits.unref();
app.use('/api',(req,res,next)=>{
  if(req.method==='GET'||req.method==='HEAD')return next();
  const origin=req.headers.origin;
  if((origin&&!allowed(origin,req.headers.host))||req.headers['sec-fetch-site']==='cross-site')
    return res.status(403).json({error:'Request origin rejected.'});
  if(!req.is('application/json'))return res.status(415).json({error:'JSON required.'});
  limit(req,60000,110,'write');next();
});
app.use(express.json({limit:'16kb'}));

function db(){
  if(!store)throw new ApiError(503,'Online accounts and progression require a configured database.');
  return store;
}
function setSession(res:Response,value:string) {
  res.cookie(cookieName,value,{maxAge:30*86400000,path:'/',httpOnly:true,secure:prod,sameSite:'lax'});
}
async function identity(req:Request){
  const actor=await authorize(req.headers.cookie);
  if(!actor)throw new ApiError(401,'Create a guest club or sign in first.');
  return actor;
}
app.get('/api/me',async(req,res)=>{
  const actor=await authorize(req.headers.cookie);
  res.json({profile:actor?await db().profile(actor.id):null});
});
app.post('/api/guest',async(req,res)=>{
  limit(req,60000,12,'auth');
  const existing=await authorize(req.headers.cookie);
  if(existing)return res.json({profile:await db().profile(existing.id)});
  const result=await db().guest();setSession(res,result.token);
  res.json({profile:await db().profile(result.id)});
});
app.post('/api/register',async(req,res)=>{
  limit(req,60000,10,'auth');
  const result=await db().register(req.body?.username,req.body?.password,await authorize(req.headers.cookie),token(req.headers.cookie));
  setSession(res,result.token);res.json({profile:await db().profile(result.id)});
});
app.post('/api/login',async(req,res)=>{
  limit(req,60000,10,'auth');
  const result=await db().login(req.body?.username,req.body?.password);
  setSession(res,result.token);res.json({profile:await db().profile(result.id)});
});
app.post('/api/logout',async(req,res)=>{
  await db().logout(token(req.headers.cookie));
  res.clearCookie(cookieName,{path:'/',httpOnly:true,sameSite:'lax',secure:prod});res.json({ok:true});
});
app.post('/api/squad',async(req,res)=>{
  const actor=await identity(req);await db().squad(actor.id,req.body??{});res.json({profile:await db().profile(actor.id)});
});
app.post('/api/team-setup',async(req,res)=>{
  const actor=await identity(req);await db().configureTeam(actor.id,req.body);res.json({profile:await db().profile(actor.id)});
});
app.post('/api/train-materials',async(req,res)=>{
  const actor=await identity(req);await db().trainMaterials(actor.id,req.body?.card,req.body?.materials,req.body?.key);
  res.json({profile:await db().profile(actor.id)});
});
app.post('/api/upgrade',async(req,res)=>{
  const actor=await identity(req);await db().upgrade(actor.id,req.body?.card,req.body?.field,req.body?.expected);
  res.json({profile:await db().profile(actor.id)});
});
for(const kind of ['pack','recruit','exchange'] as const)app.post('/api/'+kind,async(req,res)=>{
  const actor=await identity(req);
  const result=await db().buy(actor.id,kind,req.body?.item,req.body?.key);
  res.json({...result,profile:await db().profile(actor.id)});
});
app.post('/api/rank',async(req,res)=>{
  const actor=await identity(req);await db().rank(actor.id,req.body?.card,req.body?.expected);
  res.json({profile:await db().profile(actor.id)});
});
app.post('/api/starter-pack',async(req,res)=>{
  const actor=await identity(req);
  const result=await db().starterPack(actor.id);
  res.json({...result,profile:await db().profile(actor.id)});
});
app.post('/api/draft',async(req,res)=>{
  const actor=await identity(req);
  const result=await db().draft(actor.id,req.body?.item,req.body?.key);
  res.json({...result,profile:await db().profile(actor.id)});
});
app.post('/api/kickoff-reward',async(req,res)=>{
  const actor=await identity(req);await db().claimKickoff(actor.id,req.body?.item);
  res.json({profile:await db().profile(actor.id)});
});
app.post('/api/objective',async(req,res)=>{
  const actor=await identity(req);await db().claim(actor.id,req.body?.item);res.json({profile:await db().profile(actor.id)});
});
app.get('/api/leaderboard',async(req,res)=>{limit(req,60000,120,'read');res.json({entries:await db().leaders()});});
app.use('/api',(_req,res)=>res.status(404).json({error:'API endpoint unavailable.'}));
let vite:Awaited<ReturnType<typeof import('vite')['createServer']>>|undefined;
if(isDev){
  const {createServer:createVite}=await import('vite');
  vite=await createVite({server:{middlewareMode:true},appType:'spa'});app.use(vite.middlewares);
}else{
  app.use('/assets',express.static(resolve('dist/assets'),{maxAge:'1y',immutable:true,fallthrough:false}));
  app.use(express.static(resolve('dist'),{index:false,maxAge:0}));
  app.get(['/', '/index.html'],(_req,res)=>res.set('Cache-Control','no-cache').sendFile(resolve('dist/index.html')));
}
app.use((error:Error&{status?:number},_req:Request,res:Response,_next:NextFunction)=>{
  if(error instanceof ApiError){res.status(error.status).json({error:error.message});return;}
  if(error.status&&error.status>=400&&error.status<500){res.status(error.status).json({error:'Invalid request.'});return;}
  console.error(error.message);
  res.status(500).json({error:'The server could not complete your request.'});
});
const server=createServer(app);
const io=new Server(server,{maxHttpBufferSize:8192,allowRequest:(req,cb)=>cb(null,!stopping&&(!req.headers.origin||allowed(req.headers.origin,req.headers.host)))});
const finish=installOnline(io,store,authorize);
server.listen(port,'0.0.0.0',()=>console.log('Retro League on port '+port+' | progression '+(store?'enabled':'disabled')));
async function shutdown(){
  if(stopping)return;
  stopping=true;
  const stop=setTimeout(()=>process.exit(1),9500);stop.unref();
  try{
    await finish();io.emit('ended','The server is restarting. Return to the lobby and try again shortly.');
    await io.close();await vite?.close();store?.close();
  }finally{clearTimeout(stop);}
}
process.on('SIGTERM',()=>void shutdown());
process.on('SIGINT',()=>void shutdown());
