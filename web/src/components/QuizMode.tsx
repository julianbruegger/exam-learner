import React, { useState, useEffect, useCallback } from 'react'
import type { Question, Status } from '../types'
import { getProgress, setQuestionStatus, toggleFlag } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
  initialFilter?: Status | 'all'
}

export default function QuizMode({ questions, examCode, initialFilter = 'all' }: Props) {
  const [filter, setFilter] = useState<Status | 'all'>(initialFilter)
  const [queue, setQueue] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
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
    setSelected(null)
    setRevealed(false)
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
        No questions match the current filter.{' '}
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
  const totalVotes = Object.values(q.vote_counts ?? {}).reduce((s, v) => s + Number(v), 0)
  const currentStatus = (progress as ReturnType<typeof getProgress>)[q.url]?.status ?? 'unseen'
  const visual = isVisualQuestion(q.options)

  function handleSelect(letter: string) {
    if (revealed) return
    setSelected(letter)
  }

  function handleReveal() {
    if (!selected || revealed) return
    setRevealed(true)
    const isCorrect = selected === q.most_voted
    setQuestionStatus(examCode, q.url, isCorrect ? 'correct' : 'incorrect', selected)
    refreshProgress()
  }

  function handleNext() {
    setIndex(i => i + 1)
    setSelected(null)
    setRevealed(false)
  }

  function handleFlag() {
    toggleFlag(examCode, q.url)
    refreshProgress()
  }

  const isLast = index >= queue.length - 1

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Filter bar */}
      <div className="flex flex-wrap gap-2 text-sm">
        {(['all', 'unseen', 'incorrect', 'flagged'] as const).map(f => (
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

      {/* Progress counter */}
      <div className="text-sm text-gray-500">
        Question {index + 1} / {queue.length} &nbsp;·&nbsp; Topic {topicNum} Q{qNum}
      </div>

      {/* Question card */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5">
        {/* Badges */}
        <div className="flex flex-wrap gap-2">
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

        {/* Question text */}
        <p className="text-gray-900 leading-relaxed">{cleanQuestion(q.question, q.options)}</p>

        {/* Exhibit / visual images */}
        <QuestionImages images={q.images} />

        {/* Options */}
        {visual ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 space-y-2">
            <p className="font-semibold">Visual / drag-and-drop question</p>
            <p className="text-amber-700">
              {q.images && q.images.length > 0
                ? 'The answer is shown in the image(s) above. See the discussion for details.'
                : "The answer requires an image that can't be shown here. See the discussion below or view the original."}
            </p>
            <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block text-blue-600 hover:underline text-xs">
              View on ExamTopics →
            </a>
          </div>
        ) : (
          <div className="space-y-2">
            {Object.entries(q.options).map(([letter, text]) => {
              let style =
                'w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors '
              if (!revealed) {
                style +=
                  selected === letter
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-medium'
                    : 'bg-gray-50 border-gray-200 hover:border-blue-300 text-gray-800 cursor-pointer'
              } else {
                if (letter === q.most_voted) {
                  style += 'bg-green-50 border-green-500 text-green-900 font-medium'
                } else if (letter === selected && letter !== q.most_voted) {
                  style += 'bg-red-50 border-red-400 text-red-800'
                } else {
                  style += 'bg-gray-50 border-gray-200 text-gray-500'
                }
              }
              return (
                <button key={letter} className={style} onClick={() => handleSelect(letter)}>
                  <span className="font-semibold mr-2">{letter}.</span>
                  {text}
                </button>
              )
            })}
          </div>
        )}

        {/* Reveal / Next */}
        {!revealed ? (
          <button
            onClick={visual ? () => setRevealed(true) : handleReveal}
            disabled={!visual && !selected}
            className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm disabled:opacity-40 hover:bg-blue-700 transition-colors"
          >
            {visual ? 'Show Discussion' : 'Reveal Answer'}
          </button>
        ) : (
          <div className="space-y-4">
            {/* Community answer + votes */}
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-500 uppercase tracking-wide">Community answer</span>
                  <p className="font-bold text-gray-900 mt-0.5">{q.community_answer || q.most_voted || '—'}</p>
                </div>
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

              {/* Vote bar chart */}
              {totalVotes > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-gray-500">Community votes ({totalVotes} total)</p>
                  {Object.entries(q.vote_counts ?? {})
                    .sort(([, a], [, b]) => Number(b) - Number(a))
                    .map(([letter, count]) => {
                      const pct = Math.round((Number(count) / totalVotes) * 100)
                      return (
                        <div key={letter} className="flex items-center gap-2 text-xs">
                          <span className="w-4 font-semibold text-gray-700">{letter}</span>
                          <div className="flex-1 bg-gray-200 rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${
                                letter === q.most_voted ? 'bg-green-500' : 'bg-gray-400'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-10 text-right text-gray-600">{pct}%</span>
                        </div>
                      )
                    })}
                </div>
              )}
            </div>

            {/* Discussion */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-2">Community Discussion</h3>
              <DiscussionPanel discussion={q.discussion} isDisputed={disputed} />
            </div>

            <a
              href={q.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs text-blue-500 hover:underline"
            >
              View on ExamTopics →
            </a>

            {isLast ? (
              <div className="text-center text-green-700 font-semibold py-2">
                You've completed all questions in this filter!
              </div>
            ) : (
              <button
                onClick={handleNext}
                className="w-full py-2.5 rounded-lg bg-gray-800 text-white font-semibold text-sm hover:bg-gray-900 transition-colors"
              >
                Next Question →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
