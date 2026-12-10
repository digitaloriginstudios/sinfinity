import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const assets=new Map([
 ['/privacy',['creator/privacy.html','text/html; charset=utf-8']],
 ['/account-safety',['creator/account-safety.html','text/html; charset=utf-8']],
 ['/guidelines',['creator/guidelines.html','text/html; charset=utf-8']],
 ['/report',['creator/report.html','text/html; charset=utf-8']],
 ['/register',['creator/register.html','text/html; charset=utf-8']],
 ['/login',['creator/login.html','text/html; charset=utf-8']],
 ['/profile',['creator/profile.html','text/html; charset=utf-8']],
 ['/videos',['creator/videos.html','text/html; charset=utf-8']],
 ['/safety/avatar.svg',['safety/avatar.svg','image/svg+xml']],
 ['/',['creator/index.html','text/html; charset=utf-8']],
 ['/creator/index.html',['creator/index.html','text/html; charset=utf-8']],
 ['/home.css',['creator/home.css','text/css; charset=utf-8']],
 ['/creator/home.css',['creator/home.css','text/css; charset=utf-8']],
 ['/safety/theme.css',['safety/theme.css','text/css; charset=utf-8']],
 ['/safety/shield.svg',['safety/shield.svg','image/svg+xml']]
]);
export function createServer(){return http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 res.setHeader('Content-Type','application/json');
 if(req.method==='GET'&&req.url==='/health'){res.end(JSON.stringify({status:'ok',publicLaunch:false}));return;}
 const asset=assets.get(req.url);
 if((req.method==='GET'||req.method==='HEAD')&&asset){
 try{const body=await readFile(new URL('./public/'+asset[0],import.meta.url));res.setHeader('Content-Type',asset[1]);res.end(req.method==='HEAD'?undefined:body);return;}catch{res.statusCode=503;res.end(JSON.stringify({error:'Preview unavailable'}));return;}
 }
 res.statusCode=403;res.end(JSON.stringify({error:'Service unavailable pending safety review'}));
});}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)createServer().listen(Number(process.env.PORT||3000),'0.0.0.0');
