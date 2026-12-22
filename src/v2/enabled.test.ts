// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'

it('üretim eski sekme ve v2=0 tercihine rağmen güncel arayüzü korur', async () => {
  vi.stubEnv('PROD', true)
  try {
    sessionStorage.setItem('denge.interface','0')
    history.replaceState({}, '', '/?bolum=plan&v2=0#gun')
    expect((await import('./enabled')).v2).toBe(true)
    expect(location.search + location.hash).toBe('?bolum=plan#gun')
  } finally {
    vi.unstubAllEnvs()
    sessionStorage.removeItem('denge.interface')
    history.replaceState({}, '', '/')
  }
})
