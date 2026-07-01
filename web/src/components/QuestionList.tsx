import React, { useState, useEffect, useCallback } from 'react'
import type { Question, Status } from '../types'
import { getProgress, getStats, resetProgress } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, getTopicList, cleanQuestion } from '../lib/utils'

type Props = {
  questions: Question[]
  examCode: string
  examLabel: string
  examName: string
}

const STATUS_COLOR: Record<Status, string> = {
  unseen: 'text-dim',
  correct: 'text-ok',
  incorrect: 'text-bad',
  flagged: 'text-accent',
}

export default function QuestionList({ questions, examCode, examLabel, examName }: Props) {
  const [search, setSearch] = useState('')
  const [topicFilter, setTopicFilter] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all')
  const [progress, setProgress] = useState<ReturnType<typeof getProgress>>({})

  const refreshProgress = useCallback(() => setProgress(getProgress(examCode)), [examCode])

  useEffect(() => {
    refreshProgress()
    const onStorage = () => refreshProgress()
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const topics = getTopicList(questions)
  const stats = getStats(examCode, questions.length)
  const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0

  const filtered = questions.filter(q => {
    if (topicFilter !== 'all' && parseTopicNumber(q.question_no) !== topicFilter) return false
    const qStatus = progress[q.url]?.status ?? 'unseen'
    if (statusFilter !== 'all' && qStatus !== statusFilter) return false
    if (search) {
      const s = search.toLowerCase()
      if (!q.question.toLowerCase().includes(s) && !q.question_no.toLowerCase().includes(s)) return false
    }
    return true
  })

  function handleReset() {
    if (window.confirm('Reset all progress? This cannot be undone.')) {
      resetProgress(examCode)
      refreshProgress()
    }
  }

  if (questions.length === 0) {
    return (
      <div className="py-16 text-center font-mono text-[10px] tracking-[0.15em] uppercase text-dim">
        No questions loaded yet.
      </div>
    )
  }

  return (
    <div className="py-7 pb-20">
      <div className="flex items-center justify-between mb-10">
        <a href="/" className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors">
          ← Exams
        </a>
        <button onClick={handleReset} className="font-mono text-[10px] tracking-[0.15em] uppercase text-dim hover:text-bad transition-colors">
          Reset
        </button>
      </div>

      <h1 className="font-sans text-[clamp(48px,13vw,64px)] font-black uppercase leading-[1.0] tracking-tighter mb-2">
        {examLabel}
      </h1>
      <p className="text-[13px] text-muted mb-7">{examName}</p>

      <div className="grid grid-cols-4 border border-line mb-7">
        {[
          { label: 'OK', val: stats.correct, color: 'text-ok' },
          { label: 'WRONG', val: stats.incorrect, color: 'text-bad' },
          { label: 'FLAG', val: stats.flagged, color: 'text-accent' },
          { label: 'NEW', val: stats.unseen, color: 'text-muted' },
        ].map((s, i) => (
          <div key={s.label} className={`py-4 px-2.5 text-center ${i < 3 ? 'border-r border-line' : ''}`}>
            <div className={`font-mono text-[22px] font-bold ${s.color}`}>{s.val}</div>
            <div className="font-mono text-[9px] text-dim tracking-[0.1em] uppercase mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="h-px bg-line relative mb-7">
        <div className="absolute left-0 top-0 h-px bg-accent" style={{ width: `${pct}%` }} />
      </div>

      <div className="flex border border-line mb-7">
        <a href={`/${examCode}/quiz`} className="flex-1 py-3 px-2 text-center font-mono text-[10px] tracking-[0.1em] uppercase text-accent border-r border-line">
          Quiz
        </a>
        <a href={`/${examCode}/flashcards`} className="flex-1 py-3 px-2 text-center font-mono text-[10px] tracking-[0.1em] uppercase text-muted border-r border-line">
          Cards
        </a>
        <a href={`/${examCode}/exam`} className="flex-1 py-3 px-2 text-center font-mono text-[10px] tracking-[0.1em] uppercase text-muted">
          Exam
        </a>
      </div>

      <input
        type="text"
        placeholder="Search questions…"
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full h-11 px-4 bg-surface border border-line border-b-0 text-ink text-sm outline-none"
      />
      <div className="flex mb-6">
        <select
          value={topicFilter}
          onChange={e => setTopicFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="flex-1 h-10 px-3 bg-surface border border-line border-r-0 text-muted font-mono text-[10px] tracking-[0.08em] uppercase outline-none"
        >
          <option value="all">All Topics</option>
          {topics.map(t => (
            <option key={t} value={t}>Topic {t}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as Status | 'all')}
          className="flex-1 h-10 px-3 bg-surface border border-line text-muted font-mono text-[10px] tracking-[0.08em] uppercase outline-none"
        >
          <option value="all">All</option>
          <option value="unseen">Unseen</option>
          <option value="correct">Correct</option>
          <option value="incorrect">Wrong</option>
          <option value="flagged">Flagged</option>
        </select>
      </div>

      <div className="font-mono text-[10px] tracking-[0.1em] uppercase text-dim mb-3">
        {filtered.length} question{filtered.length !== 1 ? 's' : ''}
      </div>

      <div className="border-t border-line">
        {filtered.map(q => {
          const qStatus = progress[q.url]?.status ?? 'unseen'
          const disputed = isDisputed(q)
          const topicNum = parseTopicNumber(q.question_no)
          const qNum = parseQuestionNumber(q.question_no)
          const globalIndex = questions.indexOf(q)

          return (
            <div key={q.url} className="flex items-center gap-3 py-3.5 border-b border-surface">
              <div className="flex-1 min-w-0">
                <div className="flex gap-2 items-center mb-1">
                  <span className="font-mono text-[10px] text-dim">
                    T{topicNum}·Q{String(qNum).padStart(2, '0')}
                  </span>
                  <span className={`font-mono text-[9px] tracking-[0.1em] uppercase ${STATUS_COLOR[qStatus]}`}>
                    {qStatus}
                  </span>
                  {disputed && (
                    <span className="font-mono text-[9px] tracking-[0.1em] uppercase text-accent">disputed</span>
                  )}
                </div>
                <p className="text-[12px] text-muted whitespace-nowrap overflow-hidden text-ellipsis">
                  {cleanQuestion(q.question, q.options)}
                </p>
              </div>
              <a
                href={`/${examCode}/quiz?start=${globalIndex}`}
                className="shrink-0 font-mono text-[9px] tracking-[0.1em] uppercase text-accent border border-accent/40 py-2.5 px-2.5"
              >
                Quiz
              </a>
            </div>
          )
        })}
      </div>
    </div>
  )
}
