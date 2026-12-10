import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';
import { previewAccounts } from '../src/preview-accounts.mjs';

test('creator pages share the header and keep the correct section active', async () => {
  const configuredOrigin = 'https://sinfinity.example.test';
  const server = createServer({ accounts: previewAccounts({}, { APP_URL: configuredOrigin }) });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const routes = [
    ['/', '/'],
    ['/index.html', '/'],
    ['/creator/index.html', '/'],
    ['/videos', '/videos'],
    ['/creator-portal', '/creator-portal'],
    ['/live-cams', '/live-cams'],
    ['/image-hub', '/image-hub'],
    ['/legal-and-safety', '/legal-and-safety'],
    ['/account', '/account'],
    ['/privacy', '/legal-and-safety'],
    ['/account-safety', '/legal-and-safety'],
    ['/guidelines', '/legal-and-safety'],
    ['/report', '/legal-and-safety'],
    ['/profile', '/account'],
    ['/register', '/account'],
    ['/login', '/account'],
    ['/verify-email', '/account'],
    ['/missing', null],
  ];
  const destinations = [
    '/', '/videos', '/creator-portal', '/live-cams',
    '/image-hub', '/legal-and-safety', '/account',
  ];

  try {
    for (const [route, current] of routes) {
      const response = await fetch(origin + route);
      assert.equal(response.status, route === '/missing' ? 404 : 200, route);
      const html = await response.text();
      const headers = [...html.matchAll(/<header\b[^>]*>([\s\S]*?)<\/header>/g)];
      assert.equal(headers.length, 1, route);
      assert.match(html, /Skip to content/, route);
      const header = headers[0][1];
      const navs = [...header.matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/g)];
      assert.equal(navs.length, 2, route);
      assert.match(header, /aria-label="Main navigation"/, route);
      assert.match(header, /aria-label="Home menu"/, route);
      for (const nav of navs) {
        const links = [...nav[1].matchAll(/href="([^"]+)"(?: aria-current="([^"]+)")?/g)];
        assert.deepEqual(links.map(link => link[1]), destinations, route);
        assert.deepEqual(
          links.filter(link => link[2]).map(link => [link[1], link[2]]),
          current ? [[current, route === current || current === '/' ? 'page' : 'location']] : [],
          route,
        );
      }
      if (route === '/') {
        for (const marker of ['lang="en"', 'id="main"', 'Explicit sexual content', 'Public access remains disabled']) {
          assert.ok(html.includes(marker), marker);
        }
      }
    }

    const response = await fetch(origin + '/login', { method: 'POST' });
    assert.equal(response.status, 403);
    assert.match(await response.text(), /href="\/account" aria-current="location"/);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
