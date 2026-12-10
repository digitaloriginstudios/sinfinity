// Diagnostic-only connectivity; credentials are never returned or logged.
export async function checkPrivateStorage(client,bucket){
 if(typeof bucket!=='string'||!bucket.trim())throw new Error('Storage configuration missing');
 try{await client.headBucket({Bucket:bucket});return {reachable:true};}catch{return {reachable:false};}
}
