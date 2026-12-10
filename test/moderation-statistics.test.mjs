import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moderationStatistics} from '../src/moderation-statistics.mjs';
test('statistics require authenticated moderator with MFA',async()=>{const db={query:async()=>{throw Error('Unexpected database access')}};for(const actor of [{},{role:'moderator',authenticated:true},{role:'moderator',authenticated:true,mfaVerified:true,suspended:true}])await assert.rejects(moderationStatistics(db,actor),/Forbidden/);});
test('aggregate report counts omit personal data',async()=>{const db={query:async()=>({rows:[{status:'open',count:2}]})};assert.deepEqual(await moderationStatistics(db,{role:'moderator',authenticated:true,mfaVerified:true}),{open:2,reviewing:0,resolved:0,dismissed:0});});
