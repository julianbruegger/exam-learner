import React, { useState, useEffect, useCallback } from 'react'
import type { Question } from '../types'
import { setQuestionStatus } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
}

type Phase = 'config' | 'exam' | 'review'

type Answer = {
  selected: string | null
  flagged: boolean
}

const PASS_THRESHOLD = 0.70
const DEFAULT_COUNT = 50

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

export default function ExamMode({ questions, examCode }: Props) {
  const [phase, setPhase] = useState<Phase>('config')
  const [count, setCount] = useState(DEFAULT_COUNT)
  const [topicFilter, setTopicFilter] = useState<number | 'all'>('all')
  const [queue, setQueue] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Answer[]>([])
  const [current, setCurrent] = useState(0)
  const [reviewIndex, setReviewIndex] = useState(0)

  const topics = [...new Set(questions.map(q => parseTopicNumber(q.question_no)))].sort((a, b) => a - b)

  function startExam() {
    const pool = topicFilter === 'all'
      ? questions
      : questions.filter(q => parseTopicNumber(q.question_no) === topicFilter)
    const n = Math.min(count, pool.length)
    const selected = shuffle(pool).slice(0, n)
    setQueue(selected)
    setAnswers(selected.map(() => ({ selected: null, flagged: false })))
    setCurrent(0)
    setPhase('exam')
  }

  function selectAnswer(letter: string) {
    setAnswers(prev => prev.map((a, i) => i === current ? { ...a, selected: letter } : a))
  }

  function toggleFlag() {
    setAnswers(prev => prev.map((a, i) => i === current ? { ...a, flagged: !a.flagged } : a))
  }

  function goTo(idx: number) {
    setCurrent(Math.max(0, Math.min(queue.length - 1, idx)))
  }

  function submitExam() {
    // save results to progress store
    queue.forEach((q, i) => {
      const ans = answers[i]!
      if (ans.selected) {
        const correct = ans.selected === q.most_voted
        setQuestionStatus(examCode, q.url, correct ? 'correct' : 'incorrect', ans.selected)
      }
    })
    setReviewIndex(0)
    setPhase('review')
  }

  if (questions.length === 0) {
    return (
      <div className="text-center py-16 text-gray-500">
        No questions loaded yet. Run the scraper and rebuild the site.
      </div>
    )
  }

  if (phase === 'config') {
    return <ConfigScreen
      questions={questions}
      examCode={examCode}
      count={count}
      setCount={setCount}
      topicFilter={topicFilter}
      setTopicFilter={setTopicFilter}
      topics={topics}
      onStart={startExam}
    />
  }

  if (phase === 'review') {
    return <ReviewScreen
      queue={queue}
      answers={answers}
      reviewIndex={reviewIndex}
      setReviewIndex={setReviewIndex}
      onRestart={() => setPhase('config')}
    />
  }

  // exam phase
  const q = queue[current]!
  const ans = answers[current]!
  const answered = answers.filter(a => a.selected !== null).length
  const flagged = answers.filter(a => a.flagged).length

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-5 py-3 shadow-sm">
        <div className="flex gap-4 text-sm">
          <span className="font-semibold text-gray-900">{current + 1} / {queue.length}</span>
          <span className="text-green-700">{answered} answered</span>
          {flagged > 0 && <span className="text-yellow-600">🚩 {flagged} flagged</span>}
        </div>
        <button
          onClick={submitExam}
          className="px-4 py-1.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors"
        >
          Submit Exam
        </button>
      </div>

      {/* Question card */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-500 font-medium">
            Topic {parseTopicNumber(q.question_no)} · Q{parseQuestionNumber(q.question_no)}
          </span>
          <button
            onClick={toggleFlag}
            className={`text-sm px-3 py-1 rounded border transition-colors ${
              ans.flagged
                ? 'bg-yellow-100 text-yellow-700 border-yellow-300'
                : 'text-gray-500 border-gray-300 hover:border-yellow-400'
            }`}
          >
            {ans.flagged ? '🚩 Flagged' : '🚩 Flag'}
          </button>
        </div>

        <p className="text-gray-900 leading-relaxed">{cleanQuestion(q.question, q.options)}</p>

        <QuestionImages images={q.images} />

        {isVisualQuestion(q.options) ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 space-y-1">
            <p className="font-semibold">Visual / drag-and-drop question</p>
            <p className="text-amber-700">Can't be answered here. This question will be counted as skipped.</p>
            <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block text-blue-600 hover:underline text-xs">
              View on ExamTopics →
            </a>
          </div>
        ) : (
          <div className="space-y-2">
            {Object.entries(q.options).map(([letter, text]) => (
              <button
                key={letter}
                onClick={() => selectAnswer(letter)}
                className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors ${
                  ans.selected === letter
                    ? 'bg-blue-50 border-blue-500 text-blue-900 font-medium'
                    : 'bg-gray-50 border-gray-200 hover:border-blue-300 text-gray-800'
                }`}
              >
                <span className="font-semibold mr-2">{letter}.</span>{text}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Navigation + question map */}
      <div className="flex justify-between items-center">
        <button
          onClick={() => goTo(current - 1)}
          disabled={current === 0}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          ← Prev
        </button>
        <button
          onClick={() => goTo(current + 1)}
          disabled={current >= queue.length - 1}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          Next →
        </button>
      </div>

      {/* Question map */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
        <p className="text-xs text-gray-500 font-medium mb-3 uppercase tracking-wide">Question Map</p>
        <div className="flex flex-wrap gap-1.5">
          {queue.map((_, i) => {
            const a = answers[i]!
            let cls = 'w-8 h-8 text-xs font-semibold rounded flex items-center justify-center cursor-pointer transition-colors '
            if (i === current) cls += 'bg-blue-600 text-white'
            else if (a.flagged) cls += 'bg-yellow-200 text-yellow-800 border border-yellow-400'
            else if (a.selected) cls += 'bg-green-100 text-green-800 border border-green-300'
            else cls += 'bg-gray-100 text-gray-600 border border-gray-200 hover:border-blue-300'
            return (
              <button key={i} className={cls} onClick={() => goTo(i)}>
                {i + 1}
              </button>
            )
          })}
        </div>
        <div className="flex gap-4 mt-3 text-xs text-gray-500">
          <span><span className="inline-block w-3 h-3 rounded bg-green-100 border border-green-300 mr-1" />Answered</span>
          <span><span className="inline-block w-3 h-3 rounded bg-yellow-200 border border-yellow-400 mr-1" />Flagged</span>
          <span><span className="inline-block w-3 h-3 rounded bg-gray-100 border border-gray-200 mr-1" />Unanswered</span>
        </div>
      </div>
    </div>
  )
}

// ── Config screen ──────────────────────────────────────────────────────────────

function ConfigScreen({ questions, examCode: _examCode, count, setCount, topicFilter, setTopicFilter, topics, onStart }: {
  questions: Question[]
  examCode: string
  count: number
  setCount: (n: number) => void
  topicFilter: number | 'all'
  setTopicFilter: (t: number | 'all') => void
  topics: number[]
  onStart: () => void
}) {
  const pool = topicFilter === 'all'
    ? questions
    : questions.filter(q => parseTopicNumber(q.question_no) === topicFilter)
  const available = pool.length
  const actualCount = Math.min(count, available)

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="bg-white border border-gray-200 rounded-xl p-8 shadow-sm space-y-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900 mb-1">Exam Simulator</h2>
          <p className="text-sm text-gray-500">Simulates the real SC-100 exam experience. Answers are hidden until you submit.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Number of questions</label>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={10}
                max={Math.min(available, 100)}
                value={Math.min(count, available)}
                onChange={e => setCount(Number(e.target.value))}
                className="flex-1"
              />
              <span className="w-10 text-center font-bold text-blue-700">{actualCount}</span>
            </div>
            <p className="text-xs text-gray-400 mt-1">{available} questions available in this pool</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Topic filter</label>
            <select
              value={topicFilter}
              onChange={e => setTopicFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Topics (random mix)</option>
              {topics.map(t => <option key={t} value={t}>Topic {t} only</option>)}
            </select>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 space-y-1">
          <p className="font-semibold">Exam rules</p>
          <ul className="list-disc list-inside space-y-0.5 text-blue-700">
            <li>Answers are hidden until you submit</li>
            <li>You can flag questions to revisit</li>
            <li>Navigate freely with Prev / Next or the question map</li>
            <li>Passing score: <strong>70%</strong> (mirrors SC-100 requirement)</li>
          </ul>
        </div>

        <button
          onClick={onStart}
          className="w-full py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors text-lg"
        >
          Start Exam ({actualCount} questions)
        </button>
      </div>
    </div>
  )
}

// ── Review / score screen ──────────────────────────────────────────────────────

function ReviewScreen({ queue, answers, reviewIndex, setReviewIndex, onRestart }: {
  queue: Question[]
  answers: Answer[]
  reviewIndex: number
  setReviewIndex: (i: number) => void
  onRestart: () => void
}) {
  const [showDetail, setShowDetail] = useState(false)

  const correct = answers.filter((a, i) => a.selected === queue[i]!.most_voted).length
  const incorrect = answers.filter((a, i) => a.selected !== null && a.selected !== queue[i]!.most_voted).length
  const skipped = answers.filter(a => a.selected === null).length
  const score = correct / queue.length
  const passed = score >= PASS_THRESHOLD
  const pct = Math.round(score * 100)

  if (!showDetail) {
    return (
      <div className="max-w-lg mx-auto space-y-5">
        {/* Score card */}
        <div className={`rounded-2xl p-8 text-center shadow-sm border ${passed ? 'bg-green-50 border-green-300' : 'bg-red-50 border-red-300'}`}>
          <div className={`text-6xl font-black mb-2 ${passed ? 'text-green-700' : 'text-red-600'}`}>{pct}%</div>
          <div className={`text-2xl font-bold mb-1 ${passed ? 'text-green-700' : 'text-red-700'}`}>
            {passed ? 'PASSED' : 'FAILED'}
          </div>
          <div className="text-sm text-gray-500">Passing threshold: 70%</div>
        </div>

        {/* Breakdown */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-3xl font-bold text-green-700">{correct}</div>
              <div className="text-sm text-gray-500">Correct</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-red-600">{incorrect}</div>
              <div className="text-sm text-gray-500">Incorrect</div>
            </div>
            <div>
              <div className="text-3xl font-bold text-gray-400">{skipped}</div>
              <div className="text-sm text-gray-500">Skipped</div>
            </div>
          </div>

          {/* Score bar */}
          <div className="mt-5">
            <div className="w-full bg-gray-200 rounded-full h-3 relative">
              <div
                className={`h-3 rounded-full ${passed ? 'bg-green-500' : 'bg-red-500'}`}
                style={{ width: `${pct}%` }}
              />
              <div className="absolute top-0 h-3 border-l-2 border-dashed border-gray-500" style={{ left: '70%' }} />
            </div>
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>0%</span>
              <span className="text-gray-600 font-medium">70% pass</span>
              <span>100%</span>
            </div>
          </div>
        </div>

        {/* Per-question summary grid */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">Question Results</p>
          <div className="flex flex-wrap gap-1.5">
            {queue.map((q, i) => {
              const a = answers[i]!
              const isCorrect = a.selected === q.most_voted
              const isSkipped = a.selected === null
              let cls = 'w-8 h-8 text-xs font-semibold rounded flex items-center justify-center cursor-pointer '
              if (isSkipped) cls += 'bg-gray-100 text-gray-500 border border-gray-300'
              else if (isCorrect) cls += 'bg-green-100 text-green-800 border border-green-300'
              else cls += 'bg-red-100 text-red-700 border border-red-300'
              return (
                <button
                  key={i}
                  className={cls}
                  onClick={() => { setReviewIndex(i); setShowDetail(true) }}
                  title={isSkipped ? 'Skipped' : isCorrect ? 'Correct' : `You: ${a.selected} · Correct: ${q.most_voted}`}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <p className="text-xs text-gray-400 mt-2">Click any question to review it</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => { setReviewIndex(0); setShowDetail(true) }}
            className="flex-1 py-2.5 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            Review All Answers
          </button>
          <button
            onClick={onRestart}
            className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            New Exam
          </button>
        </div>
      </div>
    )
  }

  // Detail review view
  const q = queue[reviewIndex]!
  const a = answers[reviewIndex]!
  const isCorrect = a.selected === q.most_voted
  const isSkipped = a.selected === null
  const disputed = isDisputed(q)

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={() => setShowDetail(false)} className="text-sm text-blue-600 hover:underline">
          ← Back to results
        </button>
        <span className="text-sm text-gray-400">{reviewIndex + 1} / {queue.length}</span>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap gap-2">
          {isSkipped
            ? <span className="px-2 py-0.5 text-xs font-semibold bg-gray-100 text-gray-600 rounded-full border border-gray-300">Skipped</span>
            : isCorrect
              ? <span className="px-2 py-0.5 text-xs font-semibold bg-green-100 text-green-700 rounded-full border border-green-300">✓ Correct</span>
              : <span className="px-2 py-0.5 text-xs font-semibold bg-red-100 text-red-700 rounded-full border border-red-300">✗ Incorrect</span>
          }
          {disputed && (
            <span className="px-2 py-0.5 text-xs font-semibold bg-orange-100 text-orange-700 rounded-full border border-orange-300">⚠ Disputed</span>
          )}
        </div>

        <p className="text-gray-900 leading-relaxed">{cleanQuestion(q.question, q.options)}</p>

        <QuestionImages images={q.images} />

        {isVisualQuestion(q.options) ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 space-y-1">
            <p className="font-semibold">Visual / drag-and-drop question</p>
            <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block text-blue-600 hover:underline text-xs">
              View on ExamTopics →
            </a>
          </div>
        ) : (
          <div className="space-y-2">
            {Object.entries(q.options).map(([letter, text]) => {
              let cls = 'w-full text-left px-4 py-3 rounded-lg border text-sm '
              if (letter === q.most_voted) cls += 'bg-green-50 border-green-500 text-green-900 font-medium'
              else if (letter === a.selected && !isCorrect) cls += 'bg-red-50 border-red-400 text-red-800'
              else cls += 'bg-gray-50 border-gray-200 text-gray-500'
              return (
                <div key={letter} className={cls}>
                  <span className="font-semibold mr-2">{letter}.</span>{text}
                  {letter === q.most_voted && <span className="ml-2 text-xs text-green-700 font-semibold">✓ Correct</span>}
                  {letter === a.selected && !isCorrect && <span className="ml-2 text-xs text-red-600 font-semibold">✗ Your answer</span>}
                </div>
              )
            })}
          </div>
        )}

        <div>
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Community Discussion</h3>
          <DiscussionPanel discussion={q.discussion} isDisputed={disputed} />
        </div>

        <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block text-xs text-blue-500 hover:underline">
          View on ExamTopics →
        </a>
      </div>

      <div className="flex justify-between">
        <button
          onClick={() => setReviewIndex(i => Math.max(0, i - 1))}
          disabled={reviewIndex === 0}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          ← Prev
        </button>
        <button
          onClick={() => setReviewIndex(i => Math.min(queue.length - 1, i + 1))}
          disabled={reviewIndex >= queue.length - 1}
          className="px-5 py-2 rounded-lg border border-gray-300 text-sm font-medium disabled:opacity-40 hover:bg-gray-50 transition-colors"
        >
          Next →
        </button>
      </div>
    </div>
  )
}
