import {canReview} from './moderation.mjs';
export async function moderationStatistics(db,actor){
 if(!canReview(actor)||actor.mfaVerified!==true)throw new Error('Forbidden');
 const {rows}=await db.query("SELECT status, count(*)::int AS count FROM moderation_reports GROUP BY status");
 const counts={open:0,reviewing:0,resolved:0,dismissed:0};
 for(const row of rows){if(Object.hasOwn(counts,row.status)&&Number.isSafeInteger(row.count)&&row.count>=0)counts[row.status]=row.count;}
 return counts;
}
