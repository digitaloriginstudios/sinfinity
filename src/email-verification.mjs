import {newSession,sessionDigest} from './security.mjs';

const providerErrors = new Set([
 'invalid_api_key', 'missing_api_key', 'restricted_api_key', 'validation_error',
 'invalid_from_address', 'not_found', 'rate_limit_exceeded', 'daily_quota_exceeded',
 'monthly_quota_exceeded', 'application_error', 'internal_server_error',
]);

async function sendVerificationEmail(send, options) {
 let response;
 try {
   response = await send('https://api.resend.com/emails', options);
 } catch (error) {
   const reason = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'network_error';
   console.warn('Resend verification request failed:', reason);
   throw new Error('Email delivery unavailable');
 }
 if (!response.ok) {
   const body = typeof response.json === "function" ? await response.json().catch(() => null) : null;
   const reason = providerErrors.has(body?.name) ? body.name : 'unknown_error';
   console.warn('Resend rejected verification email:', response.status, reason);
   throw new Error('Email delivery unavailable');
 }
}
export function emailVerification(db,env=process.env,send=fetch){
 return {
 async issue(subjectId,email,{ throttle = false } = {}){
 const {token,digest}=newSession();
 const url=new URL('/verify-email',env.APP_URL);
 if(url.protocol!=='https:')throw new Error('HTTPS required');
 url.hash=token;
 if(throttle){
 const client=await db.connect();
 try{
 await client.query('BEGIN');
 await client.query('SELECT subject_id FROM account_credentials WHERE subject_id=$1 FOR UPDATE',[subjectId]);
 const {rows}=await client.query("SELECT 1 FROM account_email_tokens WHERE subject_id=$1 AND expires_at>now()+interval '29 minutes' LIMIT 1",[subjectId]);
 if(!rows.length)await client.query("INSERT INTO account_email_tokens(digest,subject_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')",[digest,subjectId]);
 await client.query('COMMIT');
 if(rows.length)return false;
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }else{
 await db.query("INSERT INTO account_email_tokens(digest,subject_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')",[digest,subjectId]);
 }
 await sendVerificationEmail(send,{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.EMAIL_FROM,to:[email],subject:'Verify your Sinfinity email',text:'Verify your email within 30 minutes: '+url.href}),signal:AbortSignal.timeout(10000)});
 },
 async consume(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return false;
 const result=await db.query("WITH consumed AS (UPDATE account_email_tokens SET used_at=now() WHERE digest=$1 AND used_at IS NULL AND expires_at>now() RETURNING subject_id) UPDATE account_credentials SET email_verified_at=COALESCE(email_verified_at,now()) WHERE subject_id IN (SELECT subject_id FROM consumed) RETURNING subject_id",[sessionDigest(token)]);
 return result.rows.length===1;
 }
 };
}
