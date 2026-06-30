import React, { useState, useEffect, type ReactNode } from 'react'

const AUTH_KEY = 'site_auth'
const PASSWORD = import.meta.env.PUBLIC_SITE_PASSWORD as string

type Props = { children: ReactNode }

export default function PasswordGate({ children }: Props) {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [input, setInput] = useState('')
  const [error, setError] = useState(false)

  useEffect(() => {
    setAuthed(sessionStorage.getItem(AUTH_KEY) === 'ok')
  }, [])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (input === PASSWORD) {
      sessionStorage.setItem(AUTH_KEY, 'ok')
      setAuthed(true)
    } else {
      setError(true)
      setInput('')
    }
  }

  if (authed === null) return null

  if (!authed) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 shadow-sm w-full max-w-sm space-y-6">
          <div className="text-center">
            <div className="text-4xl mb-3">🔒</div>
            <h1 className="text-xl font-bold text-gray-900">Study Portal</h1>
            <p className="text-sm text-gray-500 mt-1">Enter the access password to continue</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <input
              type="password"
              value={input}
              onChange={e => { setInput(e.target.value); setError(false) }}
              placeholder="Password"
              autoFocus
              className={`w-full px-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                error ? 'border-red-400 bg-red-50' : 'border-gray-300'
              }`}
            />
            {error && <p className="text-xs text-red-600">Incorrect password</p>}
            <button
              type="submit"
              className="w-full py-2.5 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              Enter
            </button>
          </form>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
