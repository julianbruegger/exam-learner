import React, { useState, useEffect, useCallback, useRef } from 'react'
import type { ProgressStore, Question } from '../types'
import { fetchProgress, toggleFlag } from '../lib/progress'
import { isDisputed, parseTopicNumber, parseQuestionNumber, cleanQuestion, isVisualQuestion, shuffle } from '../lib/utils'
import DiscussionPanel from './DiscussionPanel'
import QuestionImages from './QuestionImages'

type Props = {
  questions: Question[]
  examCode: string
  examLabel: string
}

type CardFilter = 'all' | 'unseen' | 'flagged' | 'incorrect'
const FILTERS: CardFilter[] = ['all', 'unseen', 'flagged', 'incorrect']

export default function FlashcardMode({ questions, examCode, examLabel }: Props) {
  const [filter, setFilter] = useState<CardFilter>('all')
  const [shuffled, setShuffled] = useState(false)
  const [queue, setQueue] = useState<Question[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [progress, setProgress] = useState<ProgressStore>({})
  const progressRef = useRef<ProgressStore>({})
  const [progressLoaded, setProgressLoaded] = useState(false)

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
    const store = progressRef.current
    const filtered =
      filter === 'all'
        ? questions
        : questions.filter(q => (store[q.url]?.status ?? 'unseen') === filter)
    setQueue(shuffled ? shuffle(filtered) : filtered)
    setIndex(0)
    setFlipped(false)
  }, [filter, questions, progressLoaded, shuffled])

  if (questions.length === 0) {
    return (
      <div className="py-16 text-center font-mono text-[10px] tracking-[0.15em] uppercase text-dim">
        No questions loaded yet.
      </div>
    )
  }

  const q = queue[index]

  async function handleFlag() {
    if (!q) return
    await toggleFlag(examCode, q.url)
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
    <div className="py-7 pb-20">
      <div className="flex justify-between items-center mb-7">
        <a href={`/${examCode}/`} className="font-mono text-[10px] tracking-[0.15em] uppercase text-muted hover:text-ink transition-colors">
          ← {examLabel}
        </a>
        <span className="font-mono text-[11px] text-dim">
          {queue.length > 0 ? `${index + 1} / ${queue.length}` : '— / —'}
        </span>
      </div>

      <div className="flex gap-1.5 flex-wrap mb-6">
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
          <div className="border border-line min-h-[360px] cursor-pointer" onClick={() => setFlipped(f => !f)}>
            {!flipped ? (
              <div className="p-6">
                <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-5">
                  T{parseTopicNumber(q.question_no)}·Q{String(parseQuestionNumber(q.question_no)).padStart(2, '0')} — Tap to reveal
                </div>
                <p className="text-[15px] leading-[1.7] font-medium mb-6">{cleanQuestion(q.question, q.options)}</p>
                <QuestionImages images={q.images} />
                {isVisualQuestion(q.options) ? (
                  <p className="text-[12px] text-accent">Visual / drag-and-drop question — flip to see discussion.</p>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {Object.entries(q.options).map(([letter, text]) => (
                      <div key={letter} className="py-2.5 px-3.5 bg-bg border border-[#141414] text-[12px] text-dim leading-relaxed flex gap-2">
                        <span className="font-mono text-[10px] text-dimmer shrink-0">{letter}</span>
                        <span>{text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6" onClick={e => e.stopPropagation()}>
                <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-4">
                  Answer — Tap to flip
                </div>
                <div className="font-mono text-[52px] font-bold text-ok tracking-tight leading-none mb-3">
                  {q.most_voted || '—'}
                </div>
                {q.community_answer && q.community_answer !== q.most_voted && (
                  <p className="text-[12px] text-muted mb-6 leading-relaxed">{q.community_answer}</p>
                )}
                <div className="h-px bg-line mb-5" />
                <div className="font-mono text-[9px] tracking-[0.15em] uppercase text-dim mb-2.5">Discussion</div>
                <DiscussionPanel discussion={q.discussion} isDisputed={isDisputed(q)} />
                <div className="flex items-center justify-between pt-4">
                  <a
                    href={q.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] text-accent hover:opacity-80"
                  >
                    View on ExamTopics →
                  </a>
                  <button
                    onClick={handleFlag}
                    className={`font-mono text-[9px] tracking-[0.12em] uppercase py-2 px-3 border ${
                      (progress[q.url]?.status ?? 'unseen') === 'flagged' ? 'text-accent border-accent' : 'text-dim border-line2'
                    }`}
                  >
                    {(progress[q.url]?.status ?? 'unseen') === 'flagged' ? 'Unflag' : 'Flag'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-3">
            <button
              onClick={prev}
              disabled={index === 0}
              className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
            >
              ← Prev
            </button>
            <button
              onClick={() => setFlipped(f => !f)}
              className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted"
            >
              {flipped ? 'Question' : 'Reveal'}
            </button>
            <button
              onClick={next}
              disabled={index >= queue.length - 1}
              className="flex-1 py-3.5 border border-line font-mono text-[10px] tracking-[0.1em] uppercase text-muted disabled:opacity-25 disabled:pointer-events-none"
            >
              Next →
            </button>
          </div>
        </>
      ) : (
        <div className="py-16 text-center">
          <p className="font-mono text-[10px] text-dim tracking-[0.15em] uppercase mb-4">No cards in filter</p>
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
