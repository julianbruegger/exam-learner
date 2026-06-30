import type { ProgressStore, Status } from '../types'

function key(examCode: string) {
  return `progress_${examCode}`
}

export function getProgress(examCode: string): ProgressStore {
  if (typeof window === 'undefined') return {}
  try {
    return JSON.parse(localStorage.getItem(key(examCode)) ?? '{}')
  } catch {
    return {}
  }
}

export function setQuestionStatus(examCode: string, url: string, status: Status, lastAnswer: string) {
  const store = getProgress(examCode)
  const prev = store[url]
  store[url] = {
    status,
    lastAnswer,
    attempts: (prev?.attempts ?? 0) + 1,
  }
  localStorage.setItem(key(examCode), JSON.stringify(store))
}

export function toggleFlag(examCode: string, url: string) {
  const store = getProgress(examCode)
  const prev = store[url]
  const current = prev?.status ?? 'unseen'
  store[url] = {
    status: current === 'flagged' ? (prev?.lastAnswer ? 'correct' : 'unseen') : 'flagged',
    lastAnswer: prev?.lastAnswer ?? '',
    attempts: prev?.attempts ?? 0,
  }
  localStorage.setItem(key(examCode), JSON.stringify(store))
}

export function resetProgress(examCode: string) {
  localStorage.removeItem(key(examCode))
}

export function getStats(examCode: string, total: number) {
  const store = getProgress(examCode)
  const entries = Object.values(store)
  const correct = entries.filter(e => e.status === 'correct').length
  const incorrect = entries.filter(e => e.status === 'incorrect').length
  const flagged = entries.filter(e => e.status === 'flagged').length
  const seen = entries.filter(e => e.status !== 'unseen').length
  return { total, correct, incorrect, flagged, seen, unseen: total - seen }
}
