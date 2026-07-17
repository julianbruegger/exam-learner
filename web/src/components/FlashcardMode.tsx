import React, { useState, useEffect, useCallback } from 'react'
import type { Question, Status } from '../types'
import { getProgress, toggleFlag } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
}

type CardFilter = 'all' | 'unseen' | 'flagged' | 'incorrect'

export default function FlashcardMode({ questions, examCode }: Props) {
  const [filter, setFilter] = useState<CardFilter>('all')
  const [queue, setQueue] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [progress, setProgress] = useState<ReturnType<typeof getProgress>>({})

  const refreshProgress = useCallback(() => setProgress(getProgress(examCode)), [examCode])

  useEffect(() => {
    refreshProgress()
  }, [])

  useEffect(() => {
    const store = getProgress(examCode)
    const filtered =
      filter === 'all'
        ? questions
        : questions.filter(q => (store[q.url]?.status ?? 'unseen') === filter)
    setQueue(filtered)
    setIndex(0)
    setFlipped(false)
  }, [filter, questions])

  if (questions.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500">
        No questions loaded yet. Run the scraper and place the JSON in{' '}
        <code className="bg-gray-100 px-1 rounded">src/data/questions.json</code>.
      </div>
    )
  }

  if (queue.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500">
        No questions match this filter.{' '}
        <button onClick={() => setFilter('all')} className="text-blue-600 underline">
          Show all
        </button>
      </div>
    )
  }

  const q = queue[index]!
  const disputed = isDisputed(q)
  const topicNum = parseTopicNumber(q.question_no)
  const qNum = parseQuestionNumber(q.question_no)
  const currentStatus = progress[q.url]?.status ?? 'unseen'

  function handleFlag() {
    toggleFlag(examCode, q.url)
    refreshProgress()
  }

  function prev() {
    setIndex(i => Math.max(0, i - 1))
    setFlipped(false)
  }

  function next() {
    setIndex(i => Math.min(queue.length - 1, i + 1))
    setFlipped(false)
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Filter bar */}
      <div className="flex flex-wrap gap-2 text-sm">
        {(['all', 'unseen', 'flagged', 'incorrect'] as CardFilter[]).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-full border font-medium transition-colors ${
              filter === f
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="text-sm text-gray-500 flex items-center justify-between">
        <span>
          Card {index + 1} / {queue.length} &nbsp;·&nbsp; Topic {topicNum} Q{qNum}
        </span>
        <div className="flex gap-2">
          {disputed && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold bg-orange-100 text-orange-700 rounded-full border border-orange-300">
              ⚠ Disputed
            </span>
          )}
          {currentStatus !== 'unseen' && (
            <span
              className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-full border ${
                currentStatus === 'correct'
                  ? 'bg-green-100 text-green-700 border-green-300'
                  : currentStatus === 'incorrect'
                  ? 'bg-red-100 text-red-700 border-red-300'
                  : 'bg-yellow-100 text-yellow-700 border-yellow-300'
              }`}
            >
              {currentStatus}
            </span>
          )}
        </div>
      </div>

      {/* Card */}
      <div
        className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm min-h-64 cursor-pointer select-none"
        onClick={() => setFlipped(f => !f)}
      >
        {!flipped ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Question — tap to reveal answer</span>
            </div>
            <p className="text-gray-900 leading-relaxed">{cleanQuestion(q.question, q.options)}</p>
            <QuestionImages images={q.images} />
            {isVisualQuestion(q.options) ? (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                Visual / drag-and-drop question — flip to see discussion.
              </div>
            ) : (
              <div className="space-y-1.5">
                {Object.entries(q.options).map(([letter, text]) => (
                  <div key={letter} className="text-sm text-gray-700 px-3 py-2 bg-gray-50 rounded border border-gray-200">
                    <span className="font-semibold mr-1">{letter}.</span> {text}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4" onClick={e => e.stopPropagation()}>
            <span className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Answer</span>

            <div className="p-3 bg-green-50 border border-green-300 rounded-lg">
              <p className="font-bold text-green-900 text-lg">
                {q.community_answer || q.most_voted || '—'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Community Discussion</h3>
              <DiscussionPanel discussion={q.discussion} isDisputed={disputed} />
            </div>

            <div className="flex items-center justify-between pt-1">
              <a
                href={q.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-500 hover:underline"
              >
                View on ExamTopics →
              </a>
              <button
                onClick={handleFlag}
                className={`text-sm px-3 py-1 rounded border transition-colors ${
                  currentStatus === 'flagged'
                    ? 'bg-yellow-100 text-yellow-700 border-yellow-300'
                    : 'bg-white text-gray-600 border-gray-300 hover:border-yellow-400'
                }`}
              >
                {currentStatus === 'flagged' ? '🚩 Flagged' : '🚩 Flag'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex justify-between items-center">
        <button
          onClick={prev}
          disabled={index === 0}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          ← Prev
        </button>
        <button
          onClick={() => setFlipped(f => !f)}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          {flipped ? 'Show Question' : 'Reveal Answer'}
        </button>
        <button
          onClick={next}
          disabled={index >= queue.length - 1}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          Next →
        </button>
      </div>
    </div>
  )
}
