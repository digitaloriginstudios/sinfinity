import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quarantineRecord,reviewRequired} from '../src/upload-safety.mjs';
import {checkPrivateStorage} from '../src/r2-safety.mjs';
test('unverified and suspended accounts rejected',()=>{for(const subject of [null,{verified:false},{verified:true,suspendedAt:'now'}])assert.throws(()=>quarantineRecord({subject,bytes:Buffer.alloc(12),declaredType:'image/png'}),/Forbidden/);});
test('oversized and mismatched signatures rejected',()=>{const subject={id:'test',verified:true};assert.throws(()=>quarantineRecord({subject,bytes:Buffer.alloc(11*1024*1024),declaredType:'image/png'}));assert.throws(()=>quarantineRecord({subject,bytes:Buffer.alloc(12),declaredType:'image/png'}));});
test('quarantine never implies approval',()=>{const bytes=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);const record=quarantineRecord({subject:{id:'test',verified:true},bytes,declaredType:'image/png'});assert.match(record.key,/^quarantine\//);assert.equal(reviewRequired(record),true);});
test('storage diagnostic hides errors',async()=>{assert.deepEqual(await checkPrivateStorage({headBucket:async()=>{}},'test'),{reachable:true});assert.deepEqual(await checkPrivateStorage({headBucket:async()=>{throw Error('secret')}},'test'),{reachable:false});});
