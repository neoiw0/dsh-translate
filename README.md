# DSH-Translate

**An enhanced fork of display-layer translation for DeepSeek Harness.**
Read the reasoning, follow the tasks, understand the answers. Originals stay untouched and
translated text **never enters the model context**.

This is a fork of [dsh-think-translate](https://github.com/UncleK/dsh-think-translate)
(by UncleK, MIT) maintained by [neoiw0](https://github.com/neoiw0). The base features,
architecture and the vast majority of the code come from upstream; this project adds three things.

- npm: `@neoiw/dsh-translate`
- version: `2.0.0` (based on upstream `1.2.28`)
- license: MIT (see [LICENSE](LICENSE) — the original copyright notice is kept)

> Upstream's original English and Chinese READMEs are archived under [`docs/upstream/`](docs/upstream/) for comparison.

---

## Install

```bash
# Option 1: npm (recommended)
dsh plugin --profile web add @neoiw/dsh-translate
# then restart web

# Option 2: GitHub
dsh plugin --profile web add github:neoiw0/dsh-translate
```

**Restart** `dsh web` / the DSH desktop app afterwards: the client module graph is composed once
per process, so reloading the page alone is sometimes not enough.

### Coming from upstream

Settings are **migrated automatically** on first boot: target language and every toggle under
`dsh-think-translate:*` are copied to `@neoiw/dsh-translate:*`, and the old keys are left in place
so a downgrade stays lossless. **Caches are not migrated** — upstream 1.2.28 already bumped the
cache format to v6, so old entries expire anyway.

Both packages serve the same host route prefix `/_xlate/*`, so **they cannot be installed at the
same time**. Uninstall the upstream package before switching.

---

## What this fork adds

### 1. Nine keyless free providers (host half)

Upstream defaults to Google gtx and Bing `ttranslatev3`, and both web endpoints now answer
**403 or time out** from a lot of networks. This fork ships nine providers that need **no API key**,
each of which can be toggled, reordered and tested on its own:

`microsoft` · `alibaba` · `iciba` · `volcengine` · `youdao` · `yandex` · `bilibili` · `mymemory` · `lingvanex`

The default chain puts the free providers first:

```
microsoft → alibaba → iciba → volcengine → youdao → yandex → bilibili → mymemory → lingvanex → google → bing → openai
```

Google / Bing / OpenAI remain available but **disabled by default**: a working default must not
depend on endpoints that answer 403 whenever they feel like it.

> ⚠️ These are vendors' **anonymous web endpoints**, not public APIs with an SLA — they may rate
> limit, change protocol or disappear. Every request goes through the fork's system-proxy-aware
> native transport (the same `transport.js` upstream uses). For sensitive text use a local Ollama
> model, or turn the provider off.

### 2. Command-description translation (client half)

DSH renders a shell tool's `description` argument as the one-line command summary. This fork
translates that sentence:

- only `bash` / `pwsh` / `ops_bash` summaries in the main conversation view — other tool summaries
  are never touched;
- the translation is painted in place and the **original moves to the element's `title`** (hover);
  the expanded command and its argument JSON stay verbatim;
- viewport-lazy: a request is sent only when the row scrolls into view, and scrolling back reads cache;
- its own settings switch ("Translate command descriptions", on by default), independent of
  "Translate thinking chain";
- only calls that really carry a `description` are translated: without one the summary shows the raw
  command, which is detected and skipped, so **a command is never sent off as if it were prose**;
- failures, already-target-language text and code-like text keep the original silently.

### 3. Collapsed thinking rows translate only the first sentence

Upstream shows the plain **original** first line while a thinking row is collapsed. This fork
translates just the **first sentence** and shows that:

- when the first sentence has fewer than ten words, whole sentences are appended until it reaches
  about ten — the text is **never cut mid-sentence**, and a long first sentence is **never truncated**;
- the full block is translated only after the row is opened;
- so every historical thinking row pays one request for the sentence you can actually see,
  instead of shipping the whole chain.

---

## Everything else (from upstream 1.2.28)

- **9 target languages**: 中文 / English / 日本語 / 한국어 / Español / Français / Deutsch / Русский / Português
- **Zero context cost**: pure display layer; the model still sees the original
- **Local Ollama**: free, unlimited, nothing leaves the machine; first selection auto-downloads
- **Custom providers**: any OpenAI-compatible endpoint, or native Anthropic Messages API
- **DSH provider discovery**: entries already in `settings.yaml` show up read-only, with keys resolved
  at runtime and never written into the plugin config
- **Glossary**: built-in AI/programming terms plus your own `source => target` pairs
- **Code-safe**: file paths, commands, URLs, regexes and pure-code lines are never translated
- **Paragraph & sentence-aware chunking**
- **Resilient**: backoff retries, per-row test buttons, failed results never cached
- **Three translation timings**: pre-translate all / lazy-load / only on expand

---

## Relationship to upstream

| | upstream `dsh-think-translate` | this project `@neoiw/dsh-translate` |
|---|---|---|
| maintainer | UncleK | neoiw0 |
| based on | 1.2.28 | 1.2.28 |
| free providers | none (Google/Bing only) | **9 keyless providers** |
| command-description translation | no | **yes** |
| collapsed thinking summary | original first line | **translated first sentence** |
| license | MIT | MIT (original notice kept) |

Release notes and maintenance notes under `docs/` describe upstream behaviour; where they conflict
with the three differences above, this README wins.

---

## Development

```bash
npm ci --ignore-scripts
npm test        # node --test: 802 cases
```

The tests import only Node built-ins and this repository's `lib/`; HTTP cases run against a loopback
server, so no network is needed.

---

## License and attribution

MIT. Original copyright **UncleK and dsh-think-translate contributors**; fork copyright
**neoiw0 and DSH-Translate contributors**. Both notices are in [LICENSE](LICENSE).
Redistributing this package means keeping both notices and the full license text, as MIT requires.
