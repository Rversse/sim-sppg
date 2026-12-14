import { getBelanjaPrintSummaryDescription, getBelanjaPrintSummaryLabel } from './report-print-utils'

type ReportPrintMode = 'default' | 'belanja' | 'operational'

async function printReport(mode: ReportPrintMode = 'default') {
  const reportPage = document.querySelector<HTMLElement>('.reports-page')

  if (!reportPage) {
    console.error('Reports page tidak ditemukan')
    return
  }

  const activeSection =
    reportPage.querySelector<HTMLElement>('.reports-section')

  if (!activeSection) {
    console.error('Report aktif tidak ditemukan')
    return
  }

  const dateInputs = activeSection.querySelectorAll<HTMLInputElement>(
    '.reports-filter-panel input[type="date"]'
  )

  const startDate =
    activeSection.dataset.reportStartDate?.trim() ||
    dateInputs[0]?.value ||
    ''
  const endDate =
    activeSection.dataset.reportEndDate?.trim() ||
    dateInputs[1]?.value ||
    startDate

  const kitchenSelect = activeSection.querySelector<HTMLSelectElement>(
    '.reports-filter-panel select'
  )

  const kitchenName =
    kitchenSelect?.selectedOptions[0]?.textContent?.trim() ?? ''

  /*
   * V1 print menggunakan isi report sebagai sumber, lalu menyembunyikan
   * elemen filter/detail/button khusus print.
   *
   * V2 memakai class berbeda, jadi kita clone section aktif dan buang
   * elemen yang memang tidak boleh masuk hasil cetak.
   */
  const showKpmColumn =
    mode === 'belanja' && Boolean(startDate) && Boolean(endDate)
  const kpmByKitchen = new Map<string, number>()
  if (showKpmColumn) {
    const { supabase } = await import('@/lib/supabase')
    const { data, error } = await supabase.rpc('sim_sppg_kpm_daily', {
      p_kitchen_id: null,
      p_date_from: startDate,
      p_date_to: endDate
    })
    if (error) {
      console.error('Gagal memuat KPM untuk Print Report:', error)
      window.alert('Data KPM gagal dimuat. Silakan coba cetak kembali.')
      return
    }
    for (const row of (data ?? []) as Array<{ kitchen_id: string; jumlah_kpm: number | string | null }>) {
      if (row.jumlah_kpm === null) continue
      kpmByKitchen.set(row.kitchen_id, (kpmByKitchen.get(row.kitchen_id) ?? 0) + Number(row.jumlah_kpm))
    }
  }

  const reportClone = activeSection.cloneNode(true) as HTMLElement

  reportClone
    .querySelectorAll(
      '.reports-filter-panel, .reports-detail, button'
    )
    .forEach((element) => element.remove())

  if (mode === 'belanja') {
    reportClone.querySelector('.reports-subsection-title')?.remove()
    const summaryGrid = reportClone.querySelector<HTMLElement>(
      '.reports-summary-grid.reports-summary-belanja'
    )

    const summaryCards = Array.from(
      summaryGrid?.querySelectorAll<HTMLElement>('.reports-summary-card') ?? []
    )
    const getSummaryCard = (sourceLabel: string) =>
      summaryCards.find((card) =>
        card.querySelector<HTMLElement>('span')?.textContent?.trim().toUpperCase() === sourceLabel
      )
    const opsDapurCard = getSummaryCard('TOTAL OPS DAPUR')
    const opsArutalaCard = getSummaryCard('TOTAL OPS ARUTALA')

    if (summaryGrid && opsDapurCard && opsArutalaCard) {
      summaryGrid.insertBefore(opsDapurCard, opsArutalaCard)
    }

    const sourceTable = reportClone.querySelector<HTMLTableElement>('.reports-table-overall')
    const operationalSource = reportClone.querySelector<HTMLElement>('.reports-overall-operational-block')
    const sppgRentByKitchen = new Map<string, number>()
    operationalSource?.querySelectorAll<HTMLTableRowElement>('tbody tr[data-kitchen-id]').forEach((row) => {
      sppgRentByKitchen.set(row.dataset.kitchenId ?? '', Number(row.dataset.sppgRent ?? 0))
    })
    const sppgRentTotal = Number(operationalSource?.dataset.sppgRentTotal ?? 0)

    if (sourceTable) {
      const sourceRows = Array.from(sourceTable.querySelectorAll<HTMLTableRowElement>('tbody tr'))
      const head = document.createElement('thead')
      const headerRow = document.createElement('tr')
      const printHeaders = showKpmColumn
        ? [
            'Dapur',
            'KPM',
            'Sewa SPPG',
            'RAB - Pencairan',
            'RAB - Real',
            'Total RAB',
            'OPS - Arutala',
            'OPS - Arutala Real',
            'Total OPS Arutala',
            'OPS - Akuntan',
            'OPS - Akuntan Real',
            'Total OPS Akuntan'
          ]
        : [
            'Dapur',
            'Sewa SPPG',
            'RAB - Pencairan',
            'RAB - Real',
            'Total RAB',
            'OPS - Arutala',
            'OPS - Arutala Real',
            'Total OPS Arutala',
            'OPS - Akuntan',
            'OPS - Akuntan Real',
            'Total OPS Akuntan'
          ]
      printHeaders.forEach((label) => {
        const th = document.createElement('th')
        th.textContent = label
        headerRow.append(th)
      })
      head.append(headerRow)

      const body = document.createElement('tbody')
      let totalKpm = 0
      sourceRows.forEach((row) => {
        const cells = Array.from(row.children) as HTMLElement[]
        const isTotal = row.classList.contains('reports-total-row')
        const kitchenId = row.dataset.kitchenId ?? ''
        const nextRow = document.createElement('tr')
        if (isTotal) nextRow.className = 'reports-total-row'
        if (cells[0]) nextRow.append(cells[0].cloneNode(true))

        if (showKpmColumn) {
          const kpmCell = document.createElement('td')
          if (isTotal) {
            kpmCell.textContent = new Intl.NumberFormat('id-ID').format(totalKpm)
          } else {
            const value = kpmByKitchen.get(kitchenId)
            if (value !== undefined) {
              totalKpm += value
              kpmCell.textContent = new Intl.NumberFormat('id-ID').format(value)
            } else {
              kpmCell.textContent = '—'
            }
          }
          nextRow.append(kpmCell)
        }

        const rentCell = document.createElement('td')
        rentCell.textContent = isTotal
          ? formatPrintCurrency(sppgRentTotal)
          : formatPrintCurrency(sppgRentByKitchen.get(kitchenId) ?? 0)
        nextRow.append(rentCell)

        // Source columns: RAB(1-3), OPS Akuntan(4-6), OPS Arutala(7-9).
        // Print order groups Arutala first, then Akuntan for owner readability.
        ;[1, 2, 3, 7, 8, 9, 4, 5, 6].forEach((index) => {
          if (cells[index]) nextRow.append(cells[index].cloneNode(true))
        })
        body.append(nextRow)
      })
      sourceTable.replaceChildren(head, body)
      sourceTable.classList.add('reports-table-print-summary')
      if (!showKpmColumn) {
        sourceTable.classList.add('reports-table-print-summary--without-kpm')
      }
    }

    summaryCards.forEach((card) => {
      const label = card.querySelector<HTMLElement>('span')
      const sourceLabel = label?.textContent ?? ''
      const printLabel = getBelanjaPrintSummaryLabel(sourceLabel)
      const description = getBelanjaPrintSummaryDescription(sourceLabel)

      if (!label || !printLabel || !description) {
        card.remove()
        return
      }

      label.textContent = printLabel

      const descriptionElement = card.querySelector<HTMLElement>('small') ?? document.createElement('small')
      descriptionElement.textContent = description
      if (!descriptionElement.parentElement) card.append(descriptionElement)
    })

    const sewaCard = document.createElement('div')
    sewaCard.className = 'reports-summary-card reports-summary-card--rent'
    sewaCard.innerHTML = `
      <span>Total Sewa SPPG</span>
      <strong>${formatPrintCurrency(sppgRentTotal)}</strong>
      <small>Akumulasi Sewa SPPG</small>
    `
    summaryGrid?.append(sewaCard)
  }

  const operationalBlock = reportClone.querySelector<HTMLElement>(
    '.reports-overall-operational-block'
  )

  let operationalHtml = ''
  let firstPageHtml: string
  let hasOperationalPage = false

  if (mode === 'operational') {
    operationalBlock?.classList.remove('reports-overall-operational-block')

    const operationalTable = operationalBlock?.querySelector<HTMLTableElement>(
      '.reports-table-overall-operational'
    )

    if (operationalTable) {
      const excludedHeaders = new Set(['TOTAL OPERASIONAL'])
      const excludedColumnIndexes = Array.from(
        operationalTable.querySelectorAll('thead th')
      )
        .map((header, index) => ({
          index,
          label: header.textContent?.trim().toUpperCase() ?? ''
        }))
        .filter((header) => excludedHeaders.has(header.label))
        .map((header) => header.index)
        .sort((a, b) => b - a)

      operationalTable.querySelectorAll('tr').forEach((row) => {
        const cells = Array.from(row.children)
        excludedColumnIndexes.forEach((index) => cells[index]?.remove())
      })

      operationalTable
        .querySelectorAll('tbody tr.reports-total-row')
        .forEach((row) => row.remove())
    }

    const operationalNote =
      operationalBlock?.querySelector<HTMLElement>('.reports-operational-note')

    if (operationalNote) {
      operationalNote.textContent =
        'Catatan: Pencairan operasional dapur disalurkan ke rekening PIC Yayasan. Khusus Cipetir, mulai 12 Oktober 2026, Gaji Relawan, Insentif PIC, dan Sewa SPPG disalurkan ke rekening PIC Yayasan. Untuk Cihaur, mulai 12 Oktober 2026, Gaji Relawan dan Insentif PIC juga disalurkan ke rekening PIC Yayasan. Sewa Kendaraan disalurkan ke rekening Berkah Mandiri Putra. Pencairan selain yang disalurkan ke rekening PIC Yayasan tidak dicantumkan.'
    }

    firstPageHtml = operationalBlock?.outerHTML ?? ''
  } else {
    if (operationalBlock) {
      if (mode === 'default') {
        operationalHtml = operationalBlock.outerHTML
      }

      operationalBlock.remove()
    }

    firstPageHtml = reportClone.outerHTML
    hasOperationalPage = mode === 'default' && Boolean(operationalHtml)
  }

  const defaultTitle =
    activeSection.dataset.reportTitle?.trim() ||
    reportPage
      .querySelector<HTMLElement>('.reports-header h1')
      ?.textContent?.trim() ||
    'Laporan & Rekap'

  const title =
    mode === 'belanja'
      ? 'Pencairan Belanja Harian'
      : mode === 'operational'
        ? 'Pencairan Operasional Harian'
        : defaultTitle

  const subtitle =
    reportPage
      .querySelector<HTMLElement>('.reports-header p')
      ?.textContent?.trim() ?? ''

  const period = formatPrintPeriod(startDate, endDate)

  const kitchen =
    mode !== 'belanja' && kitchenName && kitchenName !== 'Semua Dapur'
      ? `Dapur: ${kitchenName}`
      : ''

  const printedAtParts = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date())

  const printedAt = Object.fromEntries(
    printedAtParts.map((part) => [part.type, part.value])
  )

  const printedAtText =
    `${printedAt.day}/${printedAt.month}/${printedAt.year} ` +
    `${printedAt.hour}:${printedAt.minute}`

  const html = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>

  <style>
    @page {
      size: A4 landscape;
      margin: 7mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html,
    body {
      width: 100%;
      min-height: 100%;
      background: #E9EEF4;
    }

    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #1B2E45;
      padding: 0;
      font-size: 12px;
      font-weight: 400;
      line-height: 1.45;
      letter-spacing: 0;
      font-kerning: normal;
      font-feature-settings: "kern" 1, "liga" 1;
      background: #E9EEF4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /*
     * Sama seperti V1:
     * filter, tombol, dan rincian tidak dibawa ke hasil print.
     */
    .reports-filter-panel,
    .reports-detail,
    button {
      display: none !important;
    }

    .reports-print-document {
      width: 100%;
      padding: 0;
    }

    .reports-print-page {
      position: relative;
      width: 100%;
      min-height: 190mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: stretch;
      gap: 0;
      padding: 8mm 4mm;
      border: 1.5px solid #C5D0DC;
      outline: 1px solid #E0CFAE;
      outline-offset: -5px;
      background: #FFFEFA;
      box-shadow: 0 5px 18px rgba(26, 45, 68, 0.08);
    }

    .reports-print-page-first {
      break-before: auto;
      page-break-before: auto;
    }

    .reports-print-page-operational {
      break-before: page;
      page-break-before: always;
    }

    .reports-print-page > .reports-header,
    .reports-print-page > .reports-section,
    .reports-print-page > .reports-disbursement-block,
    .reports-print-page > .print-footer {
      width: 100%;
    }

    .reports-header {
      display: block;
      margin-bottom: 22px;
      border-bottom: 2px solid #294766;
      padding: 0 0 13px;
      text-align: center;
      position: relative;
    }

    .reports-header::after {
      content: "";
      display: block;
      width: 72px;
      height: 3px;
      margin: 10px auto -15px;
      background: #B9965B;
    }

    .reports-header h1 {
      font-size: 25px;
      font-weight: 800;
      line-height: 1.25;
      margin: 0;
      color: #172D46;
      letter-spacing: 0.035em;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }

    .reports-header p {
      font-size: 13px;
      font-weight: 600;
      color: #60758C;
      margin-top: 7px;
    }

    .print-meta {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      margin-top: 9px;
      color: #60758C;
      font-size: 12px;
      font-weight: 600;
    }

    .reports-section {
      display: block !important;
      width: 100%;
    }

    .reports-operational-note {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.4;
      color: #637A96;
    }

    .reports-subsection-title {
      color: #111827 !important;
      font-weight: 650 !important;
      margin-bottom: 16px !important;
      break-after: avoid;
      page-break-after: avoid;
    }

    .reports-summary-grid {
      display: grid !important;
      grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
      gap: 8px !important;
      margin-bottom: 14px !important;
    }

    .reports-summary-grid.reports-summary-belanja {
      display: grid !important;
      grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
      width: 100% !important;
      max-width: none !important;
      gap: 10px !important;
      margin: 0 auto 12px !important;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card {
      position: relative !important;
      overflow: hidden !important;
      min-width: 0 !important;
      min-height: 76px !important;
      display: grid !important;
      align-content: center !important;
      justify-items: center !important;
      gap: 7px !important;
      padding: 12px 14px 10px !important;
      border: 1px solid #B9C8D8 !important;
      border-top: 3px solid #294766 !important;
      border-radius: 8px !important;
      background: linear-gradient(145deg, #FFFFFF 0%, #F5F8FC 100%) !important;
      box-shadow: 0 2px 5px rgba(26, 45, 68, 0.06) !important;
      break-inside: avoid;
      page-break-inside: avoid;
      text-align: center !important;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card::before {
      content: "";
      position: absolute;
      top: 0;
      left: 50%;
      width: 54px;
      height: 2px;
      transform: translateX(-50%);
      background: #B9965B;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card > span {
      color: #294766 !important;
      font-size: 9px !important;
      font-weight: 700 !important;
      letter-spacing: 0.04em !important;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card > strong {
      color: #142B45 !important;
      font-size: 18px !important;
      font-weight: 700 !important;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card > span {
      max-width: 100%;
      font-family: inherit !important;
      font-size: 8.5px !important;
      font-weight: 600 !important;
      letter-spacing: 0.015em !important;
      line-height: 1.3 !important;
      color: #1D4ED8 !important;
      text-align: center !important;
      text-transform: uppercase;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card > strong {
      margin-top: 0 !important;
      font-family: inherit !important;
      font-size: 17px !important;
      font-weight: 600 !important;
      font-variant-numeric: tabular-nums lining-nums !important;
      font-feature-settings: "tnum" 1, "lnum" 1 !important;
      letter-spacing: 0 !important;
      line-height: 1.2 !important;
      text-align: center !important;
      white-space: nowrap;
    }

    .reports-summary-grid.reports-summary-belanja .reports-summary-card > small {
      display: block !important;
      max-width: 100% !important;
      margin: 0 !important;
      color: #475569 !important;
      opacity: 1 !important;
      font-family: inherit !important;
      font-size: 8.5px !important;
      font-weight: 500 !important;
      letter-spacing: 0 !important;
      line-height: 1.35 !important;
      text-align: center !important;
      text-transform: none !important;
      white-space: normal !important;
    }

    .reports-summary-card {
      background: #fff !important;
      border: 1.5px solid #000000 !important;
      border-radius: 10px !important;
      padding: 10px 9px !important;
      min-height: 0 !important;
      box-shadow: none !important;
      break-inside: avoid;
    }

    .reports-summary-card > span {
      display: block;
      font-size: 9.5px;
      font-weight: 600;
      text-transform: uppercase;
      color: #637A96;
      margin-bottom: 4px;
    }

    .reports-summary-card > strong {
      display: block;
      width: 100%;
      overflow: hidden;
      font-family: inherit;
      font-size: 15px;
      font-weight: 600;
      font-variant-numeric: tabular-nums lining-nums;
      font-feature-settings: "tnum" 1, "lnum" 1;
      line-height: 1.2;
      margin: 0;
      color: #18293F;
      white-space: nowrap;
      text-overflow: clip;
      letter-spacing: 0;
    }

    .reports-summary-card > small {
      display: block;
      font-size: 9px;
      line-height: 1.35;
      color: #637A96;
      opacity: 0.58;
      margin-top: 5px;
    }

    .reports-summary-card > strong.negative {
      color: #E8404A !important;
    }

    .reports-table-wrapper {
      width: 100% !important;
      overflow: visible !important;
      border: 0 !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      background: white !important;
    }

    .reports-table {
      width: 100% !important;
      min-width: 0 !important;
      border-collapse: collapse !important;
      table-layout: auto;
      line-height: 1.35;
    }

    .reports-table th,
    .reports-table td {
      text-align: center !important;
      vertical-align: middle !important;
    }

    .reports-table-overall {
      table-layout: fixed !important;
    }

    .reports-table-print-summary {
      table-layout: fixed !important;
      font-size: 7px !important;
    }

    .reports-table-print-summary th,
    .reports-table-print-summary td {
      border: 1.5px solid #AEBCCB !important;
    }

    .reports-table-print-summary th {
      padding: 3px 1px !important;
      font-size: 7px !important;
      line-height: 1.2 !important;
      font-weight: 700 !important;
      overflow-wrap: normal !important;
      word-break: normal !important;
      hyphens: none !important;
    }

    .reports-table-print-summary td {
      padding: 3px 1px !important;
      font-size: 7px !important;
      line-height: 1.15 !important;
      font-weight: 600 !important;
      overflow-wrap: normal !important;
      word-break: normal !important;
      font-variant-numeric: tabular-nums !important;
    }

    .reports-table-print-summary td:not(:first-child) {
      white-space: normal !important;
      overflow-wrap: anywhere !important;
    }

    .reports-table-print-summary .reports-currency {
      display: inline !important;
      width: auto !important;
      min-height: 0 !important;
      white-space: normal !important;
      text-align: inherit !important;
    }

    .reports-table-print-summary .reports-currency-prefix {
      position: static !important;
      display: inline !important;
      transform: none !important;
      white-space: nowrap !important;
    }

    .reports-table-print-summary .reports-currency-value {
      display: inline !important;
      width: auto !important;
      padding-left: 0 !important;
      white-space: normal !important;
      overflow-wrap: anywhere !important;
      text-align: inherit !important;
    }
    /* Specificity intentionally exceeds later shared .reports-table-overall widths. */
    .reports-table-overall.reports-table-print-summary th:nth-child(1),
    .reports-table-overall.reports-table-print-summary td:nth-child(1) { width: 7% !important; text-align: left !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(2),
    .reports-table-overall.reports-table-print-summary td:nth-child(2) { width: 4% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(3),
    .reports-table-overall.reports-table-print-summary td:nth-child(3) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(4),
    .reports-table-overall.reports-table-print-summary td:nth-child(4) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(5),
    .reports-table-overall.reports-table-print-summary td:nth-child(5) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(6),
    .reports-table-overall.reports-table-print-summary td:nth-child(6) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(7),
    .reports-table-overall.reports-table-print-summary td:nth-child(7) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(8),
    .reports-table-overall.reports-table-print-summary td:nth-child(8) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(9),
    .reports-table-overall.reports-table-print-summary td:nth-child(9) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(10),
    .reports-table-overall.reports-table-print-summary td:nth-child(10) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(11),
    .reports-table-overall.reports-table-print-summary td:nth-child(11) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(12),
    .reports-table-overall.reports-table-print-summary td:nth-child(12) { width: 14% !important; }

    /* Eleven-column layout when KPM is unavailable. */
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(1),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(1) { width: 7% !important; text-align: left !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(2),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(2) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(3),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(3) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(4),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(4) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(5),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(5) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(6),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(6) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(7),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(7) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(8),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(8) { width: 9% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(9),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(9) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(10),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(10) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(11),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(11) { width: 18% !important; }
    .reports-table-print-summary th { white-space: normal !important; }

    .reports-table-overall th:nth-child(1),
    .reports-table-overall td:nth-child(1) { width: 9% !important; }
    .reports-table-overall th:nth-child(2),
    .reports-table-overall td:nth-child(2) { width: 10% !important; }
    .reports-table-overall th:nth-child(3),
    .reports-table-overall td:nth-child(3) { width: 9% !important; }
    .reports-table-overall th:nth-child(4),
    .reports-table-overall td:nth-child(4) { width: 11% !important; }
    .reports-table-overall th:nth-child(5),
    .reports-table-overall td:nth-child(5) { width: 10% !important; }
    .reports-table-overall th:nth-child(6),
    .reports-table-overall td:nth-child(6) { width: 10% !important; }
    .reports-table-overall th:nth-child(7),
    .reports-table-overall td:nth-child(7) { width: 11% !important; }
    .reports-table-overall th:nth-child(8),
    .reports-table-overall td:nth-child(8) { width: 9% !important; }
    .reports-table-overall th:nth-child(9),
    .reports-table-overall td:nth-child(9) { width: 9% !important; }
    .reports-table-overall th:nth-child(10),
    .reports-table-overall td:nth-child(10) { width: 12% !important; }

    .reports-table .reports-currency {
      position: relative;
      display: block;
      width: 100%;
      min-width: 0;
      min-height: 1.35em;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    .reports-table .reports-currency-prefix {
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      white-space: nowrap;
    }

    .reports-table .reports-currency-value {
      display: block;
      width: 100%;
      min-width: 0;
      padding-left: 28px;
      box-sizing: border-box;
      text-align: right;
      white-space: nowrap;
    }

    .reports-table th {
      background: #E5E7EB !important;
      vertical-align: middle;
      color: #1D4ED8 !important;
      font-family: inherit !important;
      font-size: 13px !important;
      font-weight: 800 !important;
      letter-spacing: 0.025em !important;
      text-transform: uppercase;
      padding: 8px 7px !important;
      border: 1px solid #D2DAEA !important;
      white-space: nowrap;
    }

    /* This stylesheet is embedded in the print iframe, so the report
       page stylesheet cannot override these table header rules. */
    .reports-overall-belanja-block .reports-table-overall thead th {
      height: auto !important;
      min-height: 0 !important;
      padding: 8px 4px !important;
      white-space: normal !important;
      overflow-wrap: break-word !important;
      word-break: normal !important;
      line-height: 1.2 !important;
      text-align: center !important;
      vertical-align: middle !important;
    }

    .reports-overall-belanja-block .reports-subsection-title {
      color: #111827 !important;
    }

    .reports-overall-belanja-block .reports-table th,
    .reports-overall-belanja-block .reports-table th.reports-col-kitchen,
    .reports-overall-belanja-block .reports-table th.reports-col-rab,
    .reports-overall-belanja-block .reports-table th.reports-col-real-rab,
    .reports-overall-belanja-block .reports-table th.reports-col-total,
    .reports-overall-belanja-block .reports-table th.reports-col-ops,
    .reports-overall-belanja-block .reports-table th.reports-col-real-ops,
    .reports-overall-belanja-block .reports-table th.reports-col-gas {
      color: #1D4ED8 !important;
      background: #E5E7EB !important;
      font-weight: 600 !important;
    }

    .reports-overall-belanja-block .reports-table td {
      color: #18293F !important;
      font-weight: 500 !important;
    }

    .reports-overall-belanja-block .reports-table td.positive {
      color: #1DB96A !important;
      font-weight: 600 !important;
    }

    .reports-overall-belanja-block .reports-table td.negative {
      color: #E8404A !important;
      font-weight: 600 !important;
    }

    .reports-overall-belanja-block .reports-total-row td {
      color: #111827 !important;
      background: #E2E8F0 !important;
      border-top: 2.5px solid #334155 !important;
      border-bottom: 2.5px solid #334155 !important;
      font-weight: 700 !important;
    }

    .reports-table-overall thead th.reports-col-gas {
      white-space: normal !important;
      line-height: 1.15 !important;
    }

    .reports-table th,
    .reports-table-overall thead th.reports-col-kitchen,
    .reports-table-overall thead th.reports-col-rab,
    .reports-table-overall thead th.reports-col-real-rab,
    .reports-table-overall thead th.reports-col-total,
    .reports-table-overall thead th.reports-col-ops,
    .reports-table-overall thead th.reports-col-real-ops,
    .reports-table-overall thead th.reports-col-gas {
      color: #1D4ED8 !important;
      font-weight: 600 !important;
      background: #E5E7EB !important;
      border-color: #D2DAEA !important;
    }

    .reports-overall-belanja-block .reports-table-overall thead th > span {
      display: block !important;
    }

    .reports-overall-belanja-block .reports-table-overall thead th > .reports-header-parenthetical {
      white-space: nowrap !important;
      font-weight: 600 !important;
    }

    .reports-table-overall-operational th {
      font-size: 8.5px !important;
      line-height: 1.15 !important;
    }

    .reports-other-income-block {
      margin-top: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .reports-other-income-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 9px;
      margin-bottom: 6px;
      border: 1px solid #D2DAEA;
      border-radius: 7px;
      background: #F8FAFC;
      color: #637A96;
      font-size: 8px;
      font-weight: 700;
    }

    .reports-other-income-summary strong {
      color: #18293F;
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }

    .reports-table-other-income {
      table-layout: fixed !important;
    }

    .reports-table-other-income th:nth-child(1),
    .reports-table-other-income td:nth-child(1) {
      width: 13%;
    }

    .reports-table-other-income th:nth-child(2),
    .reports-table-other-income td:nth-child(2) {
      width: 24%;
    }

    .reports-table-other-income th:nth-child(3),
    .reports-table-other-income td:nth-child(3) {
      width: 18%;
    }

    .reports-table-other-income th:nth-child(4),
    .reports-table-other-income td:nth-child(4) {
      width: 45%;
    }

    .reports-other-income-note {
      white-space: normal !important;
      text-align: left !important;
    }

    .reports-table td {
      font-family: inherit !important;
      font-size: 13px !important;
      font-weight: 600 !important;
      font-variant-numeric: tabular-nums lining-nums !important;
      font-feature-settings: "tnum" 1, "lnum" 1 !important;
      letter-spacing: 0 !important;
      line-height: 1.3 !important;
      padding: 7px 8px !important;
      text-align: center;
      vertical-align: middle;
      border: 1px solid #C8D2DE !important;
      white-space: normal;
      overflow-wrap: anywhere;
      color: #18293F !important;
    }

    .reports-kitchen-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .reports-kitchen-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .reports-table-overall td:first-child,
    .reports-table-overall-operational td:first-child {
      text-align: left !important;
    }

    .reports-total-row td {
      font-weight: 700 !important;
      background: #E2E8F0 !important;
      border-top: 2px solid #64748B !important;
      border-bottom: 2px solid #64748B !important;
      text-align: center !important;
      vertical-align: middle !important;
    }

    .reports-table .positive {
      color: #1DB96A !important;
      font-weight: 600;
    }

    .reports-table .negative {
      color: #E8404A !important;
      font-weight: 600;
    }

    .reports-empty,
    .reports-error {
      border: 1px solid #d2daea !important;
      box-shadow: none !important;
      background: white !important;
    }

    .print-footer {
      margin-top: 14px;
      text-align: right;
      font-size: 10px;
      color: #637A96;
    }

    /* Belanja print overrides shared report styles and overall-table column widths. */
    .reports-table.reports-table-print-summary th {
      font-size: 7px !important;
      padding: 3px 1px !important;
    }
    .reports-table.reports-table-print-summary td {
      font-size: 7px !important;
      padding: 3px 1px !important;
    }
    .reports-overall-belanja-block .reports-table-overall.reports-table-print-summary thead th {
      font-size: 7px !important;
      padding: 3px 1px !important;
    }
    .reports-overall-belanja-block .reports-table-overall.reports-table-print-summary tbody td {
      font-size: 7px !important;
      padding: 3px 1px !important;
    }
    .reports-table-overall.reports-table-print-summary th:nth-child(1),
    .reports-table-overall.reports-table-print-summary td:nth-child(1) { width: 7% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(2),
    .reports-table-overall.reports-table-print-summary td:nth-child(2) { width: 4% !important; }
    .reports-table-overall.reports-table-print-summary th:nth-child(12),
    .reports-table-overall.reports-table-print-summary td:nth-child(12) { width: 14% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(1),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(1) { width: 7% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(2),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(2) { width: 8% !important; }
    .reports-table-overall.reports-table-print-summary--without-kpm th:nth-child(11),
    .reports-table-overall.reports-table-print-summary--without-kpm td:nth-child(11) { width: 18% !important; }

  </style>
</head>

<body>
  <div class="reports-print-document">
    <div class="reports-print-page reports-print-page-first">
      <header class="reports-header">
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>

        <div class="print-meta">
          ${period ? `<span>${escapeHtml(period)}</span>` : ''}
          ${kitchen ? `<span>${escapeHtml(kitchen)}</span>` : ''}
        </div>
      </header>

      ${firstPageHtml}

      ${!hasOperationalPage && mode !== 'belanja' ? `
        <div class="print-footer">
          Dicetak:
          ${printedAtText}
        </div>
      ` : ''}
    </div>

    ${hasOperationalPage ? `
      <div class="reports-print-page reports-print-page-operational">
        ${operationalHtml}

        <div class="print-footer">
          Dicetak:
          ${printedAtText}
        </div>
      </div>
    ` : ''}
  </div>
</body>
</html>
`

  /*
   * Ini sengaja mengikuti mekanisme V1:
   * iframe full viewport → write document → print → cleanup.
   */
  const iframe = document.createElement('iframe')

  iframe.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border: none;
    z-index: 99999;
    background: white;
  `

  document.body.appendChild(iframe)

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe)
    }
  }

  const { contentDocument, contentWindow } = iframe

  if (!contentDocument || !contentWindow) {
    cleanup()
    return
  }

  contentDocument.open()
  contentDocument.write(html)
  contentDocument.close()

  contentWindow.onafterprint = cleanup

  window.setTimeout(() => {
    contentWindow.focus()
    contentWindow.print()

    // Fallback jika browser tidak memanggil onafterprint.
    window.setTimeout(cleanup, 1000)
  }, 400)
}

function formatPrintCurrency(value: number) {
  return value === 0 ? '—' : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}

function parsePrintDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null

  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) return null

  return { year, month, day, date }
}

function formatPrintDate(value: string) {
  const parsed = parsePrintDate(value)
  if (!parsed) return value
  const month = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    timeZone: 'UTC'
  }).format(parsed.date).replace('.', '')
  return `${parsed.day}-${month}-${parsed.year}`
}

function formatPrintPeriod(startDate: string, endDate: string) {
  if (!startDate) return ''
  const end = endDate || startDate
  const startParts = parsePrintDate(startDate)
  const endParts = parsePrintDate(end)

  if (!startParts || !endParts) {
    return startDate === end
      ? `Periode : ${formatPrintDate(startDate)}`
      : `Periode : ${formatPrintDate(startDate)} s/d ${formatPrintDate(end)}`
  }

  if (startDate === end) {
    return `Periode : ${formatPrintDate(startDate)}`
  }

  return `Periode : ${formatPrintDate(startDate)} s/d ${formatPrintDate(end)}`
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

export { printReport, printOpsRealReport }


type OpsRealPrintReport = {
  rows: Array<{
    id: string
    transaction_date: string
    kitchen_id: string
    kitchen_name: string
    note: string | null
    amount: number
    opsBgnAmount: number
    difference: number
  }>
  kitchenTotals: Array<{ kitchenId: string; kitchenName: string; total: number }>
  grandTotal: number
  opsBgnTotal: number
  sisaOpsPencairan: number
  kitchenDifferenceTotals: Array<{ kitchenId: string; kitchenName: string; total: number }>
}

function printOpsRealReport(
  report: OpsRealPrintReport,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  const sortedRows = [...report.rows].sort((a, b) =>
    a.transaction_date.localeCompare(b.transaction_date) ||
    a.kitchen_name.localeCompare(b.kitchen_name, 'id', { sensitivity: 'base' })
  )
  const formatPdfDate = (value: string) => {
    const parsed = parsePrintDate(value)
    if (!parsed) return escapeHtml(value)
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(parsed.date)
  }
  const formatAmount = (value: number) =>
    new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)
  const detailRows = sortedRows.map((row, index) => {
    const previousDate = sortedRows[index - 1]?.transaction_date
    const dateBoundary = previousDate && previousDate !== row.transaction_date ? ' date-boundary' : ''
    const note = escapeHtml(row.note ?? '')
    return `<tr class="${dateBoundary.trim()}"><td class="date">${formatPdfDate(row.transaction_date)}</td><td>${escapeHtml(row.kitchen_name)}</td><td class="note">${note}</td><td class="number amount">Rp ${formatAmount(row.amount)}</td><td class="number amount">Rp ${formatAmount(row.opsBgnAmount)}</td><td class="number amount">Rp ${formatAmount(row.difference)}</td></tr>`
  }).join('')
  const period = startDate === endDate
    ? formatPrintDate(startDate)
    : `${formatPrintDate(startDate)} s/d ${formatPrintDate(endDate)}`
  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>OPS - Pencairan Real</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #172033; font: 12px Arial, sans-serif; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  .meta { margin: 0 0 14px; color: #475569; font-size: 12px; }
  h2 { margin: 14px 0 8px; font-size: 16px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 9px; vertical-align: middle; }
  th { background: #e8eef5; font-size: 13px; font-weight: 700; text-align: center; text-transform: uppercase; vertical-align: middle; }
  .summary th:nth-child(1), .summary td:nth-child(1) { width: 55%; }
  .summary th:nth-child(2), .summary td:nth-child(2) { width: 20%; }
  .summary th:nth-child(3), .summary td:nth-child(3) { width: 25%; }
  .details th:nth-child(1), .details td:nth-child(1) { width: 10%; }
  .details th:nth-child(2), .details td:nth-child(2) { width: 15%; }
  .details th:nth-child(3), .details td:nth-child(3) { width: 35%; }
  .details th:nth-child(4), .details td:nth-child(4),
  .details th:nth-child(5), .details td:nth-child(5),
  .details th:nth-child(6), .details td:nth-child(6) { width: 13.33%; }
  .date { white-space: nowrap; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.5; }
  .number { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; vertical-align: middle; }
  .total td { font-size: 13px; font-weight: 700; background: #eef2f7; border-top: 2px solid #64748b; vertical-align: middle; }
  .date-boundary td { border-top: 2px solid #64748b; }
  .amount { white-space: nowrap; }
  .kitchen-summary { break-before: page; page-break-before: always; }
  .kitchen-summary h2, .kitchen-summary table { break-inside: avoid; page-break-inside: avoid; }
  .kitchen-balance { margin-top: 18px; }
  .kitchen-balance td:last-child { text-align: right; white-space: nowrap; font-weight: 700; }
  .kitchen-balance .total td { border-top: 2px solid #64748b; }
  @media screen { body { padding: 18px; } }
</style>
</head>
<body>
  <h1>Laporan OPS - Pencairan Real</h1>
  <p class="meta">Periode: ${escapeHtml(period)} ${kitchenName ? ` · Dapur: ${escapeHtml(kitchenName)}` : ' · Semua dapur'}</p>
  <h2>Detail transaksi</h2>
  <table class="details">
    <thead><tr><th>Tanggal</th><th>Dapur</th><th>Catatan</th><th>Nominal OPS Real</th><th>Nominal OPS Pencairan BGN</th><th>Selisih</th></tr></thead>
    <tbody>
      ${detailRows}
      <tr class="total"><td colspan="3">TOTAL</td><td class="number">Rp ${formatAmount(report.grandTotal)}</td><td class="number">Rp ${formatAmount(report.opsBgnTotal)}</td><td class="number">Rp ${formatAmount(report.sisaOpsPencairan)}</td></tr>
    </tbody>
  </table>
  <section class="kitchen-summary">
  <h2>TOTAL OPS DAPUR (PENCAIRAN - REAL)</h2>
  <table class="kitchen-balance">
    <thead><tr><th>Dapur</th><th>Total OPS Dapur</th></tr></thead>
    <tbody>
      ${report.kitchenDifferenceTotals.map((item) => `<tr><td>${escapeHtml(item.kitchenName)}</td><td>Rp ${formatAmount(item.total)}</td></tr>`).join('')}
      <tr class="total"><td>GRAND TOTAL</td><td>Rp ${formatAmount(report.sisaOpsPencairan)}</td></tr>
    </tbody>
  </table>
  </section>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:0;z-index:99999;background:white;'
  document.body.appendChild(iframe)
  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
  }
  const { contentDocument, contentWindow } = iframe
  if (!contentDocument || !contentWindow) {
    cleanup()
    return
  }
  contentDocument.open()
  contentDocument.write(html)
  contentDocument.close()
  contentWindow.onafterprint = cleanup
  window.setTimeout(() => {
    contentWindow.focus()
    contentWindow.print()
    window.setTimeout(cleanup, 1000)
  }, 400)
}