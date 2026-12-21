import { it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { approvedTask } from '../../scripts/agent-request.mjs'
import { allowedChange, validatePatch } from '../../scripts/agent-patch.mjs'
import { agentTemplate, topics } from '../../src/utils/agentTopics.ts'

it('yalnız sahibin yeni açtığı sabit ajan şablonu çalışır',()=>{
  const owner = 'enesgarip'
  for (const key of Object.keys(topics)) {
    const task = agentTemplate(key)
    if (key === 'idea') { assert.equal(task,null); continue }
    const event = {repository:{full_name:'enesgarip/financeproject'},action:'opened',issue:{user:{login:owner},...task}}
    assert.deepEqual(approvedTask(event,owner,owner),task)
    assert.equal(approvedTask(event,owner,'other'),null)
    assert.equal(approvedTask(event,'other','other'),null)
    assert.equal(approvedTask({...event,action:'edited'},owner,owner),null)
    assert.equal(approvedTask({...event,repository:{full_name:'other/fork'}},owner,owner),null)
    event.issue.body += ' ek talimat'
    assert.equal(approvedTask(event,owner,owner),null)
  }
})
it('değişiklik sınırı yapılandırma, iş akışı, silme ve sembolik bağlantıyı engeller',()=>{
  for (const path of ['.github/workflows/deploy.yml','docs/AGENTS.md','src/../a.ts','supabase/functions/a.ts','package.json','src/.hidden/a.ts'])
    assert.equal(allowedChange(path,'100644','M'),false)
  assert.equal(allowedChange('src/a.ts','120000','A'),false)
  assert.equal(allowedChange('src/a.ts','100644','D'),false)
})
it('örnek yamayı temiz çalışma ağacında yeniden uygular ve izinsiz ek dosyayı reddeder',t=>{
  const cwd = mkdtempSync(join(tmpdir(),'denge-task-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const git = (...args)=>execFileSync('git',args,{cwd})
  git('init','-q')
  git('-c','user.email=test@example.org','-c','user.name=test','commit','--allow-empty','-qm','start')
  mkdirSync(join(cwd,'src'))
  writeFileSync(join(cwd,'src/a.ts'),'export const sample = 1\n')
  git('add','src/a.ts')
  const patch = validatePatch(cwd)
  git('worktree','add','--detach','-q','review','HEAD')
  execFileSync('git',['apply','--index','--whitespace=error'],{cwd:join(cwd,'review'),input:patch})
  assert.equal(validatePatch(join(cwd,'review')),patch)
  assert.match(readFileSync(join(cwd,'review/src/a.ts'),'utf8'),/sample/)
  writeFileSync(join(cwd,'package.json'),'{}\n')
  git('add','package.json')
  assert.throws(()=>validatePatch(cwd))
})
