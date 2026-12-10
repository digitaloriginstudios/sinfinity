const http = require('node:http');
const port = Number(process.env.PORT || 10000);
const server = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/health') {
    res.writeHead(200, {'Content-Type': 'application/json'});
    return res.end(JSON.stringify({status: 'ok', mode: 'placeholder'}));
  }
  res.writeHead(path === '/' ? 200 : 404, {'Content-Type': 'text/plain; charset=utf-8'});
  res.end(path === '/' ? 'Sinfinity — application setup in progress.' : 'Not found');
});
server.listen(port, '0.0.0.0', () => console.log(`Listening on port ${port}`));
