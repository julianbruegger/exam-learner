import React from 'react'

type Props = {
  discussion: string[]
  isDisputed: boolean
}

export default function DiscussionPanel({ discussion, isDisputed }: Props) {
  if (!discussion?.length) {
    return <p className="text-[12px] text-dim italic">No community discussion available.</p>
  }

  return (
    <div className="flex flex-col gap-2">
      {isDisputed && (
        <p className="font-mono text-[9px] tracking-[0.1em] uppercase text-accent mb-1">
          Disputed — read comments carefully
        </p>
      )}
      {discussion.map((comment, i) => {
        const isSelectedAnswer = /selected answer:/i.test(comment)
        return (
          <p key={i} className="text-[12px] text-muted leading-[1.65] pl-3 border-l border-line">
            {isSelectedAnswer ? (
              <>
                <span className="font-semibold text-ink">
                  {comment.match(/selected answer:[^.]+/i)?.[0]}
                </span>
                {comment.replace(/selected answer:[^.]+/i, '')}
              </>
            ) : (
              comment
            )}
          </p>
        )
      })}
    </div>
  )
}
