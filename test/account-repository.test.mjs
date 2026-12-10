import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountRepository} from '../src/account-repository.mjs';
test('registration stores a hash and uses bound parameters',async()=>{let call;const repo=accountRepository({query:async(sql,params)=>{call={sql,params};return {rows:[{username:'artist'}]};}});await repo.register({email:'a@example.com',username:'artist',password:'long-password-123'});assert.match(call.params[1],/^scrypt:/);assert.ok(!call.sql.includes('a@example.com'));});
test('profile edit cannot override authenticated subject or publication',async()=>{let params;const repo=accountRepository({query:async(sql,p)=>{params=p;assert.ok(!sql.includes('published_at'));return {rows:[]};}});await repo.editProfile('trusted-id',{subjectId:'other',displayName:'Artist',bio:'Hello',published:true});assert.deepEqual(params,['trusted-id','Artist','Hello']);});
test('invalid login does not query database',async()=>{const repo=accountRepository({query:async()=>{throw Error('unexpected query');}});assert.equal(await repo.authenticate(null,'password'),null);});
