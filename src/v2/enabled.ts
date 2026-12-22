// Legacy interface switches are only available on the local dev server.
function enabled() {
  const url = new URL(window.location.href)
  const opt = url.searchParams.get('v2')
  if (import.meta.env.PROD) {
    if (opt !== null) {
      url.searchParams.delete('v2')
      window.history.replaceState(window.history.state, '', url.href)
    }
    return true
  }
  const fallback = import.meta.env.VITE_DENGE_V2 ?? '0'
  let selected = opt
  try {
    if (opt === '1' || opt === '0') {
      sessionStorage.setItem('denge.interface', opt)
      url.searchParams.delete('v2')
      window.history.replaceState(window.history.state, '', url.href)
    } else {
      selected = sessionStorage.getItem('denge.interface')
    }
  } catch { /* A blocked storage area must not prevent login. */ }
  return selected === '1' || (selected !== '0' && fallback === '1')
}
export const v2 = typeof window !== 'undefined' && enabled()
