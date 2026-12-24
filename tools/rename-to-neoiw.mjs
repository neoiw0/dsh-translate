// 一次性改名脚本：把上游 dsh-think-translate 1.2.28 改造成 @neoiw/dsh-translate 2.0.0
// 用法：node tools/rename-to-neoiw.mjs
// 只改运行必需的点，历史文档（docs/releases 等）里的旧名保留以便追溯。
import { readFileSync, writeFileSync } from 'node:fs'

const OLD = 'dsh-think-translate'
const NEW = '@neoiw/dsh-translate'
const SHORT_ID = 'neoiw-dsh-translate'
const VERSION = '2.0.0'
const REPO = 'https://github.com/neoiw0/dsh-translate'
const LEGACY_PREFIX = 'dsh-think-translate:'

function edit(path, fn) {
  const before = readFileSync(path, 'utf8')
  const after = fn(before)
  if (after !== before) {
    writeFileSync(path, after, 'utf8')
    const n = before.split('\n').length
    console.log(`改  ${path}（${n} 行）`)
  } else {
    console.log(`略  ${path}（无变化）`)
  }
}

// ---------------------------------------------------------------- package.json
edit('package.json', (s) => {
  const p = JSON.parse(s)
  p.name = NEW
  p.version = VERSION
  p.description =
    'DSH-Translate (neoiw fork): display-layer translation for the DSH web app with 9 free keyless providers, command-description translation and first-sentence thinking summaries. Based on dsh-think-translate 1.2.28 by UncleK. 9 target languages, local Ollama / OpenAI-compatible / Anthropic / Google / Bing, fail-open.'
  p.homepage = `${REPO}#readme`
  p.bugs = { url: `${REPO}/issues` }
  p.repository = { type: 'git', url: `git+https://github.com/neoiw0/dsh-translate.git` }
  p.publishConfig = { access: 'public' }
  // npm 搜索用的关键词，加 neoiw fork 标识
  p.keywords = Array.from(new Set([...(p.keywords || []), 'dsh-translate', 'neoiw', 'free-translate']))
  writeFileSync('package.json', JSON.stringify(p, null, 2) + '\n', 'utf8')
  return s
})

// ---------------------------------------------------------------- package-lock.json
edit('package-lock.json', (s) => {
  const p = JSON.parse(s)
  p.name = NEW
  p.version = VERSION
  if (p.packages && p.packages['']) {
    p.packages[''].name = NEW
    p.packages[''].version = VERSION
  }
  return JSON.stringify(p, null, 2) + '\n'
})

// ---------------------------------------------------------------- cordis.patch.yml
// 官方规范：patch 里的 id 用短名（不能带 @ 和 /），name 用完整包名。
edit('cordis.patch.yml', () =>
  `# @neoiw/dsh-translate bundle patch — inserts the plugin row into a profile's\n` +
  `# composition. The row references the package by name so Node resolution finds\n` +
  `# the installed code (installed via \`dsh plugin add\` or pnpm).\n` +
  `#\n` +
  `# DSH-Translate is a fork of dsh-think-translate 1.2.28 (MIT, UncleK and\n` +
  `# contributors); see LICENSE and README.md for attribution.\n` +
  `- insert:\n` +
  `    - id: ${SHORT_ID}\n` +
  `      name: '${NEW}'\n`
)

// ---------------------------------------------------------------- lib/index.js
edit('lib/index.js', (s) => {
  // host 插件名必须等于包名，DSH 用它做模块解析
  s = s.replace(`export const name = '${OLD}'`, `export const name = '${NEW}'`)
  // 首行注释
  s = s.replace(`// ${OLD} host half:`, `// ${NEW} host half (DSH-Translate, neoiw fork of ${OLD}):`)
  // packageInfo 兜底值
  s = s.replaceAll(`'${OLD}'`, `'${NEW}'`)
  return s
})

// ---------------------------------------------------------------- lib/client.js
edit('lib/client.js', (s) => {
  // 浏览器模块 id 必须等于包名（官方规范 ui-plugin.md）
  s = s.replace(`\tid: "${OLD}",`, `\tid: "${NEW}",`)
  s = s.replace(`var PLUGIN_NAME = "${OLD}";`, `var PLUGIN_NAME = "${NEW}";`)
  s = s.replace(`var PLUGIN_VERSION = "1.2.28";`, `var PLUGIN_VERSION = "${VERSION}";`)
  s = s.replace(`var PLUGIN_REPO = "https://github.com/UncleK/${OLD}";`, `var PLUGIN_REPO = "${REPO}";`)
  // 样式表标记
  s = s.replaceAll(`"${OLD}/styles.css"`, `"${NEW}/styles.css"`)
  s = s.replace(`tag.dataset.plugin = "${OLD}";`, `tag.dataset.plugin = "${NEW}";`)
  // 四个 slot 锚点
  s = s.replaceAll(`id: "${OLD}"`, `id: "${NEW}"`)
  s = s.replaceAll(`key: "${OLD}"`, `key: "${NEW}"`)
  // localStorage 设置键前缀：改新的，并保留旧前缀用于一次性迁移
  s = s.replaceAll(`"${OLD}:" + k`, `"${NEW}:" + k`)
  return s
})

console.log('\n改名完成。下一步：把旧键迁移逻辑补进 loadPref。')
