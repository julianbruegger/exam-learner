import type { Question } from '../types'
import sc100 from './questions.json'
import az400 from './az-400.json'
import sc200 from './sc-200.json'
import sc400 from './sc-400.json'
import citrix1y0312 from './1y0-312.json'
import az900 from './az-900.json'

export const EXAM_QUESTIONS: Record<string, Question[]> = {
  'sc-100': sc100 as unknown as Question[],
  'az-400': az400 as unknown as Question[],
  'sc-200': sc200 as unknown as Question[],
  'sc-400': sc400 as unknown as Question[],
  '1y0-312': citrix1y0312 as unknown as Question[],
  'az-900': az900 as unknown as Question[],
}
