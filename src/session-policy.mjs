import {sessionDigest} from './security.mjs';
export async function validateSession(token,lookup,now=Date.now()){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return null;
 const record=await lookup(sessionDigest(token));
 if(!record||record.revokedAt!=null||record.suspendedAt!=null||!record.subjectId||!(Date.parse(record.expiresAt)>now))return null;
 return {subjectId:record.subjectId};
}
