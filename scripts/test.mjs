// Checks the site's token IDs against OpenAI's own tiktoken.
import assert from 'node:assert/strict';
import { get_encoding } from 'tiktoken';
import { groupTokens, buildRanks, mergeSteps } from '../tokens.js';

const texts = ['', 'Hello, world!', 'strawberry  \n\n\ttabs', '<|endoftext|> as text', 'नमस्ते दुनिया', '👩‍👩‍👧‍👦 🤖 é 漢字', '\uFEFFbom 1234567890', 'function add(a, b) {\n  return a + b;\n}', 'antidisestablishmentarianism '.repeat(50)];
for (const name of ['o200k_base', 'cl100k_base', 'r50k_base']) {
  const { encode, vocab } = await import(`../encodings/${name}.js`);
  const reference = get_encoding(name === 'r50k_base' ? 'gpt2' : name);
  const ranks = buildRanks(vocab);
  for (const text of texts) {
    const ids = encode(text);
    assert.deepEqual([...ids], [...reference.encode(text, [], [])], `${name}: ${text}`);
    const groups = groupTokens(vocab, ids);
    assert.equal(groups.map((g) => g.text).join(''), text);
    for (const t of groups.flatMap((g) => g.tokens)) {
      const last = mergeSteps(ranks, t.bytes).at(-1);
      assert.equal(last.parts.length, 1);
      if (last.id !== null) assert.equal(last.id, t.id);
    }
  }
  console.log('ok', name);
}
