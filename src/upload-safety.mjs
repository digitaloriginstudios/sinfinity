// Quarantine validation only: no publication, retrieval or public upload route.
import {randomUUID} from 'node:crypto';
export function quarantineRecord({subject,bytes,declaredType}){
 if(!subject || subject.suspendedAt || subject.verified!==true)throw new Error('Forbidden');
 if(!Buffer.isBuffer(bytes)||bytes.length<12||bytes.length>10*1024*1024)throw new Error('Invalid size');
 const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const type=png?'image/png':jpeg?'image/jpeg':null;
 if(!type||type!==declaredType)throw new Error('Invalid file signature');
 return {key:'quarantine/'+randomUUID(),owner:subject.id,status:'pending_scan',type,size:bytes.length};
}
export function reviewRequired(record){return record?.status!=='approved'||record?.scanStatus!=='clean'||record?.consentVerified!==true;}
