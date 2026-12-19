// A tab can try the redesign without affecting other signed-in devices.
function enabled() {
  const opt = new URLSearchParams(window.location.search).get('v2')
  try {
    if (opt === '1' || opt === '0') sessionStorage.setItem('denge.interface', opt)
    return (sessionStorage.getItem('denge.interface') ?? import.meta.env.VITE_DENGE_V2) === '1'
  } catch { return opt === '1' || (opt !== '0' && import.meta.env.VITE_DENGE_V2 === '1') }
}
export const v2 = typeof window !== 'undefined' && enabled()
