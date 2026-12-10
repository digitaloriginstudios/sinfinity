import { accountRepository } from './account-repository.mjs';
import { registrationFields } from './account-validation.mjs';
import { emailVerification } from './email-verification.mjs';
import { classifyReport } from './moderation.mjs';
import { verifyPassword } from './security.mjs';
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
  const emails = new Set((env.PREVIEW_TEST_EMAILS || '').toLowerCase().split(',').map(email => email.trim()).filter(Boolean));
  if (origin.protocol !== 'https:' || origin.username || origin.password ||
      !emails.size || !env.EMAIL_FROM || !env.RESEND_API_KEY) {
    throw new Error('Restricted account preview configuration is incomplete');
  }

  const accounts = accountRepository(db);
  const verification = emailVerification(db, env, send);
  const validateSession = databaseSessionValidator(db);
  const loginAttempts = new Map();

  function allowLoginAttempt(email) {
    const now = Date.now();
    let window = loginAttempts.get(email);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + 60_000 };
      loginAttempts.set(email, window);
    }
    if (window.count >= 5) return false;
    window.count++;
    return true;
  }

  async function register(input) {
    const fields = registrationFields(input);
    if (!emails.has(fields.email)) return [403, 'This preview is invitation only.'];

    let account;
    try {
      account = await accounts.register(fields);
    } catch (error) {
      if (error.code !== '23505') throw error;
      const { rows } = await db.query(
        'SELECT c.subject_id, c.password_hash FROM account_credentials c JOIN creator_profiles p USING (subject_id) JOIN safety_subjects s ON s.id=c.subject_id WHERE c.email=$1 AND p.username=$2 AND c.email_verified_at IS NULL AND s.suspended_at IS NULL',
        [fields.email, fields.username],
      );
      account = rows[0];
      if (!account || !await verifyPassword(fields.password, account.password_hash)) {
        return [409, 'Registration is unavailable with those details.'];
      }
    }

    try {
      const issued = await verification.issue(account.subject_id, fields.email, { throttle: true });
      if (issued === false) return [429, 'Wait one minute before requesting another email.'];
    } catch {
      return [503, 'Email delivery is unavailable. Retry with the same details.'];
    }
    return [200, 'Check your inbox for the verification link.'];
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
        if (emails.has(email) && !allowLoginAttempt(email)) {
          return reply(429, 'Too many sign-in attempts. Try again in one minute.');
        }
        const session = emails.has(email) ? await accounts.authenticate(email, input.password) : null;
        if (!session) return reply(401, 'Sign-in failed. Check your email, password, and verification status.');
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
      await db.query(
        'INSERT INTO moderation_reports (reporter_id,category,status) VALUES ($1,$2,$3)',
        [session.subjectId, report.category, report.status],
      );
      return reply(201, 'Test report submitted.');
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) {
        return reply(400, 'Check the submitted details and try again.');
      }
      return reply(503, 'This operation is temporarily unavailable.');
    }
  };
}
