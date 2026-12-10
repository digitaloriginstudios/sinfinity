import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import { adminInterface } from './src/admin.mjs';
import { connectDatabase } from './src/database.mjs';
import { previewAccounts } from './src/preview-accounts.mjs';
import { renderSiteHeader } from './src/site-header.mjs';

const interactivePages = new Set(['/report', '/verify-email']);
const previewAssets = new Map([
 ['/verify-email',['creator/verify-email.html','text/html; charset=utf-8']],
 ['/creator/accounts.js',['creator/accounts.js','text/javascript; charset=utf-8']],
]);
const assets=new Map([
 ['/privacy',['creator/privacy.html','text/html; charset=utf-8']],
 ['/account-safety',['creator/account-safety.html','text/html; charset=utf-8']],
 ['/guidelines',['creator/guidelines.html','text/html; charset=utf-8']],
 ['/report',['creator/report.html','text/html; charset=utf-8']],
 ['/register',['creator/register.html','text/html; charset=utf-8']],
 ['/login',['creator/login.html','text/html; charset=utf-8']],
 ['/profile',['creator/profile.html','text/html; charset=utf-8']],
 ['/videos',['creator/videos.html','text/html; charset=utf-8']],
 ['/creator-portal',['creator/creator-portal.html','text/html; charset=utf-8']],
 ['/live-cams',['creator/live-cams.html','text/html; charset=utf-8']],
 ['/creator/live-cams.css',['creator/live-cams.css','text/css; charset=utf-8']],
 ['/creator/live-cams.js',['creator/live-cams.js','text/javascript; charset=utf-8']],
 ['/creator/live-portraits.webp',['creator/live-portraits.webp','image/webp']],
 ['/image-hub',['creator/image-hub.html','text/html; charset=utf-8']],
 ['/legal-and-safety',['creator/legal-and-safety.html','text/html; charset=utf-8']],
 ['/account',['creator/account.html','text/html; charset=utf-8']],
 ['/safety/avatar.svg',['safety/avatar.svg','image/svg+xml']],
 ['/index.html',['creator/index.html','text/html; charset=utf-8']],
 ['/',['creator/index.html','text/html; charset=utf-8']],
 ['/creator/index.html',['creator/index.html','text/html; charset=utf-8']],
 ['/home.css',['creator/home.css','text/css; charset=utf-8']],
 ['/creator/home.css',['creator/home.css','text/css; charset=utf-8']],
 ['/creator/sinfinity-logo.webp',['creator/sinfinity-logo.webp','image/webp']],
 ['/creator/sinfinity-hero.png',['creator/sinfinity-hero.png','image/png']],
 ['/safety/theme.css',['safety/theme.css','text/css; charset=utf-8']],
 ['/safety/admin.css',['safety/admin.css','text/css; charset=utf-8']],
 ['/safety/shield.svg',['safety/shield.svg','image/svg+xml']]
]);
export function createServer({ accounts, admin } = {}){return http.createServer(async(req,res)=>{
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 res.setHeader('Content-Type','application/json');
 if(req.method==='GET'&&req.url==='/health'){res.end(JSON.stringify({status:'ok',publicLaunch:false}));return;}
 const pathname=(req.url||'/').split('?')[0];
 const route=pathname==='/'?'/':pathname.replace(/\/+$/,'');
 if (admin && await admin(req,res,route)) return;
 if (accounts && await accounts(req,res,route)) return;
 const interactive = accounts && interactivePages.has(route);
 if (route === '/live-cams') {
   res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; img-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 }
 if (interactive) {
   res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; img-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
 }
 const asset=assets.get(route) ?? (accounts && previewAssets.get(route));
 if((req.method==='GET'||req.method==='HEAD')&&asset){
   try {
     const [filename, contentType] = asset;
     let body = await readFile(new URL('./public/' + filename, import.meta.url));
     res.setHeader('Content-Type', contentType);
     if (contentType.startsWith('text/html')) {
       body = renderSiteHeader(body.toString(), route);
       if (interactive) body = body.replace('</body>', '<script src="/creator/accounts.js" defer></script></body>');
     }
     res.end(req.method === 'HEAD' ? undefined : body);
     return;
   } catch {
     res.statusCode = 503;
     res.end(JSON.stringify({ error: 'Preview unavailable' }));
     return;
   }
 }
 if(/^(\/api(?:\/|$)|\/db(?:\/|$)|\/admin(?:\/|$)|\/safety\/moderation\.html$)/.test(route)){res.statusCode=403;res.end(JSON.stringify({error:'Access denied'}));return;}
 res.statusCode=404;
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(req.method === 'HEAD' ? undefined : renderSiteHeader(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page not found | Sinfinity</title>
  <link rel="stylesheet" href="/safety/theme.css">
  <link rel="stylesheet" href="/creator/home.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<!-- site-header -->
<main id="main"><h1>Page not found</h1><p>This page is not available.</p><a href="/">Return to homepage</a></main>
</body>
</html>`, route));
});}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const env = process.env;
 try {
   const accountEnabled = env.ENABLE_ACCOUNT_PREVIEW === '1';
   const staffEnabled = env.ENABLE_STAFF_PREVIEW === '1';
   if (staffEnabled && !accountEnabled) throw new Error('Staff sign-in requires the account service');
   const db = accountEnabled ? await connectDatabase(env) : null;
   const accounts = db ? previewAccounts(db, env) : undefined;
   const admin = staffEnabled ? adminInterface(db, env) : undefined;
   const server = createServer({ accounts, admin });
   if (db) server.once('close', () => void db.end());
   server.listen(Number(env.PORT || 3000), '0.0.0.0');
 } catch {
   console.error('Unable to start Sinfinity with the configured account preview.');
   process.exit(1);
 }
}
