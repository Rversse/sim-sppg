import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const printSource = await readFile(
  new URL('../src/features/report/report-print.ts', import.meta.url),
  'utf8'
)

test('overall report print iframe wraps headers and vertically centers them', () => {
  assert.match(
    printSource,
    /\.reports-overall-belanja-block \.reports-table-overall thead th\s*\{[\s\S]*?white-space: normal !important;/
  )
  assert.match(
    printSource,
    /\.reports-overall-belanja-block \.reports-table-overall thead th\s*\{[\s\S]*?vertical-align: middle !important;/
  )
  assert.match(
    printSource,
    /\.reports-overall-belanja-block \.reports-table-overall thead th\s*\{[\s\S]*?height: auto !important;/
  )
})

test('belanja print fits twelve owner-facing columns with compact KPM and Dapur widths', () => {
  assert.ok(printSource.includes("'OPS - Akuntan'"))
  assert.ok(printSource.includes("'OPS - Akuntan Real'"))
  assert.ok(printSource.includes("'Total OPS Akuntan'"))
  assert.ok(printSource.includes('padding: 8mm 4mm;'))
  assert.ok(printSource.includes('const columnWidths = showKpmColumn'))
  assert.ok(printSource.includes('[8, 4, ...Array(10).fill(8.8)]'))
  assert.ok(printSource.includes('[8, ...Array(10).fill(9.2)]'))
  assert.ok(printSource.includes('.reports-table-overall.reports-table-print-summary th:nth-child(2),'))
  assert.ok(printSource.includes('width: 4% !important; min-width: 0 !important;'))
  assert.ok(printSource.includes('.reports-table-overall.reports-table-print-summary th:nth-child(n+3),'))
  assert.ok(printSource.includes('width: 8.8% !important; min-width: 0 !important;'))
  assert.ok(printSource.includes('.reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(n+2),'))
  assert.ok(printSource.includes('width: 9.2% !important; min-width: 0 !important;'))
  assert.ok(printSource.includes('col.style.width = `${width}%`'))
  assert.ok(printSource.includes('sourceTable.replaceChildren(colgroup, head, body)'))
  assert.ok(printSource.includes('.reports-table-overall.reports-table-print-summary colgroup col'))
  assert.ok(printSource.includes('[1, 2, 3, 7, 8, 9, 4, 5, 6]'))
  assert.ok(printSource.includes('background: #E5E7EB !important;'))
  assert.ok(printSource.includes('color: #1D4ED8 !important;'))
  assert.ok(!printSource.includes('background: #DBEAFE !important;'))
})

test('print table typography avoids extra-bold weights', () => {
  assert.ok(printSource.includes('font-family: Arial, Helvetica, sans-serif;'))
  assert.ok(printSource.includes('font-weight: 600 !important;'))
  assert.ok(printSource.includes('font-weight: 700 !important;'))
  assert.ok(!printSource.includes('font-weight: 900 !important;'))
})


test('belanja print uses compact title and omits the operational month placeholder as a kitchen label', () => {
  assert.ok(printSource.includes("? 'Pencairan Belanja Harian'"))
  assert.ok(printSource.includes("reportClone.querySelector('.reports-subsection-title')?.remove()"))
  assert.ok(printSource.includes("mode !== 'belanja' && kitchenName"))
})

test('parenthetical total header text is placed on its own second line in screen and print reports', async () => {
  const reportPage = await readFile(
    new URL('../src/pages/ReportsPage.tsx', import.meta.url),
    'utf8'
  )
  const reportStyles = await readFile(
    new URL('../src/styles/reports.css', import.meta.url),
    'utf8'
  )

  assert.equal((reportPage.match(/className="reports-header-parenthetical"/g) ?? []).length, 3)
  assert.ok(reportStyles.includes('.reports-overall-belanja-block .reports-table-overall thead th > .reports-header-parenthetical'))
  assert.ok(printSource.includes('.reports-overall-belanja-block .reports-table-overall thead th > .reports-header-parenthetical'))
})
