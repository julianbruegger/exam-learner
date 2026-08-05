import React, { useState, useEffect } from 'react'

const inputClass =
  'w-full h-11 px-4 bg-surface border border-line text-ink text-sm outline-none focus:border-line2 transition-colors'
const labelClass =
  'block font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2'

export default function ResetPassword() {
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token') ?? ''
    setToken(t)
    if (!t) setError('This reset link is missing its token.')
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/auth/reset.php', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
      } else {
        setDone(true)
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-bg flex items-center justify-center px-[22px]">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <span className="block font-mono text-[10px] tracking-[0.2em] uppercase text-dim mb-4">Study Portal</span>
          <h1 className="font-sans text-[36px] font-black uppercase leading-none tracking-tight">
            {done ? 'Done.' : 'New password.'}
          </h1>
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-muted leading-relaxed">
              Your password has been updated. You can now sign in with your new password.
            </p>
            <a
              href="/"
              className="block w-full py-4 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase transition-opacity hover:opacity-90"
            >
              Go to sign in
            </a>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className={labelClass}>New password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setError('') }}
                autoComplete="new-password"
                required
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Confirm password</label>
              <input
                type="password"
                value={confirm}
                onChange={e => { setConfirm(e.target.value); setError('') }}
                autoComplete="new-password"
                required
                className={inputClass}
              />
            </div>
            {error && <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-bad">{error}</p>}
            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full py-4 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase disabled:opacity-40 transition-opacity"
            >
              {submitting ? '…' : 'Update password'}
            </button>
            <a
              href="/"
              className="block mx-auto text-center font-mono text-[10px] tracking-[0.1em] uppercase text-dim hover:text-muted transition-colors"
            >
              ← Back to sign in
            </a>
          </form>
        )}
      </div>
    </div>
  )
}
