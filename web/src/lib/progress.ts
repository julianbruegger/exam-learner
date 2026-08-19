import type { ProgressEntry, ProgressStore, Status } from '../types'

// The progress API lives server-side and requires a signed-in account. Guests
// ("Try without login") have no server session, so every request comes back
// 401. Rather than silently dropping their progress — the state before it moved
// off localStorage — we mirror each operation into localStorage for anyone the
// server treats as unauthenticated, reusing the same `progress_<exam>` keys the
// one-time migration reads so it uploads if the guest later signs in.

const LOCAL_PREFIX = 'progress_'

// Local entries carry one extra field (the pre-flag grade) so unflagging can
// restore 'correct'/'incorrect' exactly, matching the server's flag.php.
type LocalEntry = ProgressEntry & { preFlagStatus?: Status }
type LocalStore = Record<string, LocalEntry>

// Once the server has told us there is no session, stop round-tripping every
// write through it. A successful sign-in reloads the page, which resets this.
let knownUnauth = false

type ApiResult<T> = { unauth: true; data: null } | { unauth: false; data: T }

async function api<T>(path: string, options?: RequestInit): Promise<ApiResult<T>> {
  if (knownUnauth) return { unauth: true, data: null }
  const res = await fetch(path, { credentials: 'same-origin', ...options })
  if (res.status === 401) {
    knownUnauth = true
    return { unauth: true, data: null }
  }
  if (!res.ok) throw new Error(`Progress API error: ${res.status}`)
  return { unauth: false, data: (await res.json()) as T }
}

function hasLocalStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage
}

function readLocal(examCode: string): LocalStore {
  if (!hasLocalStorage()) return {}
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + examCode)
    return raw ? (JSON.parse(raw) as LocalStore) : {}
  } catch {
    return {}
  }
}

function writeLocal(examCode: string, store: LocalStore): void {
  if (!hasLocalStorage()) return
  try {
    localStorage.setItem(LOCAL_PREFIX + examCode, JSON.stringify(store))
  } catch {
    /* storage full or disabled — nothing more we can do */
  }
}

export async function fetchProgress(examCode: string): Promise<ProgressStore> {
  const res = await api<ProgressStore>(`/progress/get.php?exam=${encodeURIComponent(examCode)}`)
  return res.unauth ? readLocal(examCode) : res.data ?? {}
}

export async function fetchAllProgress(): Promise<Record<string, ProgressStore>> {
  const res = await api<Record<string, ProgressStore>>('/progress/get.php')
  if (!res.unauth) return res.data ?? {}

  // Rebuild the per-exam map from every `progress_<exam>` key in localStorage.
  const all: Record<string, ProgressStore> = {}
  if (!hasLocalStorage()) return all
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(LOCAL_PREFIX)) continue
    const examCode = key.slice(LOCAL_PREFIX.length)
    all[examCode] = readLocal(examCode)
  }
  return all
}

export async function setQuestionStatus(examCode: string, url: string, status: Status, lastAnswer: string) {
  const res = await api('/progress/set.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode, url, status, lastAnswer }),
  })
  if (!res.unauth) return res.data

  const store = readLocal(examCode)
  const prev = store[url]
  const entry: LocalEntry = { status, lastAnswer, attempts: (prev?.attempts ?? 0) + 1 }
  store[url] = entry
  writeLocal(examCode, store)
  return entry
}

export async function toggleFlag(examCode: string, url: string) {
  const res = await api('/progress/flag.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode, url }),
  })
  if (!res.unauth) return res.data

  // Mirror flag.php: flagging stashes the current grade, unflagging restores it.
  const store = readLocal(examCode)
  const prev = store[url] ?? { status: 'unseen' as Status, lastAnswer: '', attempts: 0 }
  let status: Status
  let preFlagStatus: Status
  if (prev.status === 'flagged') {
    status = prev.preFlagStatus ?? 'unseen'
    preFlagStatus = 'unseen'
  } else {
    status = 'flagged'
    preFlagStatus = prev.status
  }
  const entry: LocalEntry = { status, lastAnswer: prev.lastAnswer, attempts: prev.attempts, preFlagStatus }
  store[url] = entry
  writeLocal(examCode, store)
  return entry
}

export async function resetProgress(examCode: string) {
  const res = await api('/progress/reset.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode }),
  })
  if (!res.unauth) return res.data

  if (hasLocalStorage()) localStorage.removeItem(LOCAL_PREFIX + examCode)
  return {}
}

const MIGRATION_FLAG = 'progress_migrated_v1'

// One-time upload of any pre-existing localStorage progress (from before
// server-side sync existed, or accumulated while browsing as a guest) so it
// isn't lost when signing in or switching devices.
export async function migrateLocalProgress(examCodes: string[]): Promise<void> {
  if (typeof window === 'undefined') return
  if (localStorage.getItem(MIGRATION_FLAG)) return

  for (const code of examCodes) {
    const raw = localStorage.getItem(`progress_${code}`)
    if (!raw) continue

    let store: ProgressStore
    try {
      store = JSON.parse(raw)
    } catch {
      continue
    }

    for (const [url, entry] of Object.entries(store)) {
      if (entry.status === 'unseen') continue
      await setQuestionStatus(code, url, entry.status, entry.lastAnswer)
    }
  }

  localStorage.setItem(MIGRATION_FLAG, '1')
  for (const code of examCodes) {
    localStorage.removeItem(`progress_${code}`)
  }
}

export function getStats(store: ProgressStore, total: number) {
  const entries = Object.values(store)
  const correct = entries.filter(e => e.status === 'correct').length
  const incorrect = entries.filter(e => e.status === 'incorrect').length
  const flagged = entries.filter(e => e.status === 'flagged').length
  const seen = entries.filter(e => e.status !== 'unseen').length
  return { total, correct, incorrect, flagged, seen, unseen: total - seen }
}
