import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readPrivacy,writePrivacy} from '../src/privacy-repository.mjs';
test('privacy defaults closed',async()=>assert.deepEqual(await readPrivacy({query:async()=>({rows:[]})},'id'),{discoverable:false,allowContact:false}));
test('writes use authenticated identity and strict booleans',async()=>{const db={query:async(sql,args)=>{assert.deepEqual(args,['owner',false,true]);return {rows:[{discoverable:false,allowContact:true}]}}};await writePrivacy(db,'owner',{subjectId:'other',discoverable:false,allowContact:true});await assert.rejects(writePrivacy(db,'owner',{discoverable:'false',allowContact:true}));});
