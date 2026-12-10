const action = location.pathname.replace(/^\/|\/$/g, '');
const fieldset = document.querySelector('fieldset');
const status = document.querySelector('[role="status"]');
const token = action === 'verify-email' ? location.hash.slice(1) : '';
const submit = fieldset.querySelector('button');

if (action === 'verify-email') history.replaceState(null, '', location.pathname);

const instructions = {
  register: 'Create an account with your email, username, and password.',
  login: 'Sign in with your email and password.',
  report: 'Choose a category to submit a test report. Use test data only.',
};

async function send(operation, input) {
  const response = await fetch('/api/auth/' + operation, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const { message } = await response.json();
  status.textContent = message;
  return response.ok;
}

if (action === 'verify-email' && !/^[a-f0-9]{64}$/.test(token)) {
  status.textContent = 'Open the link from your verification email.';
} else {
  const form = document.createElement('form');
  fieldset.before(form);
  form.append(fieldset);
  submit.type = 'submit';
  if (action === 'report') fieldset.querySelector('textarea').closest('p').remove();
  if (instructions[action]) status.textContent = instructions[action];
  if (action === 'login' && new URLSearchParams(location.search).get('registered') === '1') {
    status.textContent = 'Account created. Sign in with your email and password.';
    history.replaceState(null, '', location.pathname);
  }
  fieldset.disabled = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const input = action === 'verify-email' ? { token } : Object.fromEntries(new FormData(form));
    submit.disabled = true;
    try {
      const success = await send(action, input);
      if (success) form.reset();
      if (success && action === 'register') {
        location.assign('/login?registered=1');
        return;
      }
      if (success && action === 'verify-email') form.hidden = true;
    } catch {
      status.textContent = 'Unable to connect. Try again.';
    } finally {
      submit.disabled = false;
    }
  });
}

if (action === 'login') {
  const logout = document.createElement('button');
  logout.type = 'button';
  logout.textContent = 'Sign out';
  fieldset.closest('form').after(logout);
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try {
      await send('logout', {});
    } catch {
      status.textContent = 'Unable to connect. Try again.';
    } finally {
      logout.disabled = false;
    }
  });
}
