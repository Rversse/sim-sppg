const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

function parseDateAsUtc(value: string | null | undefined): number | null {
  const match = String(value ?? '').match(/^(\\d{4})-(\\d{2})-(\\d{2})$/)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const timestamp = Date.UTC(year, month - 1, day)
  const parsed = new Date(timestamp)

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) return null

  return timestamp
}

/**
 * Returns true only when every calendar day in the selected date range
 * falls on Saturday or Sunday. UTC arithmetic avoids browser timezone drift.
 */
export function isWeekendOnlyDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined
): boolean {
  const start = parseDateAsUtc(startDate)
  const end = parseDateAsUtc(endDate)
  if (start === null || end === null) return false

  const firstDay = Math.min(start, end)
  const lastDay = Math.max(start, end)

  for (let timestamp = firstDay; timestamp <= lastDay; timestamp += MILLISECONDS_PER_DAY) {
    const weekday = new Date(timestamp).getUTCDay()
    if (weekday !== 0 && weekday !== 6) return false
  }

  return true
}
