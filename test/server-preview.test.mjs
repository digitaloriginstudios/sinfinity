import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../server.mjs';
test('homepage and approved assets served; private dashboard denied',async()=>{const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const base='http://127.0.0.1:'+server.address().port;for(const path of ['/','/creator/index.html','/home.css','/safety/theme.css','/safety/shield.svg'])assert.equal((await fetch(base+path)).status,200,path);for(const path of ['/safety/moderation.html','/db/001_safety.sql','/unknown'])assert.equal((await fetch(base+path)).status,403,path);assert.equal((await (await fetch(base+'/health')).json()).publicLaunch,false);}finally{await new Promise(r=>server.close(r));}});
