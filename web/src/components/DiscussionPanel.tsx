import React from 'react'

type Props = {
  discussion: string[]
  isDisputed: boolean
}

export default function DiscussionPanel({ discussion, isDisputed }: Props) {
  if (!discussion?.length) {
    return <p className="text-sm text-gray-500 italic">No community discussion available.</p>
  }

  return (
    <div className="space-y-2">
      {isDisputed && (
        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 border border-orange-300 rounded text-orange-700 text-sm font-medium">
          ⚠ This answer is disputed in the community — read comments carefully
        </div>
      )}
      <div className="space-y-2">
        {discussion.map((comment, i) => {
          const isSelectedAnswer = /selected answer:/i.test(comment)
          return (
            <div
              key={i}
              className={`text-sm p-3 rounded border ${
                isSelectedAnswer
                  ? 'bg-blue-50 border-blue-200 text-blue-900'
                  : 'bg-gray-50 border-gray-200 text-gray-700'
              }`}
            >
              {isSelectedAnswer ? (
                <span>
                  <span className="font-semibold">
                    {comment.match(/selected answer:[^.]+/i)?.[0]}
                  </span>
                  {comment.replace(/selected answer:[^.]+/i, '')}
                </span>
              ) : (
                comment
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
