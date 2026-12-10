import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifiedAdult,validConsent} from '../src/access.mjs';
const now=Date.parse('2026-01-01');
const record={status:'verified',adult:true,providerReference:'test',expiresAt:'2027-01-01'};
test('age assurance fails closed',()=>{assert.equal(verifiedAdult(null,now),false);assert.equal(verifiedAdult(record,now),true);for(const patch of [{adult:false},{status:'pending'},{revokedAt:'2025-01-01'},{expiresAt:'bad'},{expiresAt:'2025-01-01'},{providerReference:''}])assert.equal(verifiedAdult({...record,...patch},now),false)});
test('consent revocation',()=>{const c={status:'granted',scope:'specific',expiresAt:'2027-01-01'};assert.equal(validConsent(c,now),true);assert.equal(validConsent({...c,revokedAt:'2025-01-01'},now),false);assert.equal(validConsent(null,now),false)});
