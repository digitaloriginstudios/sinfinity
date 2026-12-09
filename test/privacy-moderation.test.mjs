import {test} from 'node:test';
import assert from 'node:assert/strict';
import {privacyPreferences,mayContact} from '../src/privacy.mjs';
import {classifyReport,canReview} from '../src/moderation.mjs';
test('private defaults',()=>{assert.deepEqual(privacyPreferences(),{discoverable:false,allowContact:false});assert.equal(mayContact({blocked:true,recipient:{allowContact:true},verified:true}),false);assert.equal(mayContact({blocked:false,recipient:{allowContact:true},verified:true}),true)});
test('urgent reports and authorization',()=>{assert.equal(classifyReport('underage').priority,'urgent');assert.throws(()=>classifyReport('invalid'));assert.equal(canReview({role:'moderator'}),false);assert.equal(canReview({role:'moderator',authenticated:true,suspended:true}),false)});
