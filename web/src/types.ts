export type Question = {
  url: string
  question_no: string
  question: string
  options: Record<string, string>
  vote_counts: Record<string, number>
  most_voted: string
  community_answer: string
  discussion: string[]
  images?: string[]
}

export type Status = 'unseen' | 'correct' | 'incorrect' | 'flagged'

export type ProgressEntry = {
  status: Status
  lastAnswer: string
  attempts: number
}

export type ProgressStore = Record<string, ProgressEntry>
