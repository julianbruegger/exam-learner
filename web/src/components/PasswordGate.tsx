import React, { useState, useEffect } from 'react'
import { EXAMS } from '../data/exams'
import { migrateLocalProgress } from '../lib/progress'

type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; username: string }
  | { status: 'unauthenticated' }

export default function PasswordGate() {
  const [auth, setAuth] = useState<AuthState>({ status: 'loading' })
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch('/auth/me.php', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.username) {
          setAuth({ status: 'authenticated', username: data.username })
          migrateLocalProgress(EXAMS.map(e => e.code))
        } else {
          setAuth({ status: 'unauthenticated' })
        }
      })
      .catch(() => setAuth({ status: 'unauthenticated' }))
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    const endpoint = mode === 'login' ? '/auth/login.php' : '/auth/register.php'
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Something went wrong')
      } else {
        // Reload so sibling islands (already mounted, possibly fetched
        // progress while unauthenticated) refetch with the new session.
        location.reload()
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  if (auth.status === 'authenticated') return null

  return (
    <div className="fixed inset-0 z-50 bg-bg flex items-center justify-center px-[22px]">
      {auth.status === 'loading' ? (
        <p className="font-mono text-[10px] tracking-[0.15em] uppercase text-dim">Loading…</p>
      ) : (
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <span className="block font-mono text-[10px] tracking-[0.2em] uppercase text-dim mb-4">Study Portal</span>
            <h1 className="font-sans text-[36px] font-black uppercase leading-none tracking-tight">
              {mode === 'login' ? 'Sign in.' : 'Sign up.'}
            </h1>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="block font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setError('') }}
                autoComplete="username"
                required
                className="w-full h-11 px-4 bg-surface border border-line text-ink text-sm outline-none focus:border-line2 transition-colors"
              />
            </div>
            <div>
              <label className="block font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setError('') }}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                className="w-full h-11 px-4 bg-surface border border-line text-ink text-sm outline-none focus:border-line2 transition-colors"
              />
            </div>
            {error && (
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-bad">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase disabled:opacity-40 transition-opacity"
            >
              {submitting ? '…' : mode === 'login' ? 'Enter' : 'Create Account'}
            </button>
          </form>
          <p className="text-center mt-6 font-mono text-[10px] tracking-[0.1em] uppercase text-dim">
            {mode === 'login' ? 'No account? ' : 'Have an account? '}
            <button
              type="button"
              onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError('') }}
              className="text-accent hover:opacity-80 transition-opacity"
            >
              {mode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
          <div className="pt-4 mt-4 border-t border-line">
            <button
              type="button"
              onClick={() => setAuth({ status: 'authenticated', username: 'Guest' })}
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
