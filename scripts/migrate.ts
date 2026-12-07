import {Store} from '../src/server/store.ts';

const production=process.env.NODE_ENV==='production';
const url=process.env.DATABASE_URL||(!production?'file:./data/football.sqlite':'');
if(!url)throw new Error('Set DATABASE_URL for production migration.');
if(production && (!/^(libsql|https):\/\//.test(url)||!process.env.DATABASE_AUTH_TOKEN))
  throw new Error('Production migrations require remote libSQL and DATABASE_AUTH_TOKEN.');
const store=await Store.open(url,process.env.DATABASE_AUTH_TOKEN);
store.close();
console.log('Football.io database schema and card definitions are ready.');
