// Pure token logic, shared by the page and the tests.
const encoder = new TextEncoder();
const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function tokenBytes(vocab, id) {
  const entry = vocab[id];
  return typeof entry === 'string' ? encoder.encode(entry) : Uint8Array.from(entry);
}

export function decodeOrNull(bytes) {
  try { return strict.decode(bytes); } catch { return null; }
}

// Tokens can cut a character in half (common with emoji and non-Latin
// scripts). Tokens that only make sense together share one group.
export function groupTokens(vocab, ids) {
  const groups = [];
  let open = [], pending = [];
  ids.forEach((id, index) => {
    const bytes = tokenBytes(vocab, id);
    open.push({ id, index, bytes, text: decodeOrNull(bytes) });
    pending.push(...bytes);
    const text = decodeOrNull(Uint8Array.from(pending));
    if (text !== null) {
      groups.push({ text, tokens: open });
      open = []; pending = [];
    }
  });
  if (open.length) {
    groups.push({ text: new TextDecoder().decode(Uint8Array.from(pending)), tokens: open });
  }
  return groups;
}

const key = (bytes) => String.fromCharCode(...bytes);

export function buildRanks(vocab) {
  const ranks = new Map();
  for (let id = 0; id < vocab.length; id++) {
    if (vocab[id] !== undefined) ranks.set(key(tokenBytes(vocab, id)), id);
  }
  return ranks;
}

// Replays byte pair encoding: start from single bytes, then keep joining the
// neighbouring pair with the lowest ID until one token is left.
export function mergeSteps(ranks, bytes) {
  let parts = Array.from(bytes, (b) => [b]);
  const steps = [{ parts, joined: -1, id: null }];
  while (parts.length > 1) {
    let best = -1, bestId = Infinity;
    for (let i = 0; i < parts.length - 1; i++) {
      const id = ranks.get(key([...parts[i], ...parts[i + 1]]));
      if (id !== undefined && id < bestId) { best = i; bestId = id; }
    }
    if (best < 0) break;
    parts = [...parts.slice(0, best), [...parts[best], ...parts[best + 1]], ...parts.slice(best + 2)];
    steps.push({ parts, joined: best, id: bestId });
  }
  return steps;
}
