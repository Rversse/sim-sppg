import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { getBelanjaPrintSummaryDescription, getBelanjaPrintSummaryLabel } from '../src/features/report/report-print-utils.ts'

const printSource = await readFile(
  new URL('../src/features/report/report-print.ts', import.meta.url),
  'utf8'
)

test('belanja print keeps the three net totals with formula labels', () => {
  assert.equal(
    getBelanjaPrintSummaryLabel('Total RAB'),
    'TOTAL RAB'
  )
  assert.equal(
    getBelanjaPrintSummaryLabel('Total OPS Arutala'),
    'TOTAL OPS ARUTALA'
  )
  assert.equal(
    getBelanjaPrintSummaryLabel('Total OPS Dapur'),
    'TOTAL OPS AKUNTAN'
  )
  assert.equal(getBelanjaPrintSummaryLabel('OPS - Pencairan'), null)
  assert.equal(getBelanjaPrintSummaryLabel('OPS - Arutala'), null)
})

test('belanja print shows the requested explanation under each summary amount', () => {
  assert.equal(getBelanjaPrintSummaryDescription('Total RAB'), 'Belanja Harian')
  assert.equal(
    getBelanjaPrintSummaryDescription('Total OPS Arutala'),
    'Belanja Ops Harian ke Arutala'
  )
  assert.equal(
    getBelanjaPrintSummaryDescription('Total OPS Dapur'),
    'Belanja Ops Harian ke Akuntan / Aslap / PIC Yayasan'
  )
  assert.equal(getBelanjaPrintSummaryDescription('OPS - Pencairan'), null)
  assert.ok(printSource.includes('descriptionElement.textContent = description'))
  assert.ok(printSource.includes('display: block !important;'))
})

test('belanja print places the OPS Dapur summary before the OPS Arutala summary', () => {
  assert.ok(printSource.includes("getSummaryCard('TOTAL OPS DAPUR')"))
  assert.ok(printSource.includes("getSummaryCard('TOTAL OPS ARUTALA')"))
  assert.ok(printSource.includes('summaryGrid.insertBefore(opsDapurCard, opsArutalaCard)'))
})

test('print report uses four summary cards only in belanja print mode', () => {
  assert.ok(printSource.includes("if (mode === 'belanja')"))
  assert.ok(printSource.includes('getBelanjaPrintSummaryLabel'))
  assert.ok(printSource.includes('grid-template-columns: repeat(4, minmax(0, 1fr)) !important;'))
  assert.ok(printSource.includes('Total Sewa SPPG'))
  assert.ok(printSource.includes('Akumulasi Sewa SPPG'))
  assert.ok(!printSource.includes('<svg class="reports-summary-icon"'))
  assert.ok(printSource.includes('linear-gradient(145deg, #FFFFFF 0%, #F5F8FC 100%)'))
  assert.ok(printSource.includes('reports-summary-grid.reports-summary-belanja .reports-summary-card::before'))
  assert.ok(printSource.includes('border-top: 3px solid #294766 !important;'))
  assert.ok(!printSource.includes('.reports-summary-card--rent'))
  assert.ok(printSource.includes('font-size: 7px !important;'))
  assert.ok(printSource.includes('font-size: 7px !important;'))
  assert.ok(printSource.includes('padding: 3px 1px !important;'))
  assert.ok(printSource.includes('.reports-overall-belanja-block .reports-table-overall.reports-table-print-summary thead th'))
  assert.ok(printSource.includes('.reports-table-overall.reports-table-print-summary th:nth-child(2)'))
  assert.ok(printSource.includes('width: 7% !important; text-align: left !important;'))
  assert.ok(printSource.includes('width: 4% !important;'))
  assert.ok(printSource.includes('width: 14% !important;'))
  assert.ok(printSource.includes('font-size: 7px !important;'))
  assert.ok(printSource.includes('reports-table-print-summary .reports-currency-value'))
  assert.ok(printSource.includes('padding-left: 0 !important;'))
  assert.ok(printSource.includes('color: #475569 !important;'))
  assert.ok(printSource.includes('opacity: 1 !important;'))
  assert.ok(printSource.includes('background: #FFFEFA;'))
  assert.ok(printSource.includes('outline: 1px solid #E0CFAE;'))
  assert.ok(printSource.includes('font-size: 25px;'))
  assert.ok(printSource.includes('font-weight: 800;'))
  assert.ok(printSource.includes("mode !== 'belanja'"))
})

test('print report uses readable Arial typography and tabular figures for amounts', () => {
  assert.ok(printSource.includes('font-family: Arial, Helvetica, sans-serif;'))
  assert.ok(printSource.includes('font-weight: 400;'))
  assert.ok(printSource.includes('font-variant-numeric: tabular-nums lining-nums'))
  assert.ok(printSource.includes('font-feature-settings: "tnum" 1, "lnum" 1'))
  assert.ok(printSource.includes('letter-spacing: 0 !important;'))
  assert.ok(!printSource.includes('font-weight: 900 !important;'))
})

test('all four print summary cards use the same formal styling', () => {
  assert.ok(printSource.includes('.reports-summary-grid.reports-summary-belanja .reports-summary-card {'))
  assert.ok(printSource.includes('border-top: 3px solid #294766 !important;'))
  assert.ok(printSource.includes('background: linear-gradient(145deg, #FFFFFF 0%, #F5F8FC 100%) !important;'))
  assert.ok(printSource.includes('.reports-summary-grid.reports-summary-belanja .reports-summary-card::before'))
  assert.ok(!printSource.includes('.reports-summary-card--rent'))
})


test('belanja print includes aggregated KPM for both single dates and date ranges', () => {
  assert.ok(printSource.includes("mode === 'belanja' && Boolean(startDate) && Boolean(endDate)"))
  assert.ok(printSource.includes("const printHeaders = showKpmColumn"))
  assert.ok(printSource.includes("if (showKpmColumn)"))
  assert.ok(printSource.includes("reports-table-print-summary--without-kpm"))
  assert.ok(printSource.includes("p_date_from: startDate"))
  assert.ok(printSource.includes("p_date_to: endDate"))
})
