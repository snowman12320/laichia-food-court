import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const app = readFileSync('LaiChia.html')
const template = readFileSync('test/check.html', 'utf8')
const id = createHash('sha256').update(app).digest('hex')
writeFileSync(
  'LaiChia-Check.html',
  template
    .replace('__REVISION__', id.slice(0, 12))
    .replace('__APPLICATION__', app.toString('base64')),
)
