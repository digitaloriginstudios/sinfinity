import {test} from 'node:test';
import assert from 'node:assert/strict';
import {databaseSessionValidator} from '../src/session-repository.mjs';
import {sessionDigest} from '../src/security.mjs';
test('parameterized session lookup',async()=>{const token='a'.repeat(64);const db={query:async(sql,args)=>{assert.ok(sql.includes('$1'));assert.deepEqual(args,[sessionDigest(token)]);return {rows:[{subjectId:'test',expiresAt:'2027-01-01'}]}}};assert.deepEqual(await databaseSessionValidator(db)(token,Date.parse('2026-01-01')),{subjectId:'test'});});
