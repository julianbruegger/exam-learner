import React, { useState, useEffect, useCallback, useRef } from 'react'
import type { ProgressStore, Question, Status } from '../types'
import { fetchProgress, setQuestionStatus, toggleFlag } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion, shuffle } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
  examLabel: string
  initialFilter?: Status | 'all'
}

const FILTERS = ['all', 'unseen', 'incorrect', 'flagged'] as const

export default function QuizMode({ questions, examCode, examLabel, initialFilter = 'all' }: Props) {
  const [filter, setFilter] = useState<Status | 'all'>(initialFilter)
  const [shuffled, setShuffled] = useState(false)
  const [queue, setQueue] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [progress, setProgress] = useState<ProgressStore>({})
  const progressRef = useRef<ProgressStore>({})
  const [progressLoaded, setProgressLoaded] = useState(false)
  // A ?start=<index into questions> deep-link (from the question list) that
  // should open at that question instead of the first one. Held until the queue
  // is built and progress has loaded, then cleared so later filter/shuffle
  // changes start from the top as usual.
  const pendingStartUrl = useRef<string | null>(null)

  const refreshProgress = useCallback(() => {
    fetchProgress(examCode).then(p => {
      progressRef.current = p
      setProgress(p)
      setProgressLoaded(true)
    }).catch(() => setProgressLoaded(true))
  }, [examCode])

  useEffect(() => {
    refreshProgress()
  }, [refreshProgress])

  useEffect(() => {
    const start = new URLSearchParams(window.location.search).get('start')
    if (start === null) return
    const i = Number(start)
    if (Number.isInteger(i) && questions[i]) {
      pendingStartUrl.current = questions[i].url
    }
  }, [questions])

  useEffect(() => {
    const store = progressRef.current
    const filtered =
      filter === 'all'
        ? questions
        : questions.filter(q => (store[q.url]?.status ?? 'unseen') === filter)
    const nextQueue = shuffled ? shuffle(filtered) : filtered
    setQueue(nextQueue)

    let startIndex = 0
    if (pendingStartUrl.current) {
      const found = nextQueue.findIndex(q => q.url === pendingStartUrl.current)
      if (found >= 0) startIndex = found
      // Keep the target until progress has loaded so the rebuild that fires when
      // it arrives doesn't snap back to the first question.
      if (progressLoaded) pendingStartUrl.current = null
    }
    setIndex(startIndex)
    setSelected(null)
    setRevealed(false)
  }, [filter, questions, progressLoaded, shuffled])

  if (questions.length === 0) {
    return (
      <div className="py-16 text-center font-mono text-[10px] tracking-[0.15em] uppercase text-dim">
        No questions loaded yet.
      </div>
    )
  }

  const q = queue[index]
  const disputed = q ? isDisputed(q) : false
  const topicNum = q ? parseTopicNumber(q.question_no) : 0
  const qNum = q ? parseQuestionNumber(q.question_no) : 0
  const totalVotes = q ? Object.values(q.vote_counts ?? {}).reduce((s, v) => s + Number(v), 0) : 0
  const currentStatus = q ? (progress[q.url]?.status ?? 'unseen') : 'unseen'
  const visual = q ? isVisualQuestion(q.options) : false
  const isLast = index >= queue.length - 1

  function handleSelect(letter: string) {
    if (revealed) return
    setSelected(letter)
  }

  async function handleReveal() {
    if (!q) return
    if (!visual && (!selected || revealed)) return
    setRevealed(true)
    if (!visual && selected) {
      const isCorrect = selected === q.most_voted
      await setQuestionStatus(examCode, q.url, isCorrect ? 'correct' : 'incorrect', selected)
      refreshProgress()
    }
  }

  function handleNext() {
    setIndex(i => i + 1)
    setSelected(null)
    setRevealed(false)
  }

  async function handleFlag() {
    if (!q) return
    await toggleFlag(examCode, q.url)
    refreshProgress()
  }

  return (
    <div className="py-7 pb-20">
      <div className="flex justify-between items-center mb-7">
        <a href={`/${examCode}/`} className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors">
          ← {examLabel}
        </a>
        <span className="font-mono text-[11px] text-dim">
          {queue.length > 0 ? `${index + 1} / ${queue.length}` : '— / —'}
        </span>
      </div>

      <div className="flex gap-1.5 flex-wrap mb-7">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`font-mono text-[9px] tracking-[0.12em] uppercase py-1.5 px-3 border transition-colors ${
              filter === f ? 'bg-ink text-bg border-ink' : 'bg-transparent text-dim border-line2'
            }`}
          >
            {f}
          </button>
        ))}
        <button
          onClick={() => setShuffled(s => !s)}
          className={`font-mono text-[9px] tracking-[0.12em] uppercase py-1.5 px-3 border transition-colors ml-auto ${
            shuffled ? 'bg-accent text-bg border-accent' : 'bg-transparent text-dim border-line2'
          }`}
        >
          ⤨ Shuffle
        </button>
      </div>

      {q ? (
        <>
          <div className="flex gap-2 items-center mb-4">
            <span className="font-mono text-[10px] text-dim tracking-[0.1em]">
              T{topicNum} · Q{String(qNum).padStart(2, '0')}
            </span>
            {disputed && (
              <span className="font-mono text-[9px] text-accent tracking-[0.1em] uppercase">Disputed</span>
            )}
            {currentStatus !== 'unseen' && (
              <span
                className={`font-mono text-[9px] tracking-[0.1em] uppercase ${
                  currentStatus === 'correct' ? 'text-ok' : currentStatus === 'incorrect' ? 'text-bad' : 'text-accent'
                }`}
              >
                {currentStatus}
              </span>
            )}
          </div>

          <p className="text-[15px] leading-[1.7] font-medium mb-7">{cleanQuestion(q.question, q.options)}</p>

          <QuestionImages images={q.images} />

          {visual ? (
            <div className="border border-line2 p-5 mb-5 space-y-2">
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-accent">Visual question</p>
              <p className="text-[12px] text-muted leading-relaxed">
                {q.images && q.images.length > 0
                  ? 'The answer is shown in the image(s) above. See the discussion for details.'
                  : "This question requires an image that can't be shown here. See the discussion below or view the original."}
              </p>
              <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block font-mono text-[10px] text-accent hover:opacity-80">
                View on ExamTopics →
              </a>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5 mb-5">
              {Object.entries(q.options).map(([letter, text]) => {
                let bg = 'bg-bg', bc = 'border-line2', col = 'text-ink'
                let badge = ''
                if (!revealed) {
                  if (selected === letter) bc = 'border-accent'
                } else {
                  if (letter === q.most_voted) {
                    bg = 'bg-ok/[0.07]'; bc = 'border-ok'; badge = '✓'
                  } else if (letter === selected && letter !== q.most_voted) {
                    bg = 'bg-bad/[0.07]'; bc = 'border-bad'; col = 'text-bad'; badge = '✗ yours'
                  } else {
                    col = 'text-dimmer'; bc = 'border-line'
                  }
                }
                return (
                  <button
                    key={letter}
                    onClick={() => handleSelect(letter)}
                    disabled={revealed}
                    className={`w-full text-left px-4 py-3.5 flex gap-3 items-start border ${bg} ${bc} ${col} ${revealed ? 'cursor-default' : 'cursor-pointer'} transition-colors`}
                  >
                    <span className="font-mono text-xs text-dim shrink-0 min-w-[18px] leading-none">{letter}</span>
                    <span className="flex-1 text-[13px] leading-[1.6]">{text}</span>
                    {badge && (
                      <span className={`font-mono text-[9px] shrink-0 whitespace-nowrap ${letter === q.most_voted ? 'text-ok' : 'text-bad'}`}>
                        {badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {!revealed ? (
            <button
              onClick={handleReveal}
              disabled={!visual && !selected}
              className="w-full py-4 font-mono text-[11px] tracking-[0.15em] uppercase border border-accent text-accent disabled:opacity-40 disabled:border-line2 disabled:text-dim transition-colors"
            >
              {visual ? 'Show Discussion' : 'Reveal Answer'}
            </button>
          ) : (
            <div className="space-y-4">
              <div className="border border-line p-5">
                <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2.5">Community Answer</div>
                <div className="flex justify-between items-center">
                  <span className="font-mono text-[44px] font-bold text-ok tracking-tight leading-none">
                    {q.most_voted || '—'}
                  </span>
                  <button
                    onClick={handleFlag}
                    className={`font-mono text-[9px] tracking-[0.12em] uppercase py-2.5 px-3.5 border whitespace-nowrap ${
                      currentStatus === 'flagged' ? 'text-accent border-accent' : 'text-dim border-line2'
                    }`}
                  >
                    {currentStatus === 'flagged' ? 'Unflag' : 'Flag'}
                  </button>
                </div>
                {q.community_answer && q.community_answer !== q.most_voted && (
                  <p className="text-[12px] text-muted mt-3 leading-relaxed">{q.community_answer}</p>
                )}
              </div>

              {totalVotes > 0 && (
                <div>
                  <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-3">
                    {totalVotes} community votes
                  </div>
                  <div className="flex flex-col gap-2">
                    {Object.entries(q.vote_counts ?? {})
                      .sort(([, a], [, b]) => Number(b) - Number(a))
                      .map(([letter, count]) => {
                        const p = Math.round((Number(count) / totalVotes) * 100)
                        return (
                          <div key={letter} className="flex items-center gap-2.5">
                            <span className="font-mono text-[11px] text-dim w-3.5 shrink-0">{letter}</span>
                            <div className="flex-1 h-0.5 bg-line relative">
                              <div
                                className={`absolute left-0 top-0 h-0.5 ${letter === q.most_voted ? 'bg-ok' : 'bg-dimmer'}`}
                                style={{ width: `${p}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] text-dim w-9 text-right shrink-0">{p}%</span>
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}

              <div>
                <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2.5">Discussion</div>
                <DiscussionPanel discussion={q.discussion} isDisputed={disputed} />
              </div>

              <a href={q.url} target="_blank" rel="noopener noreferrer" className="inline-block font-mono text-[10px] text-accent hover:opacity-80">
                View on ExamTopics →
              </a>

              {isLast ? (
                <div className="text-center border border-line2 py-4.5 p-4">
                  <span className="font-mono text-[10px] text-ok tracking-[0.15em] uppercase">✓ Filter Complete</span>
                </div>
              ) : (
                <button
                  onClick={handleNext}
                  className="w-full py-4 bg-ink text-bg font-mono text-[11px] tracking-[0.2em] font-bold uppercase"
                >
                  Next Question →
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="py-16 text-center">
          <p className="font-mono text-[10px] text-dim tracking-[0.15em] uppercase mb-4">No questions in filter</p>
          <button
            onClick={() => setFilter('all')}
            className="font-mono text-[9px] text-accent tracking-[0.12em] uppercase border border-accent/50 py-2.5 px-4"
          >
            Show All
          </button>
        </div>
      )}
    </div>
  )
}
