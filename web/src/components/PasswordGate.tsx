import React, { useState, useEffect } from 'react'
import { EXAMS } from '../data/exams'
import { migrateLocalProgress } from '../lib/progress'

type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; username: string }
  | { status: 'unauthenticated' }

type View = 'login' | 'register' | 'forgot' | 'resend'

export const GUEST_KEY = 'auth_guest'

const inputClass =
  'w-full h-11 px-4 bg-surface border border-line text-ink text-sm outline-none focus:border-line2 transition-colors'
const labelClass =
  'block font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2'

export default function PasswordGate() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' })
  const [view, setView] = useState<View>('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [banner, setBanner] = useState('')
  const [showResend, setShowResend] = useState(false)
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    // Surface the outcome of an email-confirmation link (?verified=1|0).
    const params = new URLSearchParams(window.location.search)
    if (params.has('verified')) {
      setBanner(
        params.get('verified') === '1'
          ? 'Email confirmed — you can sign in now.'
          : 'That confirmation link is invalid or has expired.'
      )
      params.delete('verified')
      const qs = params.toString()
      window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''))
    }

    const fallbackToGuestOrPrompt = () => {
      if (localStorage.getItem(GUEST_KEY) === '1') {
        setAuth({ status: 'authenticated', username: 'Guest' })
      } else {
        setAuth({ status: 'unauthenticated' })
      }
    }

    fetch('/auth/me.php', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.username) {
          // A real session wins over any lingering guest flag.
          localStorage.removeItem(GUEST_KEY)
          setAuth({ status: 'authenticated', username: data.username })
          migrateLocalProgress(EXAMS.map(e => e.code))
        } else {
          fallbackToGuestOrPrompt()
        }
      })
      .catch(fallbackToGuestOrPrompt)
  }, [])

  function resetFields() {
    setError('')
    setShowResend(false)
  }

  function goto(next: View) {
    resetFields()
    setNotice(null)
    setView(next)
  }

  async function submitLogin(e: React.FormEvent) {
    e.preventDefault()
    resetFields()
    setSubmitting(true)
    try {
      const res = await fetch('/auth/login.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
        if (data.unverified) setShowResend(true)
      } else {
        // Reload so sibling islands refetch progress with the new session.
        window.location.reload()
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  async function submitRegister(e: React.FormEvent) {
    e.preventDefault()
    resetFields()
    setSubmitting(true)
    try {
      const res = await fetch('/auth/register.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
      } else {
        setNotice({
          title: 'Check your email',
          body: `We sent a confirmation link to ${data.email ?? email}. Click it to activate your account, then sign in.`,
        })
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  async function submitEmailOnly(e: React.FormEvent, endpoint: string, done: { title: string; body: string }) {
    e.preventDefault()
    resetFields()
    setSubmitting(true)
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      await res.json().catch(() => null)
      // These endpoints always return 200 to avoid leaking account existence.
      setNotice(done)
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  function continueAsGuest() {
    localStorage.setItem(GUEST_KEY, '1')
    setAuth({ status: 'authenticated', username: 'Guest' })
  }

  if (auth.status === 'authenticated') return null

  const heading =
    view === 'login' ? 'Sign in.' :
    view === 'register' ? 'Sign up.' :
    view === 'forgot' ? 'Reset.' : 'Resend.'

  return (
    <div className="fixed inset-0 z-50 bg-bg flex items-center justify-center px-[22px]">
      {auth.status === 'loading' ? (
        <p className="font-mono text-[10px] tracking-[0.15em] uppercase text-dim">Loading…</p>
      ) : (
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <span className="block font-mono text-[10px] tracking-[0.2em] uppercase text-dim mb-4">Study Portal</span>
            <h1 className="font-sans text-[36px] font-black uppercase leading-none tracking-tight">{heading}</h1>
          </div>

          {banner && (
            <p className="mb-6 font-mono text-[10px] tracking-[0.1em] uppercase text-accent text-center">{banner}</p>
          )}

          {notice ? (
            <div className="text-center space-y-4">
              <p className="font-mono text-[11px] tracking-[0.12em] uppercase text-ink">{notice.title}</p>
              <p className="text-sm text-muted leading-relaxed">{notice.body}</p>
              <button
                type="button"
                onClick={() => goto('login')}
                className="w-full py-4 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase transition-opacity hover:opacity-90"
              >
                Back to sign in
              </button>
            </div>
          ) : view === 'forgot' ? (
            <form
              onSubmit={e =>
                submitEmailOnly(e, '/auth/request-reset.php', {
                  title: 'Check your email',
                  body: 'If that email is registered, a password-reset link is on its way. It expires in 1 hour.',
                })
              }
              className="space-y-3"
            >
              <p className="text-sm text-muted leading-relaxed mb-4">
                Enter your account email and we&rsquo;ll send you a link to choose a new password.
              </p>
              <EmailField value={email} onChange={setEmail} onEdit={() => setError('')} />
              {error && <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-bad">{error}</p>}
              <SubmitButton submitting={submitting} label="Send reset link" />
              <BackLink onClick={() => goto('login')} />
            </form>
          ) : view === 'resend' ? (
            <form
              onSubmit={e =>
                submitEmailOnly(e, '/auth/resend-verification.php', {
                  title: 'Check your email',
                  body: 'If that account still needs confirming, a fresh link is on its way.',
                })
              }
              className="space-y-3"
            >
              <p className="text-sm text-muted leading-relaxed mb-4">
                Enter the email you signed up with and we&rsquo;ll resend the confirmation link.
              </p>
              <EmailField value={email} onChange={setEmail} onEdit={() => setError('')} />
              {error && <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-bad">{error}</p>}
              <SubmitButton submitting={submitting} label="Resend confirmation" />
              <BackLink onClick={() => goto('login')} />
            </form>
          ) : (
            <form onSubmit={view === 'login' ? submitLogin : submitRegister} className="space-y-3">
              <div>
                <label className={labelClass}>Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError('') }}
                  autoComplete="username"
                  required
                  className={inputClass}
                />
              </div>

              {view === 'register' && (
                <EmailField value={email} onChange={setEmail} onEdit={() => setError('')} label="Email" />
              )}

              <div>
                <label className={labelClass}>Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                  required
                  className={inputClass}
                />
              </div>

              {error && <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-bad">{error}</p>}

              {showResend && (
                <button
                  type="button"
                  onClick={() => goto('resend')}
                  className="font-mono text-[10px] tracking-[0.1em] uppercase text-accent hover:opacity-80 transition-opacity"
                >
                  Resend confirmation email →
                </button>
              )}

              <SubmitButton
                submitting={submitting}
                label={view === 'login' ? 'Enter' : 'Create Account'}
              />

              {view === 'login' && (
                <button
                  type="button"
                  onClick={() => goto('forgot')}
                  className="block mx-auto font-mono text-[10px] tracking-[0.1em] uppercase text-dim hover:text-muted transition-colors"
                >
                  Forgot password?
                </button>
              )}
            </form>
          )}

          {!notice && (view === 'login' || view === 'register') && (
            <p className="text-center mt-6 font-mono text-[10px] tracking-[0.1em] uppercase text-dim">
              {view === 'login' ? 'No account? ' : 'Have an account? '}
              <button
                type="button"
                onClick={() => goto(view === 'login' ? 'register' : 'login')}
                className="text-accent hover:opacity-80 transition-opacity"
              >
                {view === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          )}

          <div className="mt-6 pt-4 border-t border-line">
            <button
              type="button"
              onClick={continueAsGuest}
              className="w-full py-2.5 px-4 font-mono text-[10px] tracking-[0.12em] uppercase text-dim hover:text-ink hover:bg-surface transition-colors"
            >
              Try without login →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function EmailField({
  value,
  onChange,
  onEdit,
  label = 'Email',
}: {
  value: string
  onChange: (v: string) => void
  onEdit: () => void
  label?: string
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>
      <input
        type="email"
        value={value}
        onChange={e => { onChange(e.target.value); onEdit() }}
        autoComplete="email"
        required
        className={inputClass}
      />
    </div>
  )
}

function SubmitButton({ submitting, label }: { submitting: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className="w-full py-4 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase disabled:opacity-40 transition-opacity"
    >
      {submitting ? '…' : label}
    </button>
  )
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="block mx-auto font-mono text-[10px] tracking-[0.1em] uppercase text-dim hover:text-muted transition-colors"
    >
      ← Back to sign in
    </button>
  )
}
