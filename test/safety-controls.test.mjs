import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mustRestrict,reportDeadline} from '../src/safety-controls.mjs';
test('missing verification or unresolved withdrawal restricts access',()=>{const now=Date.parse('2026-01-01');const record={subject:{},withdrawals:[],verification:{status:'verified',adult:true,expiresAt:'2027-01-01'}};assert.equal(mustRestrict(record,now),false);assert.equal(mustRestrict({...record,withdrawals:[{}]},now),true);assert.equal(mustRestrict({...record,verification:null},now),true);assert.equal(mustRestrict({...record,subject:{suspendedAt:'2025-01-01'}},now),true)});
test('urgent reports are immediately due',()=>assert.equal(reportDeadline('underage',0),new Date(0).toISOString()));
