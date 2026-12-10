export async function readPrivacy(db,subjectId){
 const {rows}=await db.query('SELECT discoverable,allow_contact AS "allowContact" FROM privacy_preferences WHERE subject_id=$1',[subjectId]);
 return rows[0]??{discoverable:false,allowContact:false};
}
export async function writePrivacy(db,authenticatedSubjectId,input){
 if(!authenticatedSubjectId||typeof input?.discoverable!=='boolean'||typeof input?.allowContact!=='boolean')throw new TypeError('Invalid preferences');
 const {rows}=await db.query('INSERT INTO privacy_preferences(subject_id,discoverable,allow_contact) VALUES($1,$2,$3) ON CONFLICT(subject_id) DO UPDATE SET discoverable=EXCLUDED.discoverable,allow_contact=EXCLUDED.allow_contact,updated_at=now() RETURNING discoverable,allow_contact AS "allowContact"',[authenticatedSubjectId,input.discoverable,input.allowContact]);
 return rows[0];
}
