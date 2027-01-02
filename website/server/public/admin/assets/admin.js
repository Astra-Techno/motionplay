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

// Search: while somebody types, the length is counted and the two examples show the words. The server counts again.
const letters = (text) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return globalThis.Intl?.Segmenter
    ? [...new Intl.Segmenter('ta').segment(t)].length
    : (t.match(/\P{M}\p{M}*/gu) ?? []).length;
};
for (const field of document.querySelectorAll('[data-range]')) {
  const [from, to, least, most] = field.dataset.range.split(' ').map(Number);
  const out = $('output', field.closest('.counted'));
  const show = () => {
    const words = field.value.trim() || field.dataset.own;
    const n = letters(words);
    out.textContent = field.value.trim()
      ? `${n} letters. ${from} to ${to} is good, ${least} to ${most} is possible.`
      : 'The website\u2019s own words will stand there.';
    out.classList.toggle('out', n < from || n > to);
    for (const e of document.querySelectorAll(`[data-echo="${field.name}"]`)) e.textContent = words;
  };
  field.addEventListener('input', show);
  show();
}
for (const picture of document.querySelectorAll('[data-pictures]')) {
  const all = JSON.parse(picture.dataset.pictures);
  const select = document.getElementsByName(picture.dataset.of)[0];
  select.addEventListener('change', () => (picture.src = all[select.value] ?? picture.src));
}

// On a phone the tabs are wider than the screen: the open one is brought into sight.
$('.tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });

// The same form is not sent twice by a double click.
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.dataset.sent && Date.now() - Number(form.dataset.sent) < 4000) e.preventDefault();
  else form.dataset.sent = String(Date.now());
});
