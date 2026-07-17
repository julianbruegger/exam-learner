import React, { useState } from 'react'
import type { Question } from '../types'
import { setQuestionStatus } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
  examLabel: string
}

type Phase = 'config' | 'exam' | 'review'

type Answer = {
  selected: string | null
  flagged: boolean
}

const PASS_THRESHOLD = 0.7
const DEFAULT_COUNT = 50

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

export default function ExamMode({ questions, examCode, examLabel }: Props) {
  const [phase, setPhase] = useState<Phase>('config')
  const [count, setCount] = useState(DEFAULT_COUNT)
  const [topicFilter, setTopicFilter] = useState<number | 'all'>('all')
  const [queue, setQueue] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Answer[]>([])
  const [current, setCurrent] = useState(0)
  const [reviewIndex, setReviewIndex] = useState(0)

  const topics = [...new Set(questions.map(q => parseTopicNumber(q.question_no)))].sort((a, b) => a - b)

  function startExam() {
    const pool = topicFilter === 'all' ? questions : questions.filter(q => parseTopicNumber(q.question_no) === topicFilter)
    const n = Math.min(count, pool.length)
    const selected = shuffle(pool).slice(0, n)
    setQueue(selected)
    setAnswers(selected.map(() => ({ selected: null, flagged: false })))
    setCurrent(0)
    setPhase('exam')
  }

  function selectAnswer(letter: string) {
    setAnswers(prev => prev.map((a, i) => (i === current ? { ...a, selected: letter } : a)))
  }

  function toggleFlag() {
    setAnswers(prev => prev.map((a, i) => (i === current ? { ...a, flagged: !a.flagged } : a)))
  }

  function goTo(idx: number) {
    setCurrent(Math.max(0, Math.min(queue.length - 1, idx)))
  }

  function submitExam() {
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
      <div className="py-16 text-center font-mono text-[10px] tracking-[0.15em] uppercase text-dim">
        No questions loaded yet.
      </div>
    )
  }

  if (phase === 'config') {
    return (
      <ConfigScreen
        questions={questions}
        examCode={examCode}
        examLabel={examLabel}
        count={count}
        setCount={setCount}
        topicFilter={topicFilter}
        setTopicFilter={setTopicFilter}
        topics={topics}
        onStart={startExam}
      />
    )
  }

  if (phase === 'review') {
    return (
      <ReviewScreen
        queue={queue}
        answers={answers}
        reviewIndex={reviewIndex}
        setReviewIndex={setReviewIndex}
        onRestart={() => setPhase('config')}
      />
    )
  }

  const q = queue[current]!
  const ans = answers[current]!
  const answered = answers.filter(a => a.selected !== null).length

  return (
    <div className="pb-20">
      <div className="sticky top-0 bg-bg border-b border-line py-4 flex items-center justify-between z-10 mb-7">
        <div className="flex gap-4 items-center">
          <span className="font-mono text-[13px] font-bold">{current + 1} / {queue.length}</span>
          <span className="font-mono text-[10px] text-ok">{answered} answered</span>
        </div>
        <button
          onClick={submitExam}
          className="font-mono text-[10px] tracking-[0.15em] uppercase text-accent border border-accent/50 py-2.5 px-4"
        >
          Submit
        </button>
      </div>

      <div className="flex items-center gap-2.5 mb-4">
        <span className="font-mono text-[10px] text-dim tracking-[0.1em]">
          T{parseTopicNumber(q.question_no)} · Q{String(parseQuestionNumber(q.question_no)).padStart(2, '0')}
        </span>
        {ans.flagged && <span className="font-mono text-[9px] text-accent tracking-[0.1em] uppercase">Flagged</span>}
      </div>

      <p className="text-[15px] leading-[1.7] font-medium mb-7">{cleanQuestion(q.question, q.options)}</p>

      <QuestionImages images={q.images} />

      {isVisualQuestion(q.options) ? (
        <div className="border border-line2 p-5 mb-5 space-y-2">
          <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-accent">Visual question</p>
          <p className="text-[12px] text-muted leading-relaxed">
            Can't be answered here. This question will be counted as skipped.
          </p>
          <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block font-mono text-[10px] text-accent hover:opacity-80">
            View on ExamTopics →
          </a>
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 mb-5">
          {Object.entries(q.options).map(([letter, text]) => {
            const isSel = ans.selected === letter
            return (
              <button
                key={letter}
                onClick={() => selectAnswer(letter)}
                className={`w-full text-left px-4 py-3.5 flex gap-3 items-start border transition-colors ${
                  isSel ? 'bg-[#161616] border-accent' : 'bg-bg border-[#1E1E1E]'
                }`}
              >
                <span className="font-mono text-xs text-dim shrink-0 min-w-[18px] leading-none">{letter}</span>
                <span className={`flex-1 text-[13px] leading-[1.6] ${isSel ? 'font-medium' : ''}`}>{text}</span>
              </button>
            )
          })}
        </div>
      )}

      <button
        onClick={toggleFlag}
        className={`w-full py-3 mb-4 font-mono text-[10px] tracking-[0.15em] uppercase border transition-colors ${
          ans.flagged ? 'text-accent border-accent' : 'text-dim border-line'
        }`}
      >
        {ans.flagged ? '✕ Unflag' : '⚑ Flag For Review'}
      </button>

      <div className="flex gap-2 mb-7">
        <button
          onClick={() => goTo(current - 1)}
          disabled={current === 0}
          className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
        >
          ← Prev
        </button>
        <button
          onClick={() => goTo(current + 1)}
          disabled={current >= queue.length - 1}
          className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
        >
          Next →
        </button>
      </div>

      <div className="border border-line p-5">
        <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-3">Question Map</div>
        <div className="flex flex-wrap gap-1">
          {queue.map((_, i) => {
            const a = answers[i]!
            const isCur = i === current
            let cls = 'bg-surface text-dimmer border border-line'
            if (isCur) cls = 'bg-accent text-bg border-transparent'
            else if (a.flagged) cls = 'bg-accent/[0.12] text-accent border border-accent/40'
            else if (a.selected) cls = 'bg-ok/[0.08] text-ok border border-ok/30'
            return (
              <button
                key={i}
                onClick={() => goTo(i)}
                className={`w-8 h-8 flex items-center justify-center font-mono text-[11px] font-semibold ${cls}`}
              >
                {i + 1}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── Config screen ──────────────────────────────────────────────

function ConfigScreen({
  questions,
  examCode,
  examLabel,
  count,
  setCount,
  topicFilter,
  setTopicFilter,
  topics,
  onStart,
}: {
  questions: Question[]
  examCode: string
  examLabel: string
  count: number
  setCount: (n: number) => void
  topicFilter: number | 'all'
  setTopicFilter: (t: number | 'all') => void
  topics: number[]
  onStart: () => void
}) {
  const pool = topicFilter === 'all' ? questions : questions.filter(q => parseTopicNumber(q.question_no) === topicFilter)
  const available = pool.length
  const actualCount = Math.min(count, available)

  return (
    <div className="py-7 pb-20">
      <a
        href={`/${examCode}/`}
        className="block mb-12 font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors"
      >
        ← {examLabel}
      </a>

      <h1 className="font-sans text-[clamp(44px,12vw,60px)] font-black uppercase leading-[1.0] tracking-tighter mb-12">
        Exam<br />Sim.
      </h1>

      <div className="mb-8">
        <div className="flex justify-between items-baseline mb-3.5">
          <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted">Questions</span>
          <span className="font-mono text-[28px] font-bold text-accent tracking-tight">{actualCount}</span>
        </div>
        <input
          type="range"
          min={3}
          max={Math.max(3, available)}
          value={actualCount}
          onChange={e => setCount(Number(e.target.value))}
        />
        <div className="font-mono text-[9px] text-dimmer tracking-[0.1em] uppercase mt-1.5">
          {available} available in pool
        </div>
      </div>

      <div className="h-px bg-line mb-8" />

      <div className="mb-10">
        <div className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted mb-3">Topic Filter</div>
        <select
          value={topicFilter}
          onChange={e => setTopicFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="w-full h-11 px-4 bg-surface border border-line text-ink font-mono text-[11px] outline-none"
        >
          <option value="all">All Topics (random mix)</option>
          {topics.map(t => (
            <option key={t} value={t}>
              Topic {t} only
            </option>
          ))}
        </select>
      </div>

      <div className="border border-line p-5 mb-10">
        <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-3">Rules</div>
        <div className="flex flex-col gap-2">
          <p className="text-[12px] text-muted leading-relaxed">Answers hidden until you submit</p>
          <p className="text-[12px] text-muted leading-relaxed">Flag questions to revisit before submitting</p>
          <p className="text-[12px] text-muted leading-relaxed">Navigate freely via Prev / Next or question map</p>
          <p className="text-[12px] text-muted leading-relaxed">
            Passing score: <span className="text-ink font-mono font-bold">70%</span>
          </p>
        </div>
      </div>

      <button onClick={onStart} className="w-full py-5 bg-ink text-bg font-mono text-[11px] font-bold tracking-[0.2em] uppercase">
        Start · {actualCount} Questions
      </button>
    </div>
  )
}

// ── Review / score screen ────────────────────────────────────────

function ReviewScreen({
  queue,
  answers,
  reviewIndex,
  setReviewIndex,
  onRestart,
}: {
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
  const pct = queue.length > 0 ? Math.round((correct / queue.length) * 100) : 0
  const passed = pct >= PASS_THRESHOLD * 100
  const color = passed ? 'text-ok' : 'text-bad'
  const barColor = passed ? 'bg-ok' : 'bg-bad'

  if (!showDetail) {
    return (
      <div className="py-7 pb-20">
        <button
          onClick={onRestart}
          className="block mb-12 font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors"
        >
          ← New Exam
        </button>

        <div className={`font-sans text-[clamp(72px,20vw,112px)] font-black tracking-tighter leading-none ${color}`}>
          {pct}%
        </div>
        <div className={`font-mono text-sm font-bold tracking-[0.2em] uppercase mt-2 ${color}`}>
          {passed ? 'Passed' : 'Failed'}
        </div>
        <div className="font-mono text-[9px] text-dim tracking-[0.1em] uppercase mt-1.5 mb-10">Threshold: 70%</div>

        <div className="h-0.5 bg-line relative mb-1.5">
          <div className={`absolute left-0 top-0 h-0.5 ${barColor} transition-all`} style={{ width: `${pct}%` }} />
          <div className="absolute -top-1 left-[70%] w-px h-2.5 bg-dim" />
        </div>
        <div className="flex justify-between mb-10">
          <span className="font-mono text-[9px] text-dimmer">0%</span>
          <span className="font-mono text-[9px] text-dim">70%</span>
          <span className="font-mono text-[9px] text-dimmer">100%</span>
        </div>

        <div className="grid grid-cols-3 border border-line mb-10">
          {[
            { label: 'Correct', val: correct, color: 'text-ok' },
            { label: 'Wrong', val: incorrect, color: 'text-bad' },
            { label: 'Skipped', val: skipped, color: 'text-muted' },
          ].map((s, i) => (
            <div key={s.label} className={`py-5 px-3 text-center ${i < 2 ? 'border-r border-line' : ''}`}>
              <div className={`font-mono text-[28px] font-bold ${s.color}`}>{s.val}</div>
              <div className="font-mono text-[9px] text-dim tracking-[0.1em] uppercase mt-1.5">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="mb-8">
          <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-3">Results — tap to review</div>
          <div className="flex flex-wrap gap-1">
            {queue.map((q, i) => {
              const a = answers[i]!
              const isCorrect = a.selected === q.most_voted
              const isSkipped = a.selected === null
              let cls = 'bg-surface text-dimmer border border-line'
              if (!isSkipped) cls = isCorrect ? 'bg-ok/[0.08] text-ok border border-ok/30' : 'bg-bad/[0.08] text-bad border border-bad/30'
              return (
                <button
                  key={i}
                  onClick={() => {
                    setReviewIndex(i)
                    setShowDetail(true)
                  }}
                  className={`w-8 h-8 flex items-center justify-center font-mono text-[11px] font-semibold ${cls}`}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              setReviewIndex(0)
              setShowDetail(true)
            }}
            className="flex-1 py-4 border border-line2 font-mono text-[10px] tracking-[0.12em] uppercase text-muted"
          >
            Review All
          </button>
          <button onClick={onRestart} className="flex-1 py-4 bg-ink text-bg font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
            New Exam
          </button>
        </div>
      </div>
    )
  }

  const q = queue[reviewIndex]!
  const a = answers[reviewIndex]!
  const isCorrect = a.selected === q.most_voted
  const isSkipped = a.selected === null
  const disputed = isDisputed(q)
  const stColor = isSkipped ? 'text-muted' : isCorrect ? 'text-ok' : 'text-bad'
  const stLabel = isSkipped ? 'SKIPPED' : isCorrect ? 'CORRECT' : 'WRONG'

  return (
    <div className="py-7 pb-20">
      <div className="flex justify-between items-center mb-8">
        <button onClick={() => setShowDetail(false)} className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors">
          ← Results
        </button>
        <span className="font-mono text-[11px] text-dim">
          {reviewIndex + 1} / {queue.length}
        </span>
      </div>

      <div className="flex gap-2.5 items-center mb-4">
        <span className="font-mono text-[10px] text-dim tracking-[0.1em]">
          T{parseTopicNumber(q.question_no)} · Q{String(parseQuestionNumber(q.question_no)).padStart(2, '0')}
        </span>
        <span className={`font-mono text-[10px] font-bold tracking-[0.1em] uppercase ${stColor}`}>{stLabel}</span>
        {disputed && <span className="font-mono text-[9px] text-accent tracking-[0.1em] uppercase">Disputed</span>}
      </div>

      <p className="text-[15px] leading-[1.7] font-medium mb-7">{cleanQuestion(q.question, q.options)}</p>

      <QuestionImages images={q.images} />

      {isVisualQuestion(q.options) ? (
        <div className="border border-line2 p-5 mb-7 space-y-2">
          <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-accent">Visual question</p>
          <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block font-mono text-[10px] text-accent hover:opacity-80">
            View on ExamTopics →
          </a>
        </div>
      ) : (
        <div className="flex flex-col gap-0.5 mb-7">
          {Object.entries(q.options).map(([letter, text]) => {
            const isCor = letter === q.most_voted
            const isWrong = letter === a.selected && !isCorrect
            let bg = 'bg-bg', bc = 'border-[#111]', col = 'text-dimmer'
            let badge = ''
            if (isCor) {
              bg = 'bg-ok/[0.07]'; bc = 'border-ok'; col = 'text-ink'; badge = '✓'
            } else if (isWrong) {
              bg = 'bg-bad/[0.07]'; bc = 'border-bad'; col = 'text-[#b87070]'; badge = '✗ yours'
            }
            return (
              <div key={letter} className={`px-4 py-3.5 flex gap-3 items-start border ${bg} ${bc} ${col}`}>
                <span className="font-mono text-xs text-dim shrink-0 min-w-[18px] leading-none">{letter}</span>
                <span className="flex-1 text-[13px] leading-[1.6]">{text}</span>
                {badge && (
                  <span className={`font-mono text-[9px] shrink-0 whitespace-nowrap ${isCor ? 'text-ok' : 'text-bad'}`}>{badge}</span>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="mb-7">
        <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2.5">Discussion</div>
        <DiscussionPanel discussion={q.discussion} isDisputed={disputed} />
      </div>

      <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block mb-7 font-mono text-[10px] text-accent hover:opacity-80">
        View on ExamTopics →
      </a>

      <div className="flex gap-2">
        <button
          onClick={() => setReviewIndex(Math.max(0, reviewIndex - 1))}
          disabled={reviewIndex === 0}
          className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
        >
          ← Prev
        </button>
        <button
          onClick={() => setReviewIndex(Math.min(queue.length - 1, reviewIndex + 1))}
          disabled={reviewIndex >= queue.length - 1}
          className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
        >
          Next →
        </button>
      </div>
    </div>
  )
}
