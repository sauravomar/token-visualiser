import { groupTokens, buildRanks, mergeSteps, decodeOrNull } from './tokens.js';

const MAX_SHOWN = 3000;
const $ = (id) => document.getElementById(id);
const number = (n) => n.toLocaleString('en');
const plural = (n, word) => `${number(n)} ${word}${n === 1 ? '' : 's'}`;

const samples = {
  english: 'Strawberry has three r’s, but a model never sees the letters. It sees tokens, and rare words like antidisestablishmentarianism get chopped up.',
  hindi: 'नमस्ते दुनिया! भाषा मॉडल शब्द नहीं, टोकन पढ़ते हैं।',
  code: 'def greet(name):\n    if not name:\n        return "Hello, stranger"\n    return f"Hello, {name}!"',
  emoji: 'Launch day 🚀🎉 The whole family 👩‍👩‍👧‍👦 is here 🫶🏽',
  numbers: '7 42 365 2026 10000 3.14159265 1,234,567 +91 98765',
};

const loaded = new Map();
function loadEncoding(name) {
  if (!loaded.has(name)) {
    const promise = import(`./encodings/${name}.js`);
    promise.catch(() => loaded.delete(name));
    loaded.set(name, promise);
  }
  return loaded.get(name);
}
const rankCache = new Map();

let current = null; // { name, vocab, ids, tokens }
let selected = null;
let run = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');

// Makes spaces, line breaks and invisible characters visible.
const marks = {
  ' ': '·', '\n': '↵', '\t': '⇥', '\r': '␍', '\u00A0': 'NBSP',
  '\u200B': 'ZWSP', '\u200C': 'ZWNJ', '\u200D': 'ZWJ', '\uFE0F': 'VS16', '\uFEFF': 'BOM',
};
const invisible = /([ \n\t\r\u00A0\u200B-\u200D\uFE0F\uFEFF])/;
const visible = (text) => text.split(invisible).filter(Boolean)
  .map((part) => (marks[part] ? el('i', { textContent: marks[part] }) : part));
const visibleText = (text) => text.split(invisible).map((part) => marks[part] ?? part).join('');
const colour = (index) => `var(--t${index % 5})`;

function tokenButton(token) {
  const button = el('button', { type: 'button', className: 'token', tabIndex: token.index ? -1 : 0 },
    el('b', {}, ...(token.text === null ? [hex(token.bytes)] : visible(token.text))),
    el('small', { textContent: token.id }));
  button.style.setProperty('--c', colour(token.index));
  button.dataset.index = token.index;
  button.setAttribute('aria-pressed', 'false');
  return button;
}

async function update() {
  const mine = ++run;
  const name = $('encoding').value;
  const text = $('text').value;
  let encoding;
  try {
    encoding = await loadEncoding(name);
  } catch {
    if (mine === run) $('summary').textContent = 'The tokenizer didn’t load. Check your connection and reload the page.';
    return;
  }
  if (mine !== run) return;

  const ids = encoding.encode(text);
  const groups = groupTokens(encoding.vocab, ids.slice(0, MAX_SHOWN));
  current = { name, vocab: encoding.vocab, ids, tokens: groups.flatMap((g) => g.tokens) };
  selected = null;
  $('detail').hidden = true;
  $('bars').hidden = true;

  const fragment = document.createDocumentFragment();
  for (const group of groups) {
    if (group.tokens.length === 1) {
      fragment.append(tokenButton(group.tokens[0]));
    } else {
      fragment.append(el('span', { className: 'split', title: 'One piece of text spread over several tokens' },
        el('span', {}, ...visible(group.text)), ...group.tokens.map(tokenButton)));
    }
    if (group.text.endsWith('\n')) fragment.append(el('br'));
  }
  $('tokens').replaceChildren(fragment);

  $('limit').hidden = ids.length <= MAX_SHOWN;
  $('limit').textContent = `Showing the first ${number(MAX_SHOWN)} tokens. The count and Copy IDs cover all ${number(ids.length)}.`;
  $('summary').replaceChildren(el('strong', { textContent: plural(ids.length, 'token') }),
    ` from ${plural([...text].length, 'character')}`);
}

function select(index, focus) {
  const token = current?.tokens[index];
  if (!token) return;
  const buttons = $('tokens').querySelectorAll('.token');
  const old = $('tokens').querySelector('[aria-pressed="true"]');
  old?.setAttribute('aria-pressed', 'false');
  $('tokens').querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
  buttons[index].setAttribute('aria-pressed', 'true');
  buttons[index].tabIndex = 0;
  if (focus) buttons[index].focus();
  selected = index;

  if (!rankCache.has(current.name)) rankCache.set(current.name, buildRanks(current.vocab));
  const steps = mergeSteps(rankCache.get(current.name), token.bytes);
  const uses = current.ids.filter((id) => id === token.id).length;
  const facts = [
    ['Token ID', `${token.id} (the vocabulary has ${number(current.vocab.length)})`],
    ['Bytes', hex(token.bytes)],
    ['Position', `${number(index + 1)} of ${number(current.ids.length)}`],
    ['Used here', uses === 1 ? 'once' : `${number(uses)} times`],
  ];

  const list = el('ol', { className: 'steps' });
  for (const step of steps) {
    const li = el('li');
    step.parts.forEach((part, i) => {
      const bytes = Uint8Array.from(part);
      const text = decodeOrNull(bytes);
      li.append(el('span', { className: i === step.joined ? 'joined' : '', textContent: text === null ? hex(bytes) : visibleText(text) }));
    });
    li.append(el('em', { textContent: step.id === null ? 'single bytes' : `joined as ${number(step.id)}` }));
    list.append(li);
  }
  list.style.setProperty('--c', colour(index));

  $('detail').replaceChildren(
    el('h2', {}, token.text === null ? 'Part of a character' : `“${visibleText(token.text)}”`),
    el('dl', {}, ...facts.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])),
    ...(steps.length > 1 ? [
      el('h3', { textContent: 'How it was built' }),
      el('p', { textContent: 'The tokenizer keeps joining the neighbouring pair with the lowest ID, because low IDs were learned first.' }),
      list,
    ] : [el('p', { textContent: 'This token is a single byte, so there was nothing to join.' })]));
  $('detail').hidden = false;
}

let timer;
$('text').addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(update, $('text').value.length > 20000 ? 400 : 60);
});
$('encoding').addEventListener('change', () => {
  $('summary').textContent = 'Loading tokenizer…';
  update();
});
$('clear').addEventListener('click', () => { $('text').value = ''; update(); $('text').focus(); });
for (const button of document.querySelectorAll('[data-sample]')) {
  button.addEventListener('click', () => { $('text').value = samples[button.dataset.sample]; update(); });
}
$('ids').addEventListener('change', () => $('tokens').classList.toggle('show-ids', $('ids').checked));

$('tokens').addEventListener('click', (event) => {
  const button = event.target.closest('.token');
  if (button) select(Number(button.dataset.index));
});
$('tokens').addEventListener('keydown', (event) => {
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!move || !event.target.closest('.token')) return;
  event.preventDefault();
  select((selected ?? Number(event.target.closest('.token').dataset.index)) + move, true);
});

$('copy').addEventListener('click', async () => {
  if (!current) return;
  let label = 'Copied';
  try { await navigator.clipboard.writeText(JSON.stringify(current.ids)); } catch { label = 'Copy blocked by browser'; }
  $('copy').textContent = label;
  setTimeout(() => { $('copy').textContent = 'Copy IDs'; }, 1500);
});

$('compare').addEventListener('click', async () => {
  const button = $('compare');
  const text = $('text').value;
  button.disabled = true;
  button.textContent = 'Comparing…';
  try {
    const rows = await Promise.all([...$('encoding').options].map(async (option) => {
      const { encode } = await loadEncoding(option.value);
      return { label: option.text, count: encode(text).length };
    }));
    if (text === $('text').value) {
      const most = Math.max(1, ...rows.map((r) => r.count));
      $('bars').replaceChildren(...rows.flatMap((r) => {
        const dd = el('dd', { textContent: number(r.count) });
        dd.style.setProperty('--share', r.count / most);
        return [el('dt', { textContent: r.label }), dd];
      }));
      $('bars').hidden = false;
    }
    button.textContent = 'Compare all three';
  } catch {
    button.textContent = 'Couldn’t load. Try again';
  }
  button.disabled = false;
});

if (!$('text').value) $('text').value = samples.english;
update();
