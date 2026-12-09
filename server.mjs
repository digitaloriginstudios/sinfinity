import http from 'node:http';
const server=http.createServer((req,res)=>{
res.setHeader('Cache-Control','no-store');
res.setHeader('X-Content-Type-Options','nosniff');
res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
res.setHeader('Content-Type','application/json');
if(req.method==='GET' && req.url==='/health'){res.end(JSON.stringify({status:'ok',publicLaunch:false}));return;}
res.statusCode=403;res.end(JSON.stringify({error:'Service unavailable pending safety review'}));
});
server.listen(Number(process.env.PORT||3000),'0.0.0.0');
