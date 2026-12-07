// Business Rule Task „Determine review path" (F10) – podle souboru models/review-path.dmn, hit policy UNIQUE
import type { DmnResult } from '../types'

export interface DmnInput {
  checksPassed: boolean
  scopeChange: boolean
  designDeviations: boolean
}

interface DmnRule {
  id: string
  then: DmnResult['path']
  reason: string
  match: (i: DmnInput) => boolean
}

/**
 * | # | Kontroly prošly | Změna rozsahu | Odchylky od designu | Cesta                  |
 * |---|-----------------|---------------|---------------------|------------------------|
 * | R1| ne              | –             | –                   | vrátit developerovi    |
 * | R2| ano             | ano           | –                   | ruční kontrola – PM    |
 * | R3| ano             | ne            | ano                 | ruční kontrola – designér |
 * | R4| ano             | ne            | ne                  | přijmout               |
 */
const DMN_RULES: DmnRule[] = [
  { id: 'R1', then: 'return', reason: 'Automatické kontroly neprošly', match: (i) => !i.checksPassed },
  { id: 'R2', then: 'review_pm', reason: 'Report obsahuje změnu rozsahu', match: (i) => i.checksPassed && i.scopeChange },
  { id: 'R3', then: 'review_designer', reason: 'Report obsahuje odchylky od designu', match: (i) => i.checksPassed && !i.scopeChange && i.designDeviations },
  { id: 'R4', then: 'accept', reason: 'Bez nálezů – přijato', match: (i) => i.checksPassed && !i.scopeChange && !i.designDeviations },
]

export const DMN_PATH_LABEL: Record<DmnResult['path'], string> = {
  return: 'Vrátit developerovi',
  accept: 'Přijmout',
  review_designer: 'Ruční kontrola – grafický designér',
  review_pm: 'Ruční kontrola – projektový manažer',
}

/** UNIQUE: pravidla se nepřekrývají, vyhovuje vždy právě jedno */
export function evaluateDmn(input: DmnInput): DmnResult {
  const hits = DMN_RULES.filter((r) => r.match(input))
  if (hits.length !== 1) throw new Error(`DMN: vyhovuje ${hits.length} pravidel místo jednoho`)
  const rule = hits[0]
  return { ruleId: rule.id, path: rule.then, reason: rule.reason }
}
