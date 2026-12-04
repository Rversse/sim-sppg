import test from 'node:test'
import assert from 'node:assert/strict'
import { isWeekendOnlyDateRange } from '../src/features/kpm/kpm-date-utils.ts'

test('single Saturday and Sunday are treated as operational holidays', () => {
  assert.equal(isWeekendOnlyDateRange('2026-12-05', '2026-12-05'), true)
  assert.equal(isWeekendOnlyDateRange('2026-12-06', '2026-12-06'), true)
})

test('a range containing only Saturday and Sunday is an operational holiday', () => {
  assert.equal(isWeekendOnlyDateRange('2026-12-05', '2026-12-06'), true)
  assert.equal(isWeekendOnlyDateRange('2026-12-06', '2026-12-05'), true)
})

test('a range containing any weekday is not treated as an operational holiday', () => {
  assert.equal(isWeekendOnlyDateRange('2026-12-04', '2026-12-06'), false)
  assert.equal(isWeekendOnlyDateRange('2026-12-06', '2026-12-07'), false)
  assert.equal(isWeekendOnlyDateRange('2026-12-07', '2026-12-07'), false)
})

test('invalid or missing dates do not become operational holidays', () => {
  assert.equal(isWeekendOnlyDateRange('', '2026-12-06'), false)
  assert.equal(isWeekendOnlyDateRange('2026-02-30', '2026-02-30'), false)
})
