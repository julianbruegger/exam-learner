import type { Question } from '../types'

const DISPUTE_KEYWORDS = [
  'wrong', 'incorrect', 'disagree', 'should be', 'actually',
  'not a', 'not b', 'not c', 'not d', 'not e',
]

export function isDisputed(q: Question): boolean {
  const votes = Object.values(q.vote_counts ?? {}).map(Number).filter(n => !isNaN(n))
  if (votes.length >= 2) {
    const sorted = [...votes].sort((a, b) => b - a)
    const total = sorted.reduce((s, v) => s + v, 0)
    if (total > 0) {
      const topShare = sorted[0] / total
      if (topShare < 0.65) return true
    }
  }
  const text = (q.discussion ?? []).join(' ').toLowerCase()
  return DISPUTE_KEYWORDS.some(kw => text.includes(kw))
}

export function parseTopicNumber(question_no: string): number {
  const m = question_no.match(/topic\s+(\d+)/i)
  return m ? parseInt(m[1], 10) : 0
}

export function parseQuestionNumber(question_no: string): number {
  const m = question_no.match(/question\s+(\d+)/i)
  return m ? parseInt(m[1], 10) : 0
}

export function getTopicList(questions: Question[]): number[] {
  return [...new Set(questions.map(q => parseTopicNumber(q.question_no)))].sort((a, b) => a - b)
}

export function cleanQuestion(question: string, options: Record<string, string>): string {
  let text = question.replace(/^(HOTSPOT|DRAG AND DROP|DRAG)\s*[-–]\s*/i, '').trim()

  const optionA = options['A']
  if (optionA) {
    const idx = text.indexOf(' A. ' + optionA)
    if (idx !== -1) return text.slice(0, idx).trim()
  }

  text = text.replace(/\s+(Hot Area|Drag and drop|Required Answer Area)\s*:.*$/i, '').trim()
  text = text.replace(/\s+Show Suggested Answer\s*$/i, '').trim()
  return text
}

export function isVisualQuestion(options: Record<string, string>): boolean {
  return Object.keys(options).length === 0
}

/** Returns a new array with the items randomly reordered (Fisher-Yates). */
export function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
