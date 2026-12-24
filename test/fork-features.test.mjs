// 分叉新增能力的三组测试。
//
// 上游 1.2.28 的 787 个用例覆盖的是它自己的能力；本文件只测三样「分叉独有」的行为，
// 避免以后有人合并上游时把它们悄悄删掉：
//   1. 9 个免费翻译源的注册、默认链与默认开关状态
//   2. 命令说明翻译的摘要改写与还原（DOM 适配层）
//   3. 思考链折叠态只翻第一句（含「不足 10 词自动接句」规则）
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const clientSource = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

// ---------------------------------------------------------------------------
// 1. 免费翻译源
// ---------------------------------------------------------------------------
describe('free providers', async () => {
  const host = await import('../lib/index.js')

  test('registers all nine keyless providers in the adapter table', () => {
    const expected = ['microsoft', 'alibaba', 'iciba', 'volcengine', 'youdao', 'yandex', 'bilibili', 'mymemory', 'lingvanex']
    assert.deepEqual([...host.FREE_PROVIDER_IDS], expected)
    for (const id of expected) {
      assert.equal(typeof host.ADAPTERS[id], 'function', id + ' has no adapter')
    }
  })

  test('accepts every free provider as a configurable type', () => {
    for (const id of host.FREE_PROVIDER_IDS) {
      assert.ok(host.VALID_TYPES.includes(id), id + ' is missing from VALID_TYPES')
    }
  })

  test('starts a fresh install on the free chain with google and bing disabled', () => {
    const cfg = host.DEFAULT_CONFIG
    // The free providers come first, in the documented order.
    assert.deepEqual(cfg.chain.slice(0, 9), [...host.FREE_PROVIDER_IDS])
    for (const id of host.FREE_PROVIDER_IDS) {
      assert.equal(cfg.providers[id].enabled, true, id + ' should be enabled by default')
      assert.equal(cfg.providers[id].type, id)
    }
    // The two scrape-based providers stay available but off: their endpoints
    // answer 403 or time out from common networks.
    assert.equal(cfg.providers.google.enabled, false)
    assert.equal(cfg.providers.bing.enabled, false)
    assert.equal(cfg.providers.openai.enabled, false)
    assert.ok(cfg.chain.includes('google') && cfg.chain.includes('bing'))
  })

  test('the local Ollama route keeps a placeholder key so an OpenAI client can send it', () => {
    assert.equal(typeof host.DEFAULT_CONFIG.providers.openai.apiKey, 'string')
    assert.ok(host.DEFAULT_CONFIG.providers.openai.apiKey.length > 0)
  })

  test('a failing free provider falls through to the next one in the chain', async () => {
    const cfg = {
      chain: ['microsoft', 'alibaba'],
      providers: {
        microsoft: { type: 'microsoft', enabled: true },
        alibaba: { type: 'alibaba', enabled: true },
      },
      glossary: { enabled: false, entries: {} },
    }
    // Only the second provider has a working endpoint; the first must not stop
    // the chain.
    const originalMicrosoft = host.ADAPTERS.microsoft
    const originalAlibaba = host.ADAPTERS.alibaba
    const seen = []
    try {
      // ADAPTERS is a live object, but runChainFor closed over it, so patch the
      // transport instead: make microsoft always throw by pointing it at an
      // unreachable host through a rejected fetch is not available here.
      // Both adapters are looked up by id at call time, so replacing them works.
      host.ADAPTERS.microsoft = async () => { seen.push('microsoft'); throw new Error('microsoft down') }
      host.ADAPTERS.alibaba = async () => { seen.push('alibaba'); return '你好' }
      const result = await host.runChainFor(['microsoft', 'alibaba'], 'hello', 'zh-CN', cfg, false)
      assert.equal(result.ok, true)
      assert.equal(result.provider, 'alibaba')
      assert.deepEqual(seen, ['microsoft', 'alibaba'])
      assert.equal(result.attempts.length, 2)
      assert.equal(result.attempts[0].ok, false)
      assert.equal(result.attempts[1].ok, true)
    } finally {
      host.ADAPTERS.microsoft = originalMicrosoft
      host.ADAPTERS.alibaba = originalAlibaba
    }
  })
})

// ---------------------------------------------------------------------------
// 2 & 3. 客户端半边：从 client.js 里取出纯净的函数体在 vm 里跑
// ---------------------------------------------------------------------------
function slice(source, from, to) {
  const start = source.indexOf(from)
  assert.notEqual(start, -1, 'missing anchor: ' + from)
  const end = source.indexOf(to, start)
  assert.notEqual(end, -1, 'missing end anchor: ' + to)
  return source.slice(start, end)
}

describe('first-sentence thinking summary', () => {
  // summaryWordCount / firstSentence are plain functions with no closure over
  // the module state except the memoised segmenter, so they can be lifted out.
  const block = slice(clientSource, 'var summaryWordSegmenter = null;', '\t\tfunction splitSentences(')
  const box = vm.createContext({ Intl, String })
  vm.runInContext(block, box)

  test('keeps a long first sentence whole instead of truncating it', () => {
    const long = '这是一句非常长的思考内容它包含了很多很多的中文字符用来测试首句不会被截断的情况。后面还有第二句。'
    const out = box.firstSentence(long)
    assert.ok(out.startsWith('这是一句非常长的思考内容'))
    assert.ok(out.endsWith('。'), 'the sentence terminator must be kept')
    assert.ok(!out.includes('后面还有第二句'), 'later sentences stay out when the first is long enough')
  })

  test('extends to later sentences while the summary has fewer than ten words', () => {
    const out = box.firstSentence('好。然后我们继续。最后完成了整个方案。')
    // "好。" alone is far below ten words, so whole sentences are appended.
    assert.ok(out.length > '好。'.length)
    assert.ok(box.summaryWordCount(out) >= 10 || out === '好。然后我们继续。最后完成了整个方案。'.trim())
  })

  test('never cuts mid-sentence', () => {
    const out = box.firstSentence('第一句。第二句。')
    for (const piece of out.split(/(?<=[。！？!?;])/)) {
      assert.ok(piece === '' || /[。！？!?;\n]$/.test(piece), 'piece without terminator: ' + piece)
    }
  })

  test('counts latin words, and CJK text as at least one word', () => {
    assert.equal(box.summaryWordCount('hello world'), 2)
    assert.equal(box.summaryWordCount(''), 0)
    // The word count decides only whether more sentences are appended, so the
    // contract is "CJK prose counts as words", not a specific segmentation:
    // Intl.Segmenter groups 「中文」 as one word, the fallback counts two chars.
    assert.ok(box.summaryWordCount('中文') >= 1)
    assert.ok(box.summaryWordCount('这是一段中文思考内容') >= 1)
  })
})

describe('collapsed thinking rows translate only the summary', () => {
  test('ThinkRow asks for the first sentence, not the whole chain', () => {
    // The collapsed path must derive summarySrc from firstSentence and feed it
    // to its own useXlate call; the full block is translated only when open.
    const src = slice(clientSource, 'function ThinkRow(props) {', '\t\tfunction inlineNodes(')
    assert.match(src, /var summarySrc = !running \? firstSentence\(text\) : ""/)
    assert.match(src, /var summaryTr = useXlate\(summarySrc, enabled && !open && mode === "lazy"\)/)
    // The rendered summary prefers the summary translation while collapsed.
    assert.match(src, /summaryTr\.text/)
  })
})

describe('command description translation', () => {
  test('installs a DOM adapter and restores originals on teardown', () => {
    const src = clientSource
    assert.match(src, /function installCommandDescriptionTranslator\(\)/)
    assert.match(src, /function disposeCommandDescriptionTranslator\(\)/)
    // Only shell-command rows are targeted; other tool summaries stay untouched.
    assert.match(src, /data-sample="bash"/)
    assert.match(src, /data-tool="pwsh"/)
    assert.match(src, /data-tool="ops_bash"/)
  })

  test('has its own settings switch, on by default, and wired into apply()', () => {
    assert.match(clientSource, /cmd: loadPref\("cmd", "true"\) !== "false"/)
    assert.match(clientSource, /checked: s\.cmd/)
    assert.match(clientSource, /recordSlot\("cmdDesc"/)
  })

  test('ships a label for every UI language', () => {
    // Nine UI_TEXT blocks each carry a `cmd:` label next to `think:`.
    const labels = clientSource.match(/think: "[^"]*", cmd: "[^"]*"/g) || []
    assert.ok(labels.length >= 9, 'expected a cmd label per language, found ' + labels.length)
  })

  test('a command-like summary is not sent for translation', () => {
    const block = slice(clientSource, 'var CMD_EXECUTABLES = {', 'function cmdClassList(')
    const CMD_EXECUTABLES = {}
    const box = vm.createContext({ CMD_EXECUTABLES, String, RegExp })
    vm.runInContext(block + '\nfunction looks(t){ return CMD_EXECUTABLES[String(t||"").trim().split(/\\s+/)[0]] === 1 }', box)
    assert.equal(box.looks('ls -la'), true)
    assert.equal(box.looks('git status'), true)
    assert.equal(box.looks('Build the release bundle'), false)
  })
})

describe('fork settings migration', () => {
  test('copies legacy keys once and never overwrites a value the fork already set', () => {
    const block = slice(clientSource, 'var LEGACY_PREFIX = "dsh-think-translate:";', 'function loadPref(')
    const map = new Map([
      ['dsh-think-translate:lang', 'ja'],
      ['dsh-think-translate:think', 'false'],
      ['@neoiw/dsh-translate:think', 'true'], // already set by the fork: must win
    ])
    const localStorage = {
      get length() { return map.size },
      key: i => [...map.keys()][i],
      getItem: k => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: k => map.delete(k),
    }
    const box = vm.createContext({ localStorage, String })
    vm.runInContext(block + '\nmigrateLegacyPrefs();', box)

    assert.equal(map.get('@neoiw/dsh-translate:lang'), 'ja', 'a missing value is copied')
    assert.equal(map.get('@neoiw/dsh-translate:think'), 'true', 'an existing value is kept')
    assert.equal(map.get('dsh-think-translate:lang'), 'ja', 'legacy keys are left in place')
    assert.equal(map.get('@neoiw/dsh-translate:forkMigrated'), '1', 'one prefs entry was carried')

    // A second boot must not re-run the copy and must not resurrect a stale value.
    map.set('@neoiw/dsh-translate:lang', 'en')
    vm.runInContext(block + '\nmigrateLegacyPrefs();', box)
    assert.equal(map.get('@neoiw/dsh-translate:lang'), 'en')
  })
})
