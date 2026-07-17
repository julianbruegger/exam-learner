import type { ProgressStore, Status } from '../types'

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, { credentials: 'same-origin', ...options })
  if (res.status === 401) return {} as T
  if (!res.ok) throw new Error(`Progress API error: ${res.status}`)
  return res.json()
}

export async function fetchProgress(examCode: string): Promise<ProgressStore> {
  return api<ProgressStore>(`/progress/get.php?exam=${encodeURIComponent(examCode)}`)
}

export async function fetchAllProgress(): Promise<Record<string, ProgressStore>> {
  return api<Record<string, ProgressStore>>('/progress/get.php')
}

export async function setQuestionStatus(examCode: string, url: string, status: Status, lastAnswer: string) {
  return api('/progress/set.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode, url, status, lastAnswer }),
  })
}

export async function toggleFlag(examCode: string, url: string) {
  return api('/progress/flag.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode, url }),
  })
}

export async function resetProgress(examCode: string) {
  return api('/progress/reset.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exam: examCode }),
  })
}

const MIGRATION_FLAG = 'progress_migrated_v1'

// One-time upload of any pre-existing localStorage progress (from before
// server-side sync existed) so it isn't lost when switching devices.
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
