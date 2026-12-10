import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountSafetyRepository} from '../src/account-safety.mjs';
test('blocking uses authenticated owner and bound parameters',async()=>{const repo=accountSafetyRepository({query:async(sql,args)=>{assert.match(sql,/\$1/);assert.deepEqual(args,['owner','target']);return {rows:[]};}});await repo.block('owner','target');await assert.rejects(repo.block('owner','owner'));});
test('missing block lookup fails closed',async()=>{const repo=accountSafetyRepository({query:async()=>({rows:[]})});assert.equal(await repo.blocked('a','b'),true);});
test('privacy requests reject unknown kinds',async()=>{const repo=accountSafetyRepository({query:async()=>{throw Error('unexpected query');}});await assert.rejects(repo.requestPrivacy('a','other'),TypeError);});
