import React, { useEffect, useState } from 'react'
import { fetchAllProgress, getStats } from '../lib/progress'
import type { ProgressStore } from '../types'
import type { ExamMeta } from '../data/exams'

type Props = {
  exams: (ExamMeta & { questionCount: number })[]
}

export default function ExamPicker({ exams }: Props) {
  const [allProgress, setAllProgress] = useState<Record<string, ProgressStore>>({})

  useEffect(() => {
    fetchAllProgress().then(setAllProgress).catch(() => setAllProgress({}))
  }, [])

  return (
    <div className="py-7 pb-16">
      <div className="flex justify-between mb-14">
        <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-dim">Study Portal</span>
        <span className="font-mono text-[10px] text-dimmer">v0.1</span>
      </div>

      <h1 className="font-sans text-[clamp(52px,14vw,72px)] font-black uppercase leading-[1.0] tracking-tighter mb-3">
        Study<br />Portal.
      </h1>
      <p className="font-mono text-[10px] tracking-[0.15em] uppercase text-dim mb-12">
        Microsoft Certifications
      </p>

      <div className="h-px bg-line" />

      {exams.map(exam => {
        const stats = getStats(allProgress[exam.code] ?? {}, exam.questionCount)
        const pct = exam.questionCount > 0 ? Math.round((stats.correct / exam.questionCount) * 100) : 0
        const hasData = exam.questionCount > 0

        return (
          <a
            key={exam.code}
            href={hasData ? `/${exam.code}/` : undefined}
            className={`block border-b border-line py-7 ${hasData ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <div className="flex justify-between items-start mb-1">
              <span className="font-mono text-xl font-bold tracking-tight">{exam.label}</span>
              <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-dimmer pt-1">
                {exam.provider}
              </span>
            </div>
            <p className="text-[13px] text-dim mb-5">{exam.name}</p>

            {hasData ? (
              <>
                <div className="h-px bg-line relative mb-3.5">
                  <div className="absolute left-0 top-0 h-px bg-accent" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex gap-4 mb-4">
                  <span className="font-mono text-[11px] text-ok">{stats.correct} correct</span>
                  <span className="font-mono text-[11px] text-bad">{stats.incorrect} wrong</span>
                  <span className="font-mono text-[11px] text-dim ml-auto">{pct}%</span>
                </div>
                <div className="flex gap-3.5">
                  <span className="font-mono text-[9px] tracking-[0.12em] uppercase text-muted">Quiz</span>
                  <span className="font-mono text-[9px] tracking-[0.12em] uppercase text-muted">Cards</span>
                  <span className="font-mono text-[9px] tracking-[0.12em] uppercase text-muted">Exam</span>
                </div>
              </>
            ) : (
              <p className="font-mono text-[10px] tracking-[0.1em] uppercase text-dimmer">— Not scraped</p>
            )}
          </a>
        )
      })}
    </div>
  )
}
