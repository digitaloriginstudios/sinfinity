import {validateSession} from './session-policy.mjs';
export function databaseSessionValidator(db){
 return (token,now=Date.now())=>validateSession(token,async digest=>{
 const result=await db.query('SELECT s.subject_id AS "subjectId", s.expires_at AS "expiresAt", s.revoked_at AS "revokedAt", u.suspended_at AS "suspendedAt" FROM security_sessions s JOIN safety_subjects u ON u.id=s.subject_id WHERE s.digest=$1',[digest]);
 return result.rows[0]??null;
 },now);
}
