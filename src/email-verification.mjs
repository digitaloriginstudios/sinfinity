import {newSession,sessionDigest} from './security.mjs';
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
 const response=await send('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.EMAIL_FROM,to:[email],subject:'Verify your Sinfinity email',text:'Verify your email within 30 minutes: '+url.href}),signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Email delivery unavailable');
 },
 async consume(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return false;
 const result=await db.query("WITH consumed AS (UPDATE account_email_tokens SET used_at=now() WHERE digest=$1 AND used_at IS NULL AND expires_at>now() RETURNING subject_id) UPDATE account_credentials SET email_verified_at=COALESCE(email_verified_at,now()) WHERE subject_id IN (SELECT subject_id FROM consumed) RETURNING subject_id",[sessionDigest(token)]);
 return result.rows.length===1;
 }
 };
}
