import React, { useState, useEffect, useCallback } from 'react'
import type { Question, Status } from '../types'
import { getProgress, getStats, resetProgress } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, getTopicList, cleanQuestion } from '../lib/utils'

type Props = {
  questions: Question[]
  examCode: string
}

const STATUS_COLORS: Record<Status, string> = {
  unseen: 'bg-gray-100 text-gray-600 border-gray-200',
  correct: 'bg-green-100 text-green-700 border-green-200',
  incorrect: 'bg-red-100 text-red-700 border-red-200',
  flagged: 'bg-yellow-100 text-yellow-700 border-yellow-200',
}

export default function QuestionList({ questions, examCode }: Props) {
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

  const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Stats */}
      {questions.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-900">Progress</h2>
            <button onClick={handleReset} className="text-xs text-red-500 hover:underline">
              Reset
            </button>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5 mb-3">
            <div className="bg-green-500 h-2.5 rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <div className="grid grid-cols-4 gap-3 text-center text-sm">
            {[
              { label: 'Correct', val: stats.correct, color: 'text-green-700' },
              { label: 'Incorrect', val: stats.incorrect, color: 'text-red-700' },
              { label: 'Flagged', val: stats.flagged, color: 'text-yellow-700' },
              { label: 'Unseen', val: stats.unseen, color: 'text-gray-600' },
            ].map(s => (
              <div key={s.label}>
                <div className={`font-bold text-lg ${s.color}`}>{s.val}</div>
                <div className="text-gray-500">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search questions…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 min-w-48 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={topicFilter}
          onChange={e => setTopicFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Topics</option>
          {topics.map(t => (
            <option key={t} value={t}>Topic {t}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as Status | 'all')}
          className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Status</option>
          <option value="unseen">Unseen</option>
          <option value="correct">Correct</option>
          <option value="incorrect">Incorrect</option>
          <option value="flagged">Flagged</option>
        </select>
      </div>

      {questions.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          No questions loaded yet. Run the scraper and rebuild the site.
        </div>
      )}

      {/* List */}
      <div className="text-sm text-gray-500">{filtered.length} question{filtered.length !== 1 ? 's' : ''}</div>
      <div className="space-y-2">
        {filtered.map((q, i) => {
          const qStatus = (progress as ReturnType<typeof getProgress>)[q.url]?.status ?? 'unseen'
          const disputed = isDisputed(q)
          const topicNum = parseTopicNumber(q.question_no)
          const qNum = parseQuestionNumber(q.question_no)
          const globalIndex = questions.indexOf(q)

          return (
            <div
              key={q.url}
              className="bg-white border border-gray-200 rounded-lg p-4 flex items-start gap-4 hover:border-blue-300 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs text-gray-500 font-medium">
                    T{topicNum} Q{qNum}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${STATUS_COLORS[qStatus]}`}>
                    {qStatus}
                  </span>
                  {disputed && (
                    <span className="text-xs px-2 py-0.5 rounded-full border font-medium bg-orange-100 text-orange-700 border-orange-200">
                      ⚠ disputed
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-800 line-clamp-2">{cleanQuestion(q.question, q.options)}</p>
              </div>
              <div className="flex flex-col gap-1 shrink-0">
                <a
                  href={`/quiz?start=${globalIndex}`}
                  className="text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors text-center"
                >
                  Quiz
                </a>
                <a
                  href={`/flashcards?start=${globalIndex}`}
                  className="text-xs px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:border-blue-400 transition-colors text-center"
                >
                  Card
                </a>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
