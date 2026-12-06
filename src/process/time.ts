// Práce se simulovaným časem a pracovními dny

const DAY = 24 * 60 * 60 * 1000

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6

/** Přičte n pracovních dnů (víkendy přeskočí) */
export function addWorkdays(ts: number, n: number): number {
  const d = new Date(ts)
  let added = 0
  while (added < n) {
    d.setTime(d.getTime() + DAY)
    if (!isWeekend(d)) added++
  }
  return d.getTime()
}

/** Odečte n pracovních dnů */
export function subWorkdays(ts: number, n: number): number {
  const d = new Date(ts)
  let removed = 0
  while (removed < n) {
    d.setTime(d.getTime() - DAY)
    if (!isWeekend(d)) removed++
  }
  return d.getTime()
}

/** Počet celých pracovních dnů, které uplynuly mezi from a to */
export function workdaysBetween(from: number, to: number): number {
  let count = 0
  let cursor = from
  while (true) {
    const next = addWorkdays(cursor, 1)
    if (next > to) break
    count++
    cursor = next
  }
  return count
}

export const formatDateTime = (ts: number) =>
  new Date(ts).toLocaleString('cs-CZ', {
    day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

export const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString('cs-CZ', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' })
