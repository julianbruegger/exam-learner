import React, { useState, useEffect } from 'react'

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
        setAuth(
          data?.username
            ? { status: 'authenticated', username: data.username }
            : { status: 'unauthenticated' }
        )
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
        setAuth({ status: 'authenticated', username: data.username })
      }
    } catch {
      setError('Network error')
    } finally {
      setSubmitting(false)
    }
  }

  if (auth.status === 'authenticated') return null

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex items-center justify-center px-4">
      {auth.status === 'loading' ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-8 w-full max-w-sm space-y-6">
          <div className="text-center">
            <div className="text-3xl mb-3">🔒</div>
            <h1 className="text-xl font-bold text-gray-900">Study Portal</h1>
            <p className="text-sm text-gray-500 mt-1">
              {mode === 'login' ? 'Sign in to continue' : 'Create an account'}
            </p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setError('') }}
                autoComplete="username"
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => { setPassword(e.target.value); setError('') }}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 px-4 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {submitting ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <p className="text-xs text-center text-gray-500">
            {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <button
              type="button"
              onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError('') }}
              className="text-blue-600 hover:underline"
            >
              {mode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
          <div className="pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setAuth({ status: 'authenticated', username: 'Guest' })}
              className="w-full py-2 px-4 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
            >
              Try without login →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
