const action = location.pathname.replace(/^\/|\/$/g, '');
const fieldset = document.querySelector('fieldset');
const status = document.querySelector('[role="status"]');
const token = action === 'verify-email' ? location.hash.slice(1) : '';
const submit = fieldset.querySelector('button');

if (action === 'verify-email') history.replaceState(null, '', location.pathname);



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
  if (action === 'report') status.textContent = 'Choose a category to submit a test report. Use test data only.';
  fieldset.disabled = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const input = action === 'verify-email' ? { token } : Object.fromEntries(new FormData(form));
    submit.disabled = true;
    try {
      const success = await send(action, input);
      if (success) form.reset();
      if (success && action === 'verify-email') form.hidden = true;
    } catch {
      status.textContent = 'Unable to connect. Try again.';
    } finally {
      submit.disabled = false;
    }
  });
}
