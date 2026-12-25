# Token visualiser

See how GPT models split text into tokens, and the ID behind each one.

- Colour-coded tokens with their IDs, updated as you type
- Click a token to see its bytes and how byte pair encoding built it
- Shows when an emoji or non-Latin character is split across tokens
- Compares three OpenAI tokenizers: `o200k_base`, `cl100k_base` and `r50k_base`
- Runs entirely in the browser: no server, no API key, no text sent anywhere

## Host it on GitHub Pages

1. Push this folder to a public GitHub repository.
2. Open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.

The site appears at `https://<username>.github.io/<repository>/` after a minute or so.

## Run it locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. Opening `index.html` directly won't work, because browsers block JavaScript modules on `file://` pages.

## Development

There is no build step for the site itself. `npm install && npm run build` regenerates `encodings/`, and `npm test` checks the token IDs against OpenAI's `tiktoken`.

## Credits

Tokenizer: [gpt-tokenizer](https://github.com/niieani/gpt-tokenizer) (MIT). Typeface: Atkinson Hyperlegible Next and Mono (SIL Open Font License).
