import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export async function hashPassword(password){
 if(typeof password!=='string'||password.length<12||Buffer.byteLength(password)>1024)throw new TypeError('Invalid password length');
 const salt=randomBytes(32).toString('hex');
 const key=await derive(password,salt,64);
 return 'scrypt:'+salt+':'+key.toString('hex');
}
export async function verifyPassword(password,stored){
 if(typeof password!=='string'||Buffer.byteLength(password)>1024||typeof stored!=='string'||!/^scrypt:[a-f0-9]{64}:[a-f0-9]{128}$/.test(stored))return false;
 const [,salt,key]=stored.split(':');
 return timingSafeEqual(await derive(password,salt,64),Buffer.from(key,'hex'));
}
export function newSession(){const token=randomBytes(32).toString('hex');return {token,digest:sessionDigest(token)};}
export function sessionDigest(token){return createHash('sha256').update(token).digest('hex');}
