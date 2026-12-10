import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adminInterface } from '../src/admin.mjs';
import { createServer } from '../server.mjs';
import { sessionDigest } from '../src/security.mjs';

test('moderation data requires an enrolled account and staff verification', async () => {
  const enrolledId = '102a9e28-30b3-4b50-a461-46a726277e22';
  const ordinaryId = '981b0663-7b91-43da-b5e5-f72a21ccfb5d';
  const enrolledToken = 'a'.repeat(64);
  const ordinaryToken = 'b'.repeat(64);
  const accountBySession = new Map([
    [sessionDigest(enrolledToken), enrolledId],
    [sessionDigest(ordinaryToken), ordinaryId],
  ]);
  const db = {
    async query(sql, values) {
      if (sql.includes('FROM security_sessions s')) {
        return { rows: [{ subjectId: accountBySession.get(values[0]), expiresAt: new Date(Date.now() + 60_000) }] };
      }
      if (sql.includes('FROM staff_mfa')) return { rows: [] };
      assert.fail('Access checks must run before reading moderation data');
    },
  };
  const admin = adminInterface(db, {
    APP_URL: 'https://sinfinity.example.test',
    STAFF_TOTP_SECRETS: JSON.stringify({ [enrolledId]: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ' }),
  });
  const server = createServer({ admin });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    assert.equal((await fetch(base + '/admin')).status, 403);
    const cookie = token => ({ Cookie: '__Host-sinfinity-session=' + token });
    assert.equal((await fetch(base + '/admin', { headers: cookie(ordinaryToken) })).status, 403);
    const gated = await fetch(base + '/admin', { headers: cookie(enrolledToken) });
    assert.equal(gated.status, 200);
    const html = await gated.text();
    assert.match(html, /Authenticator code/);
    assert.doesNotMatch(html, /Report queue/);
    assert.equal((await fetch(base + '/admin/verify', {
      method: 'POST',
      headers: { ...cookie(enrolledToken), Origin: 'https://other.example.test' },
      body: new URLSearchParams({ code: '123456' }),
    })).status, 403);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
