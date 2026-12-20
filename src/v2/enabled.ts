// Production opens the new interface without a special link. A tab can still
// opt out, and an explicit deployment flag can change the build default.
function enabled() {
  const url = new URL(window.location.href)
  const opt = url.searchParams.get('v2')
  const fallback = import.meta.env.VITE_DENGE_V2 ?? (import.meta.env.PROD ? '1' : '0')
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
