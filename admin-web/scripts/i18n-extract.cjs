// Every Thai text in src that a user can see, as src/i18n/en.json expects it: `{0}`, `{1}` stand for values.
// `npm run i18n` lists the ones that still have no English.
const fs = require('fs')
const path = require('path')
const ts = require('typescript')

const root = path.join(__dirname, '..', 'src')
const THAI = /[฀-๿]/
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []))

// Not shown as interface text: the dictionary itself, address names, and the storefront preview's own words.
const SKIP = /[\\/](i18n|data)[\\/]|thaiAddress\.ts$|BannerPreview\.tsx$/

function jsxText(raw) {
  // Same whitespace rule as the JSX compiler: lines are trimmed and joined with one space.
  return raw.replace(/&amp;/g, '&').replace(/&quot;/g, '"').split('\n').map((line, i, all) => (i === 0 ? line : line.trimStart()).replace(i === all.length - 1 ? /$^/ : /\s+$/, '')).filter(Boolean).join(' ')
}

function extract() {
  const found = new Map()
  for (const file of walk(root)) {
    if (SKIP.test(file)) continue
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const add = (text) => {
      const key = text.trim()
      if (THAI.test(key) && !found.has(key)) found.set(key, path.relative(root, file).replace(/\\/g, '/'))
    }
    const visit = (node) => {
      if (ts.isJsxText(node)) add(jsxText(node.text))
      else if (ts.isStringLiteralLike(node)) add(node.text)
      else if (ts.isTemplateExpression(node)) add(node.head.text + node.templateSpans.map((span, i) => `{${i}}${span.literal.text}`).join(''))
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return found
}

module.exports = { extract }

if (require.main === module) {
  const dictionary = fs.existsSync(path.join(root, 'i18n', 'en.json')) ? JSON.parse(fs.readFileSync(path.join(root, 'i18n', 'en.json'), 'utf8')) : {}
  const missing = [...extract()].filter(([key]) => !(key in dictionary))
  for (const [key, file] of missing) console.log(`${file}\t${JSON.stringify(key)}`)
  console.error(`${missing.length} text(s) without English`)
  process.exitCode = missing.length ? 1 : 0
}
