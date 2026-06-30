import React from 'react'
import { getStats } from '../lib/progress'
import type { ExamMeta } from '../data/exams'

type Props = {
  exams: (ExamMeta & { questionCount: number })[]
}

export default function ExamPicker({ exams }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {exams.map(exam => {
        const stats = getStats(exam.code, exam.questionCount)
        const pct = exam.questionCount > 0 ? Math.round((stats.correct / exam.questionCount) * 100) : 0
        const hasData = exam.questionCount > 0

        return (
          <a
            key={exam.code}
            href={hasData ? `/${exam.code}/` : undefined}
            className={`block bg-white border rounded-xl p-6 shadow-sm transition-all space-y-4 ${
              hasData
                ? 'border-gray-200 hover:border-blue-400 hover:shadow-md cursor-pointer'
                : 'border-gray-200 opacity-60 cursor-not-allowed'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-block px-2 py-0.5 text-xs font-bold bg-blue-100 text-blue-700 rounded mb-2">
                  {exam.label}
                </span>
                <h2 className="font-semibold text-gray-900 text-sm leading-snug">{exam.name}</h2>
                <p className="text-xs text-gray-400 mt-0.5 capitalize">{exam.provider}</p>
              </div>
              {!hasData && (
                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded font-medium">
                  Not scraped
                </span>
              )}
            </div>

            {hasData && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-gray-500">
                  <span>{exam.questionCount} questions</span>
                  <span className="font-medium text-green-700">{pct}% correct</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-1.5">
                  <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex gap-3 text-xs text-gray-400">
                  <span className="text-green-700">{stats.correct} ✓</span>
                  <span className="text-red-600">{stats.incorrect} ✗</span>
                  <span className="text-yellow-600">{stats.flagged} 🚩</span>
                  <span>{stats.unseen} unseen</span>
                </div>
              </div>
            )}

            {hasData && (
              <div className="flex gap-2 text-xs font-medium">
                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded">Quiz</span>
                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded">Flashcards</span>
                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded">Exam Sim</span>
              </div>
            )}
          </a>
        )
      })}
    </div>
  )
}
