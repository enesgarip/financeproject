import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function allowedChange(file, mode, status) {
  return mode === '100644' && ['A','M'].includes(status)
    && !file.split('/').some(part => part.startsWith('.') || part === 'node_modules')
    && /^(?:src\/[\w./-]+\.(?:css|tsx?)|tests\/e2e\/[\w./-]+\.spec\.ts|docs\/[\w./-]+\.md)$/.test(file)
    && !/(^|\/)(?:AGENTS|CLAUDE)\.md$/i.test(file)
}

export function validatePatch(cwd) {
  const git = (...args) => execFileSync('git',args,{cwd,encoding:'utf8',maxBuffer:512*1024})
  const raw = git('diff','--cached','--no-renames','--raw','-z','HEAD').split('\0')
  if (raw.length < 3 || raw.length > 41) throw new Error('Beklenen kapsam 1–20 dosya.')
  for (let i=0; i<raw.length-1; i+=2) {
    const [,mode,,,status] = raw[i].split(' ')
    if (!allowedChange(raw[i+1],mode,status)) throw new Error('İzin verilen değişiklik kapsamı aşıldı.')
  }
  git('diff','--cached','--check','HEAD')
  const diff = git('diff','--cached','--no-ext-diff','--no-textconv','--no-renames','HEAD')
  if (diff.includes('Binary files ') || diff.includes('GIT binary patch')) throw new Error('Yalnız metin kabul edilir.')
  return diff
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const patch = validatePatch(process.cwd())
  if (process.argv[2]) writeFileSync(process.argv[2],patch)
}
