import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../server.mjs';
test('creator pages served without exposing protected operations',async()=>{const server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const base='http://127.0.0.1:'+server.address().port;for(const route of ['register','login','profile','videos']){const res=await fetch(base+'/'+route);assert.equal(res.status,200);const html=await res.text();assert.match(html,/lang="en"/);if(route!=='videos')assert.match(html,/<fieldset disabled>/);}assert.equal((await fetch(base+'/api/auth/register',{method:'POST'})).status,403);assert.equal((await fetch(base+'/safety/moderation.html')).status,403);}finally{await new Promise(r=>server.close(r));}});
