import { v2 } from '../v2/enabled'
import { useTheme } from '../hooks/useTheme'
import { useEffect, useState } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Navigate, useLocation, type Location } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { AppMark } from '../components/AppMark'
import './LoginPage.css'

function authErrorMessage(error: unknown) {
  const code = error instanceof Error && 'code' in error ? error.code : null
  switch (code) {
    case 'invalid_credentials': return 'E-posta adresini ve şifreni kontrol edip yeniden dene.'
    case 'email_not_confirmed': return 'Giriş yapmadan önce gelen kutundaki bağlantıyla e-posta adresini doğrula.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Çok sık deneme yapıldı. Biraz bekleyip yeniden dene.'
    case 'weak_password': return 'Daha uzun ve tahmin edilmesi zor bir şifre seç.'
    case 'email_address_invalid': return 'Geçerli bir e-posta adresi gir.'
    case 'user_already_exists': return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.'
    case 'signup_disabled': return 'Şu anda yeni hesap kaydı kapalı. Mevcut hesabınla giriş yapabilirsin.'
    default: return 'İşlem tamamlanamadı. Bağlantını kontrol edip yeniden dene.'
  }
}

export function LoginPage() {
  useTheme()
  const { signIn, signUp, user } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const registering = mode === 'register'
  const heading = registering ? 'Hesap oluştur' : 'Giriş yap'

  useEffect(() => {
    if (!user) document.title = heading + ' · Denge'
  }, [heading, user])

  if (user) {
    const from = (location.state as { from?: Location } | null)?.from
    return <Navigate to={from ?? '/'} replace />
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedEmail = email.trim()
    const trimmedFullName = fullName.trim()

    if (registering && !trimmedFullName) {
      setMessage({ text: 'Ad soyad alanı zorunlu.', tone: 'error' })
      return
    }

    setPasswordVisible(false)
    setSubmitting(true)
    setMessage(null)
    try {
      if (registering) {
        await signUp(trimmedEmail, password, trimmedFullName)
        setMessage({ text: 'Kayıt başarılı. E-posta onayı açıksa gelen kutunu kontrol et.', tone: 'success' })
      } else {
        await signIn(trimmedEmail, password)
      }
    } catch (error) {
      setMessage({ text: authErrorMessage(error), tone: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main data-interface={v2 ? 'v2' : undefined} className="grid min-h-dvh bg-raised text-ink lg:grid-cols-[1fr_1fr]">
      <div className="flex min-w-0 flex-col justify-center px-6 py-10 sm:px-12 sm:py-14 xl:px-20">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center gap-3">
            <AppMark className="size-10" />
            <span className="font-display text-xl font-extrabold tracking-tight">Denge</span>
          </div>

          <h1 id="login-title" className="mt-9 font-display text-4xl font-extrabold tracking-[-0.05em] sm:mt-12">{heading}</h1>
          <p className="mt-3 text-sm leading-6 text-ink-muted">
            {registering ? 'Kişisel finans takibin için bir hesap aç.' : 'Finans özetini görmek için hesabına giriş yap.'}
          </p>

          <form aria-labelledby="login-title" onSubmit={handleSubmit} className="mt-8 grid gap-5">
            {registering ? (
              <label className="grid gap-2 text-sm font-semibold">
                Ad soyad
                <Input required type="text" autoComplete="name" value={fullName} onChange={event => setFullName(event.target.value)} className="h-12" />
              </label>
            ) : null}

            <label className="grid gap-2 text-sm font-semibold">
              E-posta adresi
              <Input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="h-12" />
            </label>

            <div className="grid gap-2 text-sm font-semibold">
              <label htmlFor="auth-password">Şifre</label>
              <div className="relative">
                <Input
                  id="auth-password"
                  required
                  minLength={6}
                  type={passwordVisible ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  className="h-12 pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={passwordVisible ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  disabled={submitting}
                  onClick={() => setPasswordVisible(visible => !visible)}
                  className="absolute inset-y-0.5 right-0.5 size-11 text-ink-muted"
                >
                  {passwordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
            </div>

            {message ? (
              <p role={message.tone === 'error' ? 'alert' : 'status'} className={message.tone === 'error'
                ? 'rounded-xl border border-destructive/25 bg-destructive/8 p-3 text-sm text-destructive'
                : 'rounded-xl border border-success/25 bg-success/8 p-3 text-sm text-success'}>
                {message.text}
              </p>
            ) : null}

            <Button type="submit" disabled={submitting} className="h-12 w-full">
              {submitting ? (registering ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…') : heading}
              {!submitting ? <ArrowRight data-icon="inline-end" aria-hidden="true" /> : null}
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => {
                setMode(registering ? 'login' : 'register')
                setPassword('')
                setPasswordVisible(false)
                setMessage(null)
              }}
              className="min-h-11 h-auto justify-self-center whitespace-normal text-center text-ink-muted"
            >
              {registering ? 'Zaten hesabım var, giriş yap' : 'Yeni hesap oluştur'}
            </Button>
          </form>
        </div>
      </div>

      <aside className="login-product-panel relative hidden min-w-0 flex-col justify-end overflow-hidden px-12 py-16 text-white lg:flex xl:px-18">
        <div className="login-product-graphic pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="login-product-orbits" />
        </div>
        <p className="relative max-w-lg font-display text-[clamp(3rem,5vw,5.25rem)] font-bold leading-[1.02] tracking-[-0.07em]">
          Kişisel finansın tek yerde
        </p>
        <p className="relative mt-6 max-w-sm text-base leading-7 text-[#cad7f7]">
          Aylık harcamalarını, hesap bakiyelerini ve yaklaşan ödemelerini takip et.
        </p>
      </aside>
    </main>
  )
}
