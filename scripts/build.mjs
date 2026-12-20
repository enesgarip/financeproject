import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

function run(name, script, ...args) {
  const started = performance.now()
  const child = spawn(process.execPath, [fileURLToPath(new URL(script, import.meta.url)), ...args], { stdio: 'inherit' })
  return new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => {
      console.log(`[build] ${name} ${((performance.now() - started) / 1000).toFixed(2)} sn`)
      if (code === 0) resolve()
      else reject(new Error(`${name} başarısız (${signal ?? code})`))
    })
  })
}

// tsc uses noEmit. Only Vite writes dist, and archiving needs both checks to pass.
const typecheck = () => run('TypeScript', '../node_modules/typescript/bin/tsc', '-b')
const bundle = () => run('Vite', '../node_modules/vite/bin/vite.js', 'build')
if (process.env.PARALLEL_BUILD === '1') {
  const results = await Promise.allSettled([typecheck(), bundle()])
  for (const result of results) if (result.status === 'rejected') throw result.reason
} else {
  await typecheck()
  await bundle()
}
await run('Source map archive', './archive-source-maps.mjs', ...process.argv.slice(2))
