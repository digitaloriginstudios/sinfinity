import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registrationFields,profileFields} from '../src/account-validation.mjs';
test('normalizes registration and rejects malformed inputs',()=>{assert.equal(registrationFields({email:' A@Example.com ',username:' Artist_1 ',password:'long-password-123'}).email,'a@example.com');assert.throws(()=>registrationFields({email:'bad',username:'x',password:'short'}));});
test('profile limits and ignores publication fields',()=>{assert.deepEqual(profileFields({displayName:' Artist ',bio:' Hello ',published:true}),{displayName:'Artist',bio:'Hello'});assert.throws(()=>profileFields({displayName:'x',bio:'x'.repeat(501)}));});
