export function accountSafetyRepository(db){
 return {
 async block(owner,target){
 if(!owner||!target||owner===target)throw new TypeError('Invalid block');
 await db.query('INSERT INTO safety_blocks(blocker_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[owner,target]);
 },
 async blocked(owner,target){
 if(!owner||!target)return true;
 const {rows}=await db.query('SELECT EXISTS(SELECT 1 FROM safety_blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)) AS blocked',[owner,target]);
 return rows[0]?.blocked!==false;
 },
 async requestPrivacy(owner,kind){
 if(!owner||!['export','deletion'].includes(kind))throw new TypeError('Invalid privacy request');
 const {rows}=await db.query('INSERT INTO privacy_requests(subject_id,kind) VALUES($1,$2) RETURNING id,status',[owner,kind]);return rows[0];
 }
 };
}
