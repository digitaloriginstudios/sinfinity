export async function connectDatabase(env=process.env){
 if(!env.DATABASE_URL)throw new Error('Database configuration missing');
 const {Pool}=await import('pg');
 const pool=new Pool({connectionString:env.DATABASE_URL,max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});
 try{await pool.query('SELECT 1');return pool;}catch(error){await pool.end();throw error;}
}
