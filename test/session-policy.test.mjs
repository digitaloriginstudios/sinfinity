import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateSession} from '../src/session-policy.mjs';
test('session policy rejects invalid, revoked, expired and suspended sessions',async()=>{const token='a'.repeat(64),now=Date.parse('2026-01-01'),record={subjectId:'test',expiresAt:'2027-01-01'};assert.deepEqual(await validateSession(token,async()=>record,now),{subjectId:'test'});for(const patch of [{revokedAt:'2025-01-01'},{suspendedAt:'2025-01-01'},{expiresAt:'bad'},{expiresAt:'2025-01-01'}])assert.equal(await validateSession(token,async()=>({...record,...patch}),now),null);assert.equal(await validateSession('invalid',async()=>record,now),null);});
