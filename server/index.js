import {MongoClient} from 'mongodb';
import {appFor,init} from './app.js';
const client=new MongoClient(process.env.MONGO_URL||'mongodb://127.0.0.1:27029');
await client.connect();const db=client.db('roleboard_demo');await init(db);
const server=appFor(db).listen(8092,'127.0.0.1',()=>console.log('RoleBoard http://127.0.0.1:8092'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await client.close();process.exit(0);}));
