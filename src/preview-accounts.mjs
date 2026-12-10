import { readFile } from 'node:fs/promises';
import { accountRepository } from './account-repository.mjs';
import { emailVerification } from './email-verification.mjs';
import { classifyReport } from './moderation.mjs';
import { databaseSessionValidator } from './session-repository.mjs';
import { renderSiteHeader } from './site-header.mjs';

const cookieName = '__Host-sinfinity-session';
const cookieAttributes = 'Path=/; HttpOnly; Secure; SameSite=Strict';
const actions = new Set(['register', 'verify-email', 'login', 'logout', 'report']);

async function readInput(request, form) {
  const expected = form ? 'application/x-www-form-urlencoded' : 'application/json';
  if (request.headers['content-type']?.split(';')[0] !== expected) {
    throw new TypeError('Unsupported request format');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) throw new TypeError('Request too large');
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks).toString();
  const input = form ? Object.fromEntries(new URLSearchParams(body)) : JSON.parse(body);
  if (!input || Array.isArray(input) || typeof input !== 'object') {
    throw new TypeError('Expected an object');
  }
  return input;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

async function accountPage(response, page, { status = 200, message = '', input = {}, profile, head = false } = {}) {
  const template = await readFile(new URL('../public/creator/' + page + '.html', import.meta.url), 'utf8');
  const role = status >= 400 ? 'alert' : 'status';
  let html = template
    .replace(/<p class="account-message" role="status">[^<]*<\/p>/, () =>
      '<p class="account-message" role="' + role + '">' + escapeHtml(message) + '</p>')
    .replace('<fieldset disabled>', '<fieldset>')
    .replace(/(name="(email|username)" value=")"/g, (_, prefix, field) =>
      prefix + escapeHtml(String(input[field] ?? '').slice(0, 254)) + '"');

  if (profile) {
    html = html.replace(/<section class="account-card"[^>]*>.*?<\/section>/s, () =>
      '<section class="account-card" aria-labelledby="account-title">' +
      '<h1 id="account-title">You’re signed in</h1>' +
      '<p class="account-message">Signed in as <strong>' + escapeHtml(profile.username) + '</strong>.</p>' +
      '<p><a href="/">Back to Sinfinity</a></p>' +
      '<form method="post" action="/logout"><button class="account-submit" type="submit">Sign out</button></form></section>');
  }
  response.statusCode = status;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  response.end(head ? undefined : renderSiteHeader(html, '/' + page));
  return true;
}

function redirect(response, location) {
  response.statusCode = 303;
  response.setHeader('Location', location);
  response.end();
  return true;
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
    const page = route.slice(1);
    const form = page === 'register' || page === 'login' || (page === 'logout' && request.method === 'POST');
    const action = form ? page : route.slice('/api/auth/'.length);
    if (!form && (!route.startsWith('/api/auth/') || !actions.has(action))) return false;

    const token = request.headers.cookie?.match(/(?:^|;\s*)__Host-sinfinity-session=([a-f0-9]{64})(?:;|$)/)?.[1];
    let input = {};
    async function reply(status, message) {
      if (form) {
        if (status < 400) {
          if (action === 'register') return redirect(response, '/login?registered=1');
          if (action === 'logout') return redirect(response, '/login?signedout=1');
          return redirect(response, '/login');
        }
        return accountPage(response, action === 'register' ? 'register' : 'login', { status, message, input });
      }
      response.statusCode = status;
      response.end(JSON.stringify({ message }));
      return true;
    }

    try {
      if (form && (request.method === 'GET' || request.method === 'HEAD')) {
        const session = token ? await validateSession(token) : null;
        const profile = session ? await accounts.readProfile(session.subjectId) : null;
        const params = new URL(request.url, origin).searchParams;
        const message = params.get('registered') === '1' ? 'Account created. Sign in with your email and password.'
          : params.get('signedout') === '1' ? 'You’re signed out.' : '';
        return await accountPage(response, page, { profile, message, head: request.method === 'HEAD' });
      }
      if (request.method !== 'POST' || request.headers.origin !== origin.origin) {
        return await reply(403, 'Open the account page on Sinfinity and try again.');
      }
      input = await readInput(request, form);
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
        return reply(400, action === 'register' ? 'Enter a valid email, a username with 3–30 letters, numbers, or underscores, and a password of at least 12 characters.' : 'Check the submitted details and try again.');
      }
      return reply(503, 'This operation is temporarily unavailable.');
    }
  };
}
