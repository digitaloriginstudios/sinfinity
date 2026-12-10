import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hashPassword,verifyPassword,newSession,sessionDigest} from '../src/security.mjs';
test('salted passwords',async()=>{const p='a long test password';const a=await hashPassword(p);assert.notEqual(a,await hashPassword(p));assert.equal(await verifyPassword(p,a),true);assert.equal(await verifyPassword('wrong',a),false);assert.equal(await verifyPassword(p,'invalid'),false);});
test('session tokens are random and hashed',()=>{const a=newSession();assert.notEqual(a.token,a.digest);assert.equal(sessionDigest(a.token),a.digest);assert.notEqual(a.token,newSession().token);});
