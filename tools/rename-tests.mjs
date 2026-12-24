// 测试与工具跟随改名。
//
// 两类旧名要分开处理：
//   1. 属于「本插件自己的标识」——模块 id、包名、slot 锚点、自报 version 的 name/repo：
//      必须改成新名，否则断言测的是旧身份。
//   2. 属于「旧前缀」——形如 dsh-think-translate:xxx 的 localStorage 键：故意保留，
//      因为迁移逻辑（client.js 的 migrateLegacyPrefs）就是要从这些旧键里搬数据。
//
// 做法：只替换「带引号且引号紧跟在名字后」的完整字面量，冒号结尾的键前缀天然不会命中。
//
// 用法：node tools/rename-tests.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const NEW = '@neoiw/dsh-translate'
const NEW_REPO = 'https://github.com/neoiw0/dsh-translate'

// 精确替换对。键前缀 'dsh-think-translate:' 因为冒号在引号之前，不会被这些规则命中。
const pairs = [
  ["'dsh-think-translate'", `'${NEW}'`],
  ['"dsh-think-translate"', `"${NEW}"`],
  ['https://github.com/UncleK/dsh-think-translate', NEW_REPO],
  ['node_modules/dsh-think-translate/', `node_modules/${NEW}/`],
]

function applyTo(path) {
  const before = readFileSync(path, 'utf8')
  let after = before
  for (const [from, to] of pairs) after = after.split(from).join(to)
  if (after !== before) {
    writeFileSync(path, after, 'utf8')
    console.log('改  ' + path)
  }
}

for (const file of readdirSync('test')) {
  if (file.endsWith('.mjs')) applyTo(join('test', file))
}
applyTo(join('tools', 'generate-readmes.mjs'))

console.log('\n改名完成。带冒号的旧键前缀 dsh-think-translate: 原样保留（迁移逻辑依赖它）。')
