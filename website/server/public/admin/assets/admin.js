// Small helpers. Everything in the dashboard also works without them.
const $ = (s, from = document) => from.querySelector(s);

const button = $('.menu-button');
button?.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
});

// "Why was it lost?" only for "Lost".
for (const select of document.querySelectorAll('[data-shows]')) {
  const box = $('[data-when]', select.form);
  const show = () => box.toggleAttribute('data-off', select.value !== box.dataset.when);
  select.addEventListener('change', show);
  show();
}

const items = $('[data-items] tbody');
const more = $('[data-add-item]');
if (items && more) {
  more.hidden = false;
  more.addEventListener('click', () => {
    const n = items.rows.length;
    if (n >= 40) return;
    const row = items.rows[n - 1].cloneNode(true);
    for (const el of row.querySelectorAll('input, select')) {
      el.name = el.name.replace(/\[\d+\]/, `[${n}]`);
      el.setAttribute('aria-label', el.getAttribute('aria-label').replace(/\d+$/, n + 1));
      if (el.type === 'checkbox') el.checked = false;
      else if (el.tagName === 'INPUT') el.value = el.name.startsWith('quantity') ? '1' : '';
    }
    items.append(row);
    $('input', row).focus();
  });
}

const copy = $('[data-copy-button]');
if (copy && navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    await navigator.clipboard.writeText($('[data-copy]').value);
    copy.textContent = 'Copied';
  });
}

$('[data-print]')?.addEventListener('click', () => print());

// The same form is not sent twice by a double click.
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.dataset.sent && Date.now() - Number(form.dataset.sent) < 4000) e.preventDefault();
  else form.dataset.sent = String(Date.now());
});
