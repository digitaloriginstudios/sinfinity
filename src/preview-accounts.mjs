import { accountRepository } from './account-repository.mjs';
import { emailVerification } from './email-verification.mjs';
import { classifyReport } from './moderation.mjs';
import { databaseSessionValidator } from './session-repository.mjs';

const cookieName = '__Host-sinfinity-session';
const cookieAttributes = 'Path=/; HttpOnly; Secure; SameSite=Strict';
const actions = new Set(['register', 'verify-email', 'login', 'logout', 'report']);

async function readInput(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new TypeError('Expected JSON');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) throw new TypeError('Request too large');
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks));
  if (!input || Array.isArray(input) || typeof input !== 'object') {
    throw new TypeError('Expected an object');
  }
  return input;
}

export function previewAccounts(db, env, send) {
  const origin = new URL(env.APP_URL);
  if (origin.protocol !== 'https:' || origin.username || origin.password) {
    throw new Error('The account preview requires an HTTPS origin');
  }

  const accounts = accountRepository(db);
  const verification = emailVerification(db, env, send);
  const validateSession = databaseSessionValidator(db);
  const loginAttempts = new Map();
  let windowEnds = 0;
  let registrations = 0;
  let logins = 0;

  function resetWindow() {
    const now = Date.now();
    if (now < windowEnds) return;
    windowEnds = now + 60_000;
    registrations = 0;
    logins = 0;
    loginAttempts.clear();
  }

  async function register(input) {
    resetWindow();
    if (registrations >= 20) return [429, 'Registration is busy. Try again in one minute.'];
    registrations++;
    try {
      await accounts.register(input);
      return [201, 'Account created. Sign in with your email and password.'];
    } catch (error) {
      if (error.code !== '23505') throw error;
      return [409, 'An account already uses those details. Try signing in or choose a different username.'];
    }
  }

  return async function handle(request, response, route) {
    const action = route.slice('/api/auth/'.length);
    if (!route.startsWith('/api/auth/') || !actions.has(action)) return false;

    function reply(status, message) {
      response.statusCode = status;
      response.end(JSON.stringify({ message }));
      return true;
    }

    if (request.method !== 'POST' || request.headers.origin !== origin.origin) {
      return reply(403, 'Access denied.');
    }

    const token = request.headers.cookie?.match(/(?:^|;\s*)__Host-sinfinity-session=([a-f0-9]{64})(?:;|$)/)?.[1];
    try {
      const input = await readInput(request);
      if (action === 'register') return reply(...await register(input));
      if (action === 'verify-email') {
        return await verification.consume(input.token)
          ? reply(200, 'Email verified. You can now sign in.')
          : reply(400, 'This verification link is invalid, expired, or already used.');
      }
      if (action === 'login') {
        const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
        if (email.length > 254 || !email) return reply(401, 'Check your email and password.');
        resetWindow();
        const attempts = loginAttempts.get(email) ?? 0;
        if (attempts >= 5 || logins >= 300) {
          return reply(429, 'Too many sign-in attempts. Try again in one minute.');
        }
        logins++;
        loginAttempts.set(email, attempts + 1);
        const session = await accounts.authenticate(email, input.password, { requireVerifiedEmail: false });
        if (!session) return reply(401, 'Check your email and password.');
        loginAttempts.delete(email);
        response.setHeader('Set-Cookie', `${cookieName}=${session.token}; ${cookieAttributes}; Max-Age=43200`);
        return reply(200, 'Signed in.');
      }
      if (action === 'logout') {
        await accounts.logout(token);
        response.setHeader('Set-Cookie', `${cookieName}=; ${cookieAttributes}; Max-Age=0`);
        return reply(200, 'Signed out.');
      }

      const session = await validateSession(token);
      if (!session) return reply(401, 'Sign in before submitting a test report.');
      const report = classifyReport(input.category);
      const result = await db.query(
        'INSERT INTO moderation_reports (reporter_id,category,status) SELECT subject_id,$2,$3 FROM account_credentials WHERE subject_id=$1 AND email_verified_at IS NOT NULL RETURNING id',
        [session.subjectId, report.category, report.status],
      );
      if (result.rowCount !== 1) return reply(403, 'Test reporting requires a verified email.');
      return reply(201, 'Test report submitted.');
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) {
        return reply(400, 'Check the submitted details and try again.');
      }
      return reply(503, 'This operation is temporarily unavailable.');
    }
  };
}
