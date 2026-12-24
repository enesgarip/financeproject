import { useQuery } from '@tanstack/react-query'

const repo = 'enesgarip/financeproject'
const history = 'https://github.com/' + repo + '/actions/workflows/layout-discovery.yml'
type Run = { id:number; event:string; created_at:string; status:string; conclusion:string|null }
type Step = { name:string; conclusion:string|null }

async function read<T>(path:string, signal:AbortSignal): Promise<T> {
  const res = await fetch('https://api.github.com/repos/' + repo + '/actions/' + path,
    { signal, credentials:'omit', referrerPolicy:'no-referrer' })
  if (!res.ok) throw new Error('Tarama bilgisi alınamadı')
  return res.json()
}

function findings(code:string) {
  if (!/^[0-7]{12}$/.test(code)) return null
  const screens = ['Bugün','Hesaplarım','Planım','Portföyüm']
  return Array.from(code).flatMap((digit,i) => {
    const areas = ['başlık','kart borcu','sayfa'].filter((_,bit) => Number(digit) & (1 << bit))
    return areas.length ? [screens[i%4] + ' · ' + [320,390,1440][Math.floor(i/4)] + ' px · ' + areas.join(', ')] : []
  })
}

async function latest(signal:AbortSignal) {
  const result = await read<{workflow_runs:Run[]}>('workflows/layout-discovery.yml/runs?branch=main&per_page=1', signal)
  const run = result.workflow_runs[0]
  if (!run) return null
  const path = 'runs/' + run.id
  const url = 'https://github.com/' + repo + '/actions/' + path
  const date = new Date(run.created_at).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'})
  const completed = run.status === 'completed'
  const success = run.conclusion === 'success'
  const status = !completed ? 'Devam ediyor' : success ? 'Tamamlandı' : 'Tamamlanamadı'
  const info = { url, date, status, automatic:run.event === 'schedule', completed }
  if (!completed) return {...info, issues:null, patch:false}
  const {jobs} = await read<{jobs:{steps:Step[]}[]}>(path + '/jobs', signal)
  const steps = jobs.flatMap(job => job.steps)
  const report = steps.find(step => step.name.startsWith('Layout-v1-'))
  const check = steps.find(step => step.name === 'Recheck original scenarios and verify candidate')
  const patch = success && check?.conclusion === 'success'
  // Before versioned reports, a successful scan skipped verification only on a clean result.
  const issues = report ? findings(report.name.slice('Layout-v1-'.length))
    : success && check?.conclusion === 'skipped' ? [] : null
  return {...info, issues, patch}
}

export default function LayoutScan() {
  const query = useQuery({
    queryKey:['layout-scan'], queryFn:({signal}) => latest(signal), retry:false, staleTime:300000,
    refetchInterval:q => q.state.data?.completed === false ? 60000 : false,
  })
  const scan = query.data
  return <section aria-label="Son ekran taraması" className="rounded-xl border border-line p-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-bold">Son ekran taraması</h3>
      <button className="min-h-11 text-primary" disabled={query.isFetching} onClick={()=>void query.refetch()}>Yenile</button>
    </div>
    {query.isError ? <p>Tarama bilgisi alınamadı.</p> : query.isPending ? <p>Son tarama aranıyor…</p> : !scan
      ? <p>Henüz tarama yok.</p> : <>
        <p>{scan.status} · {scan.automatic ? 'Otomatik' : 'Elle başlatıldı'}</p>
        <p className="text-ink-muted">{scan.date} (TSİ)</p>
        {scan.issues ? scan.issues.length ? <details>
          <summary>12 görünümden {scan.issues.length} tanesinde taşma</summary>
          <ul>{scan.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>
        </details> : <p>12 görünümde taşma bulunmadı.</p>
          : scan.completed && <p>Ayrıntılı ölçüm yok.</p>}
        {scan.patch && <p>Düzeltme hazırlandı. Dosya GitHub’da 7 gün saklanır.</p>}
      </>}
    <a href={!query.isError && scan ? scan.url : history} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-primary underline">
      {!query.isError && scan?.patch ? 'Düzeltmeyi incele' : 'Tarama kaydını aç'} ↗
    </a>
  </section>
}
