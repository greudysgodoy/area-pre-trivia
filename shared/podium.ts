import type { AnswerOption } from './question.ts'

export interface PodiumAnswer {
  table_id: string
  question_id: string
  choice: AnswerOption | null
  is_present_at_close: boolean | null
}

export interface PodiumQuestion {
  id: string
  correctAnswer: AnswerOption
}

export interface PodiumTable {
  id: string
  name: string
}

export interface PodiumResult extends PodiumTable {
  correctAnswers: number
  presentAnswerCount: number
  roundCount: number
  effectiveness: number | null
  rank: number | null
}

export function buildPodium(
  answers: PodiumAnswer[],
  questions: PodiumQuestion[],
  tables: PodiumTable[],
): PodiumResult[] {
  const correctAnswers = new Map(questions.map(({ id, correctAnswer }) => [id, correctAnswer]))
  const totals = new Map(tables.map(({ id }) => [id, {
    correct: 0,
    present: 0,
    rounds: new Set<string>(),
  }]))

  for (const answer of answers) {
    if (answer.is_present_at_close !== true) continue
    const total = totals.get(answer.table_id)
    if (!total) continue

    total.present += 1
    total.rounds.add(answer.question_id)
    if (answer.choice && answer.choice === correctAnswers.get(answer.question_id)) total.correct += 1
  }

  const results = tables.map<PodiumResult>((table) => {
    const total = totals.get(table.id)!
    return {
      ...table,
      correctAnswers: total.correct,
      presentAnswerCount: total.present,
      roundCount: total.rounds.size,
      effectiveness: total.present > 0 ? total.correct / total.present : null,
      rank: null,
    }
  })

  results.sort((left, right) => {
    if (left.effectiveness === null) return right.effectiveness === null ? left.name.localeCompare(right.name) : 1
    if (right.effectiveness === null) return -1
    const difference = right.correctAnswers * left.presentAnswerCount - left.correctAnswers * right.presentAnswerCount
    return difference || left.name.localeCompare(right.name)
  })

  let previousRank: number | null = null
  let previous: PodiumResult | null = null
  results.forEach((result, index) => {
    if (result.effectiveness === null) return
    const tied = previous !== null
      && result.correctAnswers * previous.presentAnswerCount === previous.correctAnswers * result.presentAnswerCount
    result.rank = tied ? previousRank : index + 1
    previous = result
    previousRank = result.rank
  })

  return results
}
