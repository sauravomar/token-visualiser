// Bundles each encoding into one browser-ready file in encodings/.
// Only needed when upgrading gpt-tokenizer; the output is committed.
import { build } from 'esbuild';

for (const name of ['o200k_base', 'cl100k_base', 'r50k_base']) {
  await build({
    stdin: {
      contents: `
        import { encode as enc } from 'gpt-tokenizer/encoding/${name}';
        export { default as vocab } from 'gpt-tokenizer/bpeRanks/${name}';
        const plain = { disallowedSpecial: new Set() };
        export const encode = (text) => enc(text, plain);`,
      resolveDir: process.cwd(),
    },
    bundle: true, minify: true, format: 'esm', charset: 'utf8',
    legalComments: 'none', outfile: `encodings/${name}.js`,
  });
  console.log('built', name);
}
