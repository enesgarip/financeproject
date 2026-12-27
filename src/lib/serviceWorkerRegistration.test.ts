// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './serviceWorkerRegistration'

const drafts = vi.hoisted(() => ({ hasUnsavedInput: vi.fn(), discardUnsavedInput: vi.fn() }))
vi.mock('./navigationSafety', () => drafts)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

function setup(dirty: boolean) {
  const worker = Object.assign(new EventTarget(), {
    controller: null as object | null,
    register: vi.fn().mockResolvedValue({}),
  })
  vi.stubGlobal('navigator', { serviceWorker: worker })
  drafts.hasUnsavedInput.mockReturnValue(dirty)
  const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
  registerServiceWorker()
  const update = () => {
    worker.controller = {}
    worker.dispatchEvent(new Event('controllerchange'))
  }
  update()
  expect(reload).not.toHaveBeenCalled()
  expect(document.querySelector('button')).toBeNull()
  update()
  update()
  return reload
}

it('ilk sahiplenmeyi sessiz geçirip temiz sekmeyi güncellemede bir kez yeniler', () => {
  expect(setup(false)).toHaveBeenCalledTimes(1)
})

it('ilk sekmedeki taslağı korur ve aynı güncelleme için tek uyarı verir', () => {
  const reload = setup(true)
  expect(document.querySelectorAll('button')).toHaveLength(1)
  const notice = document.querySelector('button')!
  expect(notice.textContent).toContain('Yeni sürüm hazır')
  vi.stubGlobal('confirm', vi.fn(() => false))
  notice.click()
  expect(drafts.discardUnsavedInput).not.toHaveBeenCalled()
  expect(reload).not.toHaveBeenCalled()
  drafts.hasUnsavedInput.mockReturnValue(false)
  notice.click()
  expect(reload).toHaveBeenCalledTimes(1)
})
