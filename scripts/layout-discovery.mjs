import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const fixes = {
  heading: 'main .v-tile .v-heading {flex-wrap:wrap;overflow-wrap:anywhere}',
  debt: 'main .v-plastic summary>.v-card-debt {grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}',
}

export function propose(rows, css) {
  const keys = [...Object.keys(fixes), 'page']
  if (rows.length !== 12 || rows.some(row => keys.some(key => typeof row?.[key] !== 'boolean')))
    throw new Error('Tarama eksik.')
  const findings = keys.filter(key => rows.some(row => row[key]))
  if (!findings.length) return ''
  const rules = findings.map(key => fixes[key]).filter(rule => rule && !css.includes(rule))
  if (!rules.length) throw new Error('Otomatik düzeltme bulunamadı. Elle incele.')
  return '\n' + rules.join('\n') + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = []
  for (const width of [320,390,1440]) {
    for (const section of ['bugun','hesaplar','plan','portfoy']) {
      const row = JSON.parse(readFileSync(`layout-${width}-${section}.json`, 'utf8'))
      console.log(width, section, row)
      rows.push(row)
    }
  }
  const summary = rows.map(({heading,debt,page}) => Number(heading) + 2 * Number(debt) + 4 * Number(page)).join('')
  if (/^[0-7]{12}$/.test(summary)) appendFileSync(process.env.GITHUB_OUTPUT, 'summary=' + summary + '\n')
  const path = 'src/v2/v2.css'
  const patch = propose(rows, readFileSync(path,'utf8'))
  if (patch) appendFileSync(path, patch)
  appendFileSync(process.env.GITHUB_OUTPUT, 'changed=' + Boolean(patch) + '\n')
}
