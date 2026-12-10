import { staffAuth, uuidPattern } from './staff-auth.mjs';
import { staffReports, reportStatuses, reportTransitions } from './staff-reports.mjs';
import { renderSiteHeader } from './site-header.mjs';
import { moderationStatistics } from './moderation-statistics.mjs';

const labels = {
  underage: 'Underage safety',
  nonconsensual: 'Non-consensual material',
  coercion: 'Coercion',
  harassment: 'Harassment',
  privacy: 'Privacy',
  other: 'Other',
  open: 'Open',
  reviewing: 'In review',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
  urgent: 'Urgent',
  standard: 'Standard',
};

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function date(value) {
  const iso = new Date(value).toISOString();
  return `<time datetime="${iso}">${iso.slice(0, 16).replace('T', ' ')} UTC</time>`;
}

function page(response, status, title, content, head = false) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Referrer-Policy', 'same-origin');
  response.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  response.end(head ? undefined : renderSiteHeader(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | Sinfinity staff</title>
  <link rel="stylesheet" href="/safety/theme.css">
  <link rel="stylesheet" href="/creator/home.css">
  <link rel="stylesheet" href="/safety/admin.css">
</head>
<body>
<a class="skip" href="#staff-main">Skip to content</a>
<!-- site-header -->
<main id="staff-main"><h1>${escapeHtml(title)}</h1>${content}</main>
</body>
</html>`, '/admin'));
  return true;
}

function redirect(response, location) {
  response.statusCode = 303;
  response.setHeader('Location', location);
  response.end();
  return true;
}

async function formInput(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString());
}

function verificationForm(message = '') {
  return `<section class="safety-panel staff-verification">
    <h2>Authenticator code</h2>
    ${message ? `<p role="alert">${escapeHtml(message)}</p>` : ''}
    <form method="post" action="/admin/verify">
      <label for="staff-code">Six-digit code</label>
      <input id="staff-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
      <button type="submit">Verify</button>
    </form>
  </section>`;
}

function queueUrl(filter, number) {
  return `/admin?status=${filter}&amp;page=${number}`;
}

function queueView(counts, queue, filter, number) {
  const tabs = ['active', ...reportStatuses].map(status =>
    `<a href="${queueUrl(status, 1)}"${status === filter ? ' aria-current="page"' : ''}>${labels[status] ?? 'Active'}</a>`,
  ).join('');
  const metrics = reportStatuses.map(status =>
    `<div class="safety-panel"><dt>${labels[status]}</dt><dd>${counts[status]}</dd></div>`,
  ).join('');
  const reports = queue.reports.map(report => `<li class="safety-panel staff-report">
    <div><a href="/admin/reports/${report.id}">${labels[report.category]}</a>
    <p class="muted">${date(report.createdAt)} · ${labels[report.status]}</p></div>
    <span class="staff-priority staff-priority--${report.priority}">${labels[report.priority]}</span>
  </li>`).join('');
  return `<dl class="staff-metrics">${metrics}</dl>
    <h2>Report queue</h2>
    <nav class="staff-filters" aria-label="Report status">${tabs}</nav>
    ${reports ? `<ul class="staff-list">${reports}</ul>` : '<p>No reports match this filter.</p>'}
    <nav class="staff-filters" aria-label="Queue pagination">
      ${number > 1 ? `<a href="${queueUrl(filter, number - 1)}">Previous page</a>` : ''}
      ${queue.hasNext && number < 10_000 ? `<a href="${queueUrl(filter, number + 1)}">Next page</a>` : ''}
    </nav>`;
}

function describeAction(action) {
  try {
    const entry = JSON.parse(action);
    if (Object.hasOwn(labels, entry.from) && Object.hasOwn(labels, entry.to) && typeof entry.reason === 'string') {
      return `${labels[entry.from]} → ${labels[entry.to]}: ${entry.reason}`;
    }
  } catch {
    // Older audit entries may contain a plain-text action.
  }
  return action;
}

function reportView(report, message = '', success = false) {
  const choices = (reportTransitions[report.status] ?? []).map(status =>
    `<option value="${status}">${labels[status]}</option>`,
  ).join('');
  const history = report.history.map(entry =>
    `<li class="safety-panel"><p>${escapeHtml(describeAction(entry.action))}</p>
      <p class="muted">${date(entry.createdAt)} · Staff ${escapeHtml(entry.actorId)}</p></li>`,
  ).join('');
  return `<p><a href="/admin">Back to report queue</a></p>
    ${message ? `<p role="${success ? 'status' : 'alert'}">${escapeHtml(message)}</p>` : ''}
    <section class="safety-panel">
      <h2>${labels[report.category]}</h2>
      <p>${labels[report.priority]} · ${labels[report.status]} · ${date(report.createdAt)}</p>
      ${choices ? `<form method="post" action="/admin/reports/${report.id}">
        <input type="hidden" name="from" value="${report.status}">
        <label for="decision">Update status</label>
        <select id="decision" name="to" required>${choices}</select>
        <label for="reason">Reason</label>
        <textarea id="reason" name="reason" maxlength="500" rows="4" required></textarea>
        <button type="submit">Record decision</button>
      </form>` : ''}
    </section>
    <h2>Audit history</h2>
    ${history ? `<ol class="staff-list">${history}</ol>` : '<p>No decisions have been recorded.</p>'}`;
}

export function adminInterface(db, env) {
  const origin = new URL(env.APP_URL);
  if (origin.protocol !== 'https:' || origin.username || origin.password) {
    throw new Error('The staff preview requires an HTTPS origin');
  }
  const auth = staffAuth(db, env.STAFF_TOTP_SECRETS);
  const reports = staffReports(db);

  return async function handleAdmin(request, response, route) {
    if (route !== '/admin' && !route.startsWith('/admin/')) return false;
    const head = request.method === 'HEAD';
    const id = route.startsWith('/admin/reports/') ? route.slice('/admin/reports/'.length) : '';
    const reportRoute = uuidPattern.test(id);
    const read = request.method === 'GET' || head;
    const write = request.method === 'POST';
    const validRoute = (read && (route === '/admin' || reportRoute)) ||
      (write && (route === '/admin/verify' || reportRoute));
    if (!validRoute) return page(response, 404, 'Staff page unavailable', '', head);
    if (write && request.headers.origin !== origin.origin) {
      return page(response, 403, 'Access denied', '', head);
    }

    try {
      const staff = await auth.identify(request.headers.cookie);
      if (!staff) return page(response, 403, 'Staff access required', '<p><a href="/login">Sign in</a> with an enrolled staff account.</p>', head);
      if (route === '/admin/verify') {
        const input = await formInput(request);
        const result = await auth.verify(staff, input?.get('code'));
        if (result === 'verified') return redirect(response, '/admin');
        const limited = result === 'limited';
        return page(response, limited ? 429 : 401, 'Verify staff access', verificationForm(
          limited ? 'Too many attempts. Try again in one minute.' : 'Enter a current code from your authenticator.',
        ));
      }
      if (!await auth.hasStepUp(staff)) {
        return page(response, read ? 200 : 403, 'Verify staff access', verificationForm(), head);
      }

      const query = new URL(request.url, origin).searchParams;
      if (route === '/admin') {
        const requestedStatus = query.get('status');
        const filter = reportStatuses.includes(requestedStatus) ? requestedStatus : 'active';
        const pageNumber = Number(query.get('page'));
        const number = Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 10_000 ? pageNumber : 1;
        const statuses = filter === 'active' ? ['open', 'reviewing'] : [filter];
        const [counts, queue] = await Promise.all([
          moderationStatistics(db, { role: 'moderator', authenticated: true, mfaVerified: true }),
          reports.queue(statuses, number),
        ]);
        return page(response, 200, 'Moderation dashboard', queueView(counts, queue, filter, number), head);
      }

      let report = await reports.detail(id);
      if (!report) return page(response, 404, 'Report unavailable', '<p><a href="/admin">Back to report queue</a></p>', head);
      if (write) {
        const input = await formInput(request);
        const result = await reports.changeStatus({
          id, from: input?.get('from'), to: input?.get('to'), reason: input?.get('reason'), staff,
        });
        if (result === 'updated') return redirect(response, `/admin/reports/${id}?saved=1`);
        if (result === 'conflict') report = await reports.detail(id) ?? report;
        return page(response, result === 'conflict' ? 409 : 400, 'Review report', reportView(
          report,
          result === 'conflict' ? 'The report or your staff session changed. Review the current status before trying again.' :
            'Choose a valid status and enter a reason of 1–500 characters.',
        ));
      }
      return page(response, 200, 'Review report', reportView(report, query.get('saved') === '1' ? 'Decision recorded.' : '', true), head);
    } catch {
      console.error('Staff moderation request failed');
      return page(response, 503, 'Staff dashboard unavailable', '<p>Try again later.</p>', head);
    }
  };
}
