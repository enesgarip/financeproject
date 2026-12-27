import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

function worker() {
  const showNotification = vi.fn()
  const handlers: Record<string, (event: unknown) => void> = {}
  const self = {
    location: {origin:'https://local.test'},
    registration:{showNotification},
    addEventListener(name:string, handler:(event:unknown)=>void) { handlers[name] = handler },
    skipWaiting:vi.fn(),
  }
  const cache = new Map<string,Response>()
  const caches = {
    open: async () => ({addAll: (paths:string[]) => paths.forEach(path => cache.set(path,new Response('static'))) }),
    match: async (request:Request|string) => cache.get(typeof request === 'string' ? request : new URL(request.url).pathname),
  }
  runInNewContext(readFileSync('public/sw.js','utf8'), {self,caches,URL,Response,fetch:vi.fn().mockRejectedValue(new Error('offline'))})
  return {handlers, showNotification}
}

it('ilk kurulumda ağ kesilirse yenilenebilir sayfa sunar, API çağrılarına yanıt vermez', async () => {
  const {handlers} = worker()
  const waitUntil = vi.fn()
  handlers.install({waitUntil})
  await waitUntil.mock.calls[0][0]
  const respondWith = vi.fn()
  for (const path of ['/rest/v1/cards','/auth/v1/user','/login']) {
    handlers.fetch({request:{method:'GET',mode:'navigate',url:'https://local.test'+path},respondWith})
  }
  expect(respondWith).toHaveBeenCalledTimes(1)
  const result: Response = await respondWith.mock.calls[0][0]
  const html = await result.text()
  expect(html).toContain('Çevrimdışısın')
  expect(html).toContain('Tekrar dene')
  expect(html).not.toContain('<script')
})

it('eski sürümde sıraya alınmış ayrıntılı bildirimi gizler, hedefi korur', () => {
  const {handlers,showNotification} = worker()
  const push = (payload:object) => handlers.push({data:{json:()=>payload},waitUntil:vi.fn()})
  push({title:'Elektrik 7.613,48 ₺',body:'Özel bilgi',url:'/odemeler'})
  expect(showNotification.mock.calls[0][0]).toBe('Denge')
  expect(showNotification.mock.calls[0][1]).toMatchObject({data:{url:'/odemeler'}})
  expect(JSON.stringify(showNotification.mock.calls[0])).not.toMatch(/Elektrik|7\.613|Özel/)
  push({title:'Yarın planlı ödemen var',generic:true,url:'/odemeler'})
  expect(showNotification.mock.calls[1][0]).toBe('Yarın planlı ödemen var')
})
