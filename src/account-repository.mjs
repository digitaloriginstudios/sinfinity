import {hashPassword,verifyPassword,newSession,sessionDigest} from './security.mjs';
import {registrationFields,profileFields} from './account-validation.mjs';
export function accountRepository(db){
 return {
 async register(input){
 const {email,username,password}=registrationFields(input);
 const hash=await hashPassword(password);
 const result=await db.query(`WITH subject AS (INSERT INTO safety_subjects DEFAULT VALUES RETURNING id), credentials AS (INSERT INTO account_credentials(subject_id,email,password_hash) SELECT id,$1,$2 FROM subject RETURNING subject_id), profile AS (INSERT INTO creator_profiles(subject_id,username,display_name) SELECT subject_id,$3,$3 FROM credentials RETURNING subject_id,username) SELECT * FROM profile`,[email,hash,username]);
 return result.rows[0];
 },
 async authenticate(email,password,{requireVerifiedEmail=true}={}){
 if(typeof email!=='string'||email.length>254||typeof password!=='string'||Buffer.byteLength(password)>1024)return null;
 const verifiedClause=requireVerifiedEmail?' AND c.email_verified_at IS NOT NULL':'';
 const {rows}=await db.query('SELECT c.subject_id,c.password_hash FROM account_credentials c JOIN safety_subjects s ON s.id=c.subject_id WHERE c.email=$1 AND s.suspended_at IS NULL'+verifiedClause,[email.trim().toLowerCase()]);
 if(!rows[0]||!await verifyPassword(password,rows[0].password_hash))return null;
 const {token,digest}=newSession();
 await db.query("INSERT INTO security_sessions(digest,subject_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",[digest,rows[0].subject_id]);
 return {token};
 },
 async logout(token){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return;
 await db.query('UPDATE security_sessions SET revoked_at=now() WHERE digest=$1 AND revoked_at IS NULL',[sessionDigest(token)]);
 },
 async readProfile(authenticatedSubjectId){
 const {rows}=await db.query('SELECT username,display_name,bio,avatar_key FROM creator_profiles WHERE subject_id=$1',[authenticatedSubjectId]);return rows[0]??null;
 },
 async editProfile(authenticatedSubjectId,input){
 const {displayName,bio}=profileFields(input);
 const {rows}=await db.query('UPDATE creator_profiles SET display_name=$2,bio=$3,updated_at=now() WHERE subject_id=$1 RETURNING username,display_name,bio',[authenticatedSubjectId,displayName,bio]);return rows[0]??null;
 }
 };
}
