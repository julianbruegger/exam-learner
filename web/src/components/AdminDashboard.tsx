import React, { useEffect, useState } from 'react'
import {
  AuthError,
  fetchMe,
  fetchUsers,
  fetchUserDetail,
  setUserRole,
  type AdminUser,
  type UserDetail,
  type CurvePoint,
} from '../lib/admin'

type Gate =
  | { status: 'loading' }
  | { status: 'denied'; reason: string }
  | { status: 'ok' }

const mono = 'font-mono text-[10px] tracking-[0.12em] uppercase'
const label = 'font-mono text-[9px] tracking-[0.15em] uppercase text-dim'

function fmtDate(s: string | null): string {
  if (!s) return '—'
  // MySQL returns "YYYY-MM-DD HH:MM:SS" (server-local). Treat as local time.
  const d = new Date(s.replace(' ', 'T'))
  return isNaN(d.getTime()) ? s : d.toLocaleString()
}

function fmtDay(s: string): string {
  const d = new Date(s + 'T00:00:00')
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function pct(n: number | null): string {
  return n === null ? '—' : `${Math.round(n * 100)}%`
}

export default function AdminDashboard() {
  const [gate, setGate] = useState<Gate>({ status: 'loading' })
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => {
    fetchMe()
      .then(me => setGate(me.isAdmin ? { status: 'ok' } : { status: 'denied', reason: 'not-admin' }))
      .catch(err =>
        setGate({ status: 'denied', reason: err instanceof AuthError && err.status === 401 ? 'anon' : 'not-admin' })
      )
  }, [])

  if (gate.status === 'loading') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className={`${mono} text-dim`}>Loading…</p>
      </div>
    )
  }

  if (gate.status === 'denied') {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-4">
        <h1 className="font-sans text-[32px] font-black uppercase leading-none tracking-tight">Restricted.</h1>
        <p className="text-sm text-muted max-w-xs leading-relaxed">
          {gate.reason === 'anon'
            ? 'You need to sign in with an admin account to view this page.'
            : 'This account does not have admin access.'}
        </p>
        <a href="/" className={`${mono} text-accent hover:opacity-80 transition-opacity`}>
          ← Back to portal
        </a>
      </div>
    )
  }

  return selected === null ? (
    <UsersView onSelect={setSelected} />
  ) : (
    <UserDetailView id={selected} onBack={() => setSelected(null)} />
  )
}

function UsersView({ onSelect }: { onSelect: (id: number) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  function load() {
    fetchUsers()
      .then(setUsers)
      .catch(err => setError(err.message ?? 'Failed to load users'))
  }

  useEffect(load, [])

  async function toggleRole(u: AdminUser, e: React.MouseEvent) {
    e.stopPropagation()
    const next = !u.isAdmin
    const verb = next ? 'Promote' : 'Demote'
    if (!confirm(`${verb} ${u.username} ${next ? 'to admin' : 'to a normal user'}?`)) return
    setBusyId(u.id)
    try {
      await setUserRole(u.id, next)
      setUsers(prev => prev?.map(x => (x.id === u.id ? { ...x, isAdmin: next } : x)) ?? null)
    } catch (err: any) {
      alert(err.message ?? 'Could not update role')
    } finally {
      setBusyId(null)
    }
  }

  if (error) return <Notice text={error} />
  if (!users) return <Centered text="Loading users…" />

  return (
    <section className="py-8">
      <Header title="Admin" subtitle={`${users.length} registered ${users.length === 1 ? 'user' : 'users'}`} />

      <div className="mt-8 space-y-2">
        {users.map(u => (
          <button
            key={u.id}
            onClick={() => onSelect(u.id)}
            className="w-full text-left border border-line bg-surface hover:border-line2 transition-colors p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-[15px] font-bold truncate">{u.username}</span>
                  {u.isAdmin && (
                    <span className={`${mono} text-accent border border-accent/40 px-1.5 py-0.5`}>Admin</span>
                  )}
                  {!u.emailVerified && (
                    <span className={`${mono} text-bad border border-bad/40 px-1.5 py-0.5`}>Unverified</span>
                  )}
                </div>
                <p className="text-xs text-dim truncate mt-1">{u.email ?? 'no email'}</p>
              </div>
              <span
                role="button"
                tabIndex={0}
                onClick={e => toggleRole(u, e)}
                className={`${mono} shrink-0 px-3 py-1.5 border transition-colors ${
                  u.isAdmin
                    ? 'border-line2 text-muted hover:text-bad hover:border-bad/50'
                    : 'border-line2 text-muted hover:text-accent hover:border-accent/50'
                } ${busyId === u.id ? 'opacity-40 pointer-events-none' : ''}`}
              >
                {busyId === u.id ? '…' : u.isAdmin ? 'Demote' : 'Promote'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Stat label="Logins" value={String(u.loginCount)} sub={fmtDate(u.lastLogin)} />
              <Stat label="Answers" value={String(u.answersTotal)} sub={`${u.questionsSeen} seen`} />
              <Stat label="Accuracy" value={pct(u.accuracy)} sub={`${u.answersCorrect}/${u.answersTotal}`} />
              <Stat label="Joined" value={fmtDay(u.createdAt.slice(0, 10))} sub="" />
            </div>
          </button>
        ))}
      </div>
    </section>
  )
}

function UserDetailView({ id, onBack }: { id: number; onBack: () => void }) {
  const [data, setData] = useState<UserDetail | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchUserDetail(id)
      .then(setData)
      .catch(err => setError(err.message ?? 'Failed to load user'))
  }, [id])

  if (error) return <Notice text={error} onBack={onBack} />
  if (!data) return <Centered text="Loading…" />

  const { user, logins, loginCount, learningCurve, exams, failedQuestions } = data
  const totalAnswers = learningCurve.reduce((a, p) => a + p.total, 0)
  const totalCorrect = learningCurve.reduce((a, p) => a + p.correct, 0)

  return (
    <section className="py-8">
      <button onClick={onBack} className={`${mono} text-dim hover:text-ink transition-colors mb-6`}>
        ← All users
      </button>

      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="font-sans text-[28px] font-black uppercase leading-none tracking-tight">{user.username}</h1>
        {user.isAdmin && <span className={`${mono} text-accent border border-accent/40 px-1.5 py-0.5`}>Admin</span>}
      </div>
      <p className="text-xs text-dim mt-2">
        {user.email ?? 'no email'} · joined {fmtDate(user.createdAt)}
      </p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Tile label="Logins" value={String(loginCount)} />
        <Tile label="Answers" value={String(totalAnswers)} />
        <Tile label="Accuracy" value={pct(totalAnswers ? totalCorrect / totalAnswers : null)} />
      </div>

      <Section title="Learning curve">
        {learningCurve.length === 0 ? (
          <Empty text="No answers recorded yet." />
        ) : (
          <LearningCurve points={learningCurve} />
        )}
      </Section>

      <Section title="Exams">
        {exams.length === 0 ? (
          <Empty text="No progress yet." />
        ) : (
          <div className="space-y-2">
            {exams.map(ex => (
              <div key={ex.examCode} className="border border-line bg-surface p-3">
                <div className="flex items-center justify-between">
                  <span className="font-sans text-sm font-bold uppercase">{ex.examCode}</span>
                  <span className={`${mono} text-dim`}>{ex.seen} seen · {ex.attempts} attempts</span>
                </div>
                <div className="mt-2 flex gap-4">
                  <span className={`${mono} text-ok`}>✓ {ex.correct}</span>
                  <span className={`${mono} text-bad`}>✗ {ex.incorrect}</span>
                  <span className={`${mono} text-dim`}>⚑ {ex.flagged}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title="Most-failed questions">
        {failedQuestions.length === 0 ? (
          <Empty text="No failed questions recorded." />
        ) : (
          <div className="space-y-1.5">
            {failedQuestions.map((q, i) => (
              <a
                key={i}
                href={q.questionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 border border-line bg-surface hover:border-line2 transition-colors p-2.5"
              >
                <span className="text-xs text-muted truncate">
                  <span className="text-dim uppercase mr-2">{q.examCode}</span>
                  {q.questionUrl.replace(/^https?:\/\/[^/]+/, '')}
                </span>
                <span className={`${mono} text-bad shrink-0`}>{q.fails}× failed</span>
              </a>
            ))}
          </div>
        )}
      </Section>

      <Section title={`Login history${loginCount > logins.length ? ` (last ${logins.length})` : ''}`}>
        {logins.length === 0 ? (
          <Empty text="No logins recorded." />
        ) : (
          <div className="space-y-1">
            {logins.map((l, i) => (
              <div key={i} className="flex items-center justify-between gap-3 py-1.5 border-b border-line">
                <span className="text-xs text-muted">{fmtDate(l.created_at)}</span>
                <span className={`${mono} text-dim truncate max-w-[45%]`} title={l.user_agent ?? ''}>
                  {l.ip ?? '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </section>
  )
}

// Minimal inline SVG chart: bars for daily answer volume, a line for accuracy.
function LearningCurve({ points }: { points: CurvePoint[] }) {
  const W = 100
  const H = 40
  const n = points.length
  const maxTotal = Math.max(...points.map(p => p.total), 1)
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W)
  const yAcc = (a: number) => H - a * H

  const linePts = points
    .filter(p => p.accuracy !== null)
    .map(p => `${x(points.indexOf(p)).toFixed(2)},${yAcc(p.accuracy as number).toFixed(2)}`)
    .join(' ')

  return (
    <div className="border border-line bg-surface p-4">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-32">
        {/* daily volume bars */}
        {points.map((p, i) => {
          const bh = (p.total / maxTotal) * H
          const bw = Math.max(W / n - 0.6, 0.6)
          return (
            <rect
              key={i}
              x={x(i) - bw / 2}
              y={H - bh}
              width={bw}
              height={bh}
              className="fill-line2"
            />
          )
        })}
        {/* accuracy line */}
        {linePts && (
          <polyline
            points={linePts}
            fill="none"
            className="stroke-accent"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      <div className="mt-3 flex items-center justify-between">
        <span className={label}>{fmtDay(points[0].day)}</span>
        <div className="flex gap-4">
          <span className={`${mono} text-accent`}>— accuracy</span>
          <span className={`${mono} text-dim`}>▮ volume</span>
        </div>
        <span className={label}>{fmtDay(points[n - 1].day)}</span>
      </div>
    </div>
  )
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="border-b border-line pb-6">
      <span className={`${label} block mb-3`}>Study Portal / Admin</span>
      <h1 className="font-sans text-[36px] font-black uppercase leading-none tracking-tight">{title}</h1>
      <p className="text-sm text-muted mt-3">{subtitle}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-8">
      <h2 className={`${label} mb-3`}>{title}</h2>
      {children}
    </div>
  )
}

function Stat({ label: l, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className={label}>{l}</div>
      <div className="font-sans text-sm font-bold mt-0.5">{value}</div>
      {sub && <div className="text-[10px] text-dimmer mt-0.5 truncate">{sub}</div>}
    </div>
  )
}

function Tile({ label: l, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-surface p-4 text-center">
      <div className="font-sans text-[26px] font-black leading-none">{value}</div>
      <div className={`${label} mt-2`}>{l}</div>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="text-xs text-dim border border-line bg-surface p-4">{text}</p>
}

function Centered({ text }: { text: string }) {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <p className={`${mono} text-dim`}>{text}</p>
    </div>
  )
}

function Notice({ text, onBack }: { text: string; onBack?: () => void }) {
  return (
    <div className="py-8">
      {onBack && (
        <button onClick={onBack} className={`${mono} text-dim hover:text-ink transition-colors mb-6`}>
          ← All users
        </button>
      )}
      <p className="text-sm text-bad border border-bad/40 bg-surface p-4">{text}</p>
    </div>
  )
}
