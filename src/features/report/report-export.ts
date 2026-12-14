import type ExcelJS from 'exceljs'
import type { OpsRealReport } from './ops-real-report'

import type {
  OverallReport,
  IncomeReport,
  SupplierReport
} from './reports-service'

import { getOperationalKitchenLabel } from './reports-service'
import {
  getAvailableOperationalTypes,
  isOperationalTypeAvailable
} from '@/features/transactions/operational-policy'

async function loadExcelJS() {
  return import('exceljs')
}

function formatDateForFilename(date: string) {
  return date.replaceAll('-', '')
}

async function downloadWorkbook(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer()

  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename
  anchor.click()

  URL.revokeObjectURL(url)
}

function setupWorksheet(worksheet: ExcelJS.Worksheet, landscape = true) {
  worksheet.pageSetup = {
    orientation: landscape ? 'landscape' : 'portrait',
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalDpi: 300,
    verticalDpi: 300
  }

  worksheet.views = [
    {
      state: 'frozen',
      ySplit: 1
    }
  ]
}

function createWorkbook(ExcelJSRuntime: typeof ExcelJS) {
  const workbook = new ExcelJSRuntime.Workbook()

  workbook.creator = 'SIM SPPG'
  workbook.created = new Date()

  return workbook
}

function styleHeader(row: ExcelJS.Row) {
  row.font = {
    bold: true,
    color: {
      argb: 'FFFFFFFF'
    }
  }

  row.alignment = {
    horizontal: 'center',
    vertical: 'middle'
  }

  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: {
        argb: 'FF1F2937'
      }
    }

    cell.border = {
      top: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      },
      left: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      },
      bottom: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      },
      right: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      }
    }
  })

  row.height = 24
}

function styleBody(worksheet: ExcelJS.Worksheet) {
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return
    }

    row.eachCell((cell) => {
      cell.border = {
        top: {
          style: 'thin',
          color: {
            argb: 'FFE5E7EB'
          }
        },
        left: {
          style: 'thin',
          color: {
            argb: 'FFE5E7EB'
          }
        },
        bottom: {
          style: 'thin',
          color: {
            argb: 'FFE5E7EB'
          }
        },
        right: {
          style: 'thin',
          color: {
            argb: 'FFE5E7EB'
          }
        }
      }

      cell.alignment = {
        vertical: 'middle'
      }
    })
  })
}

function styleTotalRow(row: ExcelJS.Row) {
  row.font = {
    bold: true
  }

  row.eachCell((cell) => {
    cell.border = {
      top: {
        style: 'medium',
        color: {
          argb: 'FF9CA3AF'
        }
      },
      left: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      },
      bottom: {
        style: 'medium',
        color: {
          argb: 'FF9CA3AF'
        }
      },
      right: {
        style: 'thin',
        color: {
          argb: 'FFD1D5DB'
        }
      }
    }
  })
}

function setCurrencyColumns(worksheet: ExcelJS.Worksheet, columns: number[]) {
  for (const columnNumber of columns) {
    worksheet.getColumn(columnNumber).numFmt = '#,##0'
  }
}

function setColumnWidths(
  worksheet: ExcelJS.Worksheet,
  widths: Record<number, number>
) {
  for (const [columnNumber, width] of Object.entries(widths)) {
    worksheet.getColumn(Number(columnNumber)).width = width
  }
}

function addReportTitle(
  worksheet: ExcelJS.Worksheet,
  title: string,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  worksheet.insertRow(1, [title])
  worksheet.mergeCells(1, 1, 1, 9)

  const titleCell = worksheet.getCell(1, 1)

  titleCell.font = {
    bold: true,
    size: 16
  }

  titleCell.alignment = {
    horizontal: 'center',
    vertical: 'middle'
  }

  worksheet.insertRow(2, [`Periode: ${startDate} s/d ${endDate}`])

  if (kitchenName) {
    worksheet.insertRow(3, [`Dapur: ${kitchenName}`])
  }

  const headerRowNumber = kitchenName ? 4 : 3

  worksheet.getRow(headerRowNumber).font = {
    bold: true
  }
}

function addDailyDetailRows(
  worksheet: ExcelJS.Worksheet,
  rows: OverallReport['daily']
) {
  for (const row of rows) {
    worksheet.addRow([
      row.date,
      row.income,
      row.expense,
      row.totalRAB,
      row.operational,
      row.opsDisbursementReal,
      row.totalOpsKitchenBalance,
      row.gas,
      row.opsReal,
      row.totalOpsBalance
    ])
  }
}

function createOverallDetailSheet(
  workbook: ExcelJS.Workbook,
  report: OverallReport
) {
  const worksheet = workbook.addWorksheet('Detail Harian')

  setupWorksheet(worksheet)
  worksheet.addRow([
    'Tanggal',
    'RAB - Pencairan',
    'RAB - Real',
    'Total RAB',
    'OPS - Pencairan',
    'OPS - Pencairan Real',
    'Total OPS Dapur',
    'OPS - Arutala',
    'OPS - Arutala Real',
    'Total OPS Arutala'
  ])
  styleHeader(worksheet.getRow(1))

  addDailyDetailRows(worksheet, report.daily)

  const totalRow = worksheet.addRow([
    'GRAND TOTAL',
    report.totals.income,
    report.totals.expense,
    report.totals.totalRAB,
    report.totals.operational,
    report.totals.opsDisbursementReal,
    report.totals.totalOpsKitchenBalance,
    report.totals.gas,
    report.totals.opsReal,
    report.totals.totalOpsBalance
  ])
  styleTotalRow(totalRow)

  setCurrencyColumns(worksheet, [2, 3, 4, 5, 6, 7, 8, 9, 10])
  setColumnWidths(worksheet, {
    1: 16,
    2: 18,
    3: 18,
    4: 18,
    5: 18,
    6: 18,
    7: 18,
    8: 18,
    9: 20,
    10: 22
  })
  styleBody(worksheet)
}

function createSupplierDetailSheet(
  workbook: ExcelJS.Workbook,
  report: SupplierReport
) {
  const worksheet = workbook.addWorksheet('Detail Harian')

  setupWorksheet(worksheet)

  worksheet.addRow([
    'Tanggal',
    'Dapur',
    'Arutala',
    'Sukalarang',
    'Aris',
    'Babinsa',
    'Total'
  ])

  styleHeader(worksheet.getRow(1))

  for (const day of report.dailyRows) {
    for (const row of day.kitchens) {
      worksheet.addRow([
        day.date,
        row.kitchenName,
        row.Arutala,
        row.Sukalarang,
        row.Aris,
        row.Babinsa,
        row.Total
      ])
    }
  }

  setCurrencyColumns(worksheet, [3, 4, 5, 6, 7])
  setColumnWidths(worksheet, {
    1: 16,
    2: 28,
    3: 18,
    4: 18,
    5: 18,
    6: 18,
    7: 18
  })
  styleBody(worksheet)
}

function createOverallSummarySheet(
  workbook: ExcelJS.Workbook,
  report: OverallReport,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  const worksheet = workbook.addWorksheet('Laporan Keseluruhan')

  setupWorksheet(worksheet)
  addReportTitle(
    worksheet,
    'LAPORAN KESELURUHAN',
    startDate,
    endDate,
    kitchenName
  )

  const headerRowNumber = kitchenName ? 4 : 3

  worksheet.insertRow(headerRowNumber, [
    'Dapur',
    'RAB - Pencairan',
    'RAB - Real',
    'Total RAB',
    'OPS - Pencairan',
    'OPS - Pencairan Real',
    'Total OPS Dapur',
    'OPS - Arutala',
    'OPS - Arutala Real',
    'Total OPS Arutala'
  ])

  styleHeader(worksheet.getRow(headerRowNumber))

  for (const row of report.kitchens) {
    worksheet.addRow([
      row.kitchenName,
      row.income,
      row.expense,
      row.totalRAB,
      row.operational,
      row.opsDisbursementReal,
      row.totalOpsKitchenBalance,
      row.gas,
      row.opsReal,
      row.totalOpsBalance
    ])
  }

  const totalRow = worksheet.addRow([
    'GRAND TOTAL',
    report.totals.income,
    report.totals.expense,
    report.totals.totalRAB,
    report.totals.operational,
    report.totals.opsDisbursementReal,
    report.totals.totalOpsKitchenBalance,
    report.totals.gas,
    report.totals.opsReal,
    report.totals.totalOpsBalance
  ])

  styleTotalRow(totalRow)

  const operationalSpacer = worksheet.addRow([])
  operationalSpacer.height = 8

  const operationalTitleRow = worksheet.addRow(['PENCAIRAN OPERASIONAL'])
  worksheet.mergeCells(
    operationalTitleRow.number,
    1,
    operationalTitleRow.number,
    6
  )

  const operationalHeaderRow = worksheet.addRow([
    'Dapur',
    'Sewa SPPG',
    'Sewa Kendaraan',
    'Gaji Relawan',
    'Insentif PIC',
    'Total Gaji dan Insentif'
  ])
  styleHeader(operationalHeaderRow)

  for (const row of report.kitchens) {
    const hasSalaryOrIncentive = getAvailableOperationalTypes(
      row.kitchenName,
      endDate
    ).some((type) => type === 'relawan_salary' || type === 'pic_incentive')

    worksheet.addRow([
      getOperationalKitchenLabel(row.kitchenName, row.recipientName),
      row.sppgRent,
      row.vehicleRentMapped ? row.vehicleRent : '—',
      isOperationalTypeAvailable(row.kitchenName, 'relawan_salary', endDate)
        ? row.relawanSalary
        : '—',
      isOperationalTypeAvailable(row.kitchenName, 'pic_incentive', endDate)
        ? row.picIncentive
        : '—',
      hasSalaryOrIncentive ? row.totalSalaryAndIncentive : '—'
    ])
  }

  const operationalTotalRow = worksheet.addRow([
    'GRAND TOTAL',
    report.totals.sppgRent,
    report.totals.vehicleRent,
    report.totals.relawanSalary,
    report.totals.picIncentive,
    report.totals.totalSalaryAndIncentive
  ])
  styleTotalRow(operationalTotalRow)

  setCurrencyColumns(worksheet, [2, 3, 4, 5, 6])
  setColumnWidths(worksheet, {
    1: 34,
    2: 18,
    3: 18,
    4: 18,
    5: 18,
    6: 24
  })
  styleBody(worksheet)
}

function createPencairanSheet(
  workbook: ExcelJS.Workbook,
  report: IncomeReport,
  startDate: string,
  endDate: string
) {
  const worksheet = workbook.addWorksheet('Pencairan Belanja')

  setupWorksheet(worksheet)
  addReportTitle(worksheet, 'PENCAIRAN BELANJA', startDate, endDate)

  worksheet.addRow([
    'Nama Supplier - Rekening',
    'Nama Pemilik',
    'Rekening Bank',
    'Total'
  ])
  styleHeader(worksheet.getRow(3))

  for (const row of report.rows) {
    worksheet.addRow([row.supplierName, row.ownerName, row.bank, row.total])
  }

  const totalRow = worksheet.addRow([
    'GRAND TOTAL',
    '',
    '',
    report.grandTotal
  ])
  styleTotalRow(totalRow)

  setCurrencyColumns(worksheet, [4])
  setColumnWidths(worksheet, {
    1: 30,
    2: 28,
    3: 32,
    4: 20
  })
  styleBody(worksheet)
}


function createSupplierSummarySheet(
  workbook: ExcelJS.Workbook,
  report: SupplierReport,
  kitchenName?: string
) {
  const worksheet = workbook.addWorksheet('Rekap Pengeluaran')

  setupWorksheet(worksheet)

  if (kitchenName) {
    worksheet.addRow([`Dapur: ${kitchenName}`])
    worksheet.mergeCells(1, 1, 1, 7)

    const kitchenTitle = worksheet.getCell(1, 1)

    kitchenTitle.font = {
      bold: true,
      size: 14
    }

    kitchenTitle.alignment = {
      horizontal: 'center',
      vertical: 'middle'
    }
  }

  worksheet.addRow([
    'Dapur',
    'Arutala',
    'Sukalarang',
    'Aris',
    'Babinsa',
    'Total'
  ])

  styleHeader(worksheet.getRow(1))

  for (const row of report.summaryRows) {
    worksheet.addRow([
      row.kitchenName,
      row.Arutala,
      row.Sukalarang,
      row.Aris,
      row.Babinsa,
      row.Total
    ])
  }

  const totalRow = worksheet.addRow([
    'GRAND TOTAL',
    report.totals.Arutala,
    report.totals.Sukalarang,
    report.totals.Aris,
    report.totals.Babinsa,
    report.totals.Total
  ])

  styleTotalRow(totalRow)
  setCurrencyColumns(worksheet, [2, 3, 4, 5, 6])

  setColumnWidths(worksheet, {
    1: 28,
    2: 18,
    3: 18,
    4: 18,
    5: 18,
    6: 18
  })

  styleBody(worksheet)
}

export async function exportPencairanReport(
  report: IncomeReport,
  startDate: string,
  endDate: string
) {
  const { default: ExcelJSRuntime } = await loadExcelJS()
  const workbook = createWorkbook(ExcelJSRuntime)

  createPencairanSheet(workbook, report, startDate, endDate)

  const filename = `laporan-pencairan-${formatDateForFilename(
    startDate
  )}-${formatDateForFilename(endDate)}.xlsx`

  await downloadWorkbook(workbook, filename)
}

export async function exportOverallReport(
  report: OverallReport,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  const { default: ExcelJSRuntime } = await loadExcelJS()
  const workbook = createWorkbook(ExcelJSRuntime)

  createOverallSummarySheet(workbook, report, startDate, endDate, kitchenName)
  createOverallDetailSheet(workbook, report)

  const filename = `laporan-keseluruhan-${formatDateForFilename(
    startDate
  )}-${formatDateForFilename(endDate)}.xlsx`

  await downloadWorkbook(workbook, filename)
}

export async function exportSupplierReport(
  report: SupplierReport,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  const { default: ExcelJSRuntime } = await loadExcelJS()
  const workbook = createWorkbook(ExcelJSRuntime)

  createSupplierSummarySheet(workbook, report, kitchenName)
  createSupplierDetailSheet(workbook, report)

  const filename = `rekap-pengeluaran-${formatDateForFilename(
    startDate
  )}-${formatDateForFilename(endDate)}.xlsx`

  await downloadWorkbook(workbook, filename)
}

export async function exportOpsRealReport(
  report: OpsRealReport,
  startDate: string,
  endDate: string,
  kitchenName?: string
) {
  const { default: ExcelJSRuntime } = await loadExcelJS()
  const workbook = createWorkbook(ExcelJSRuntime)

  const summary = workbook.addWorksheet('Rekap OPS Real')
  setupWorksheet(summary)
  summary.addRow(['LAPORAN OPS - PENCAIRAN REAL'])
  summary.mergeCells(1, 1, 1, 6)
  summary.getCell(1, 1).font = { bold: true, size: 16 }
  summary.getCell(1, 1).alignment = { horizontal: 'center' }
  summary.addRow([`Periode: ${startDate} s/d ${endDate}`])
  if (kitchenName) summary.addRow([`Dapur: ${kitchenName}`])
  const headerRow = kitchenName ? 4 : 3
  summary.insertRow(headerRow, [
    'DAPUR',
    'JUMLAH PENCAIRAN',
    'TOTAL PENCAIRAN',
    'JUMLAH OPS PENCAIRAN REAL',
    'TOTAL OPS PENCAIRAN REAL',
    'SELISIH'
  ])
  styleHeader(summary.getRow(headerRow))

  for (const row of report.kitchenTotals) {
    summary.addRow([
      row.kitchenName,
      row.opsBgnTransactionCount,
      row.opsBgnTotal,
      row.transactionCount,
      row.total,
      row.difference
    ])
  }

  const totalPencairanCount = report.kitchenTotals.reduce(
    (total, row) => total + row.opsBgnTransactionCount,
    0
  )
  const totalRealCount = report.kitchenTotals.reduce(
    (total, row) => total + row.transactionCount,
    0
  )
  const totalRow = summary.addRow([
    'GRAND TOTAL',
    totalPencairanCount,
    report.opsBgnTotal,
    totalRealCount,
    report.grandTotal,
    report.sisaOpsPencairan
  ])
  styleTotalRow(totalRow)
  setCurrencyColumns(summary, [3, 5, 6])
  setColumnWidths(summary, {
    1: 30,
    2: 20,
    3: 22,
    4: 20,
    5: 22,
    6: 22
  })
  styleBody(summary)

  const detail = workbook.addWorksheet('Detail Transaksi')
  setupWorksheet(detail)
  detail.addRow([
    'TANGGAL',
    'DAPUR',
    'CATATAN OPS PENCAIRAN',
    'CATATAN PENCAIRAN OPS REAL',
    'NOMINAL OPS PENCAIRAN BGN',
    'NOMINAL OPS PENCAIRAN REAL',
    'SELISIH',
    'STATUS'
  ])
  styleHeader(detail.getRow(1))

  const sortedRows = [...report.rows].sort((a, b) =>
    a.transaction_date.localeCompare(b.transaction_date) ||
    a.kitchen_name.localeCompare(b.kitchen_name, 'id', { sensitivity: 'base' })
  )

  const statusLabel = (status: OpsRealReport['rows'][number]['status']) => {
    if (status === 'missing-real') return 'Belum input OPS Real'
    if (status === 'missing-pencairan') return 'Tidak ada Pencairan'
    return 'Valid'
  }

  for (const row of sortedRows) {
    const [year, month, day] = row.transaction_date.split('-').map(Number)
    detail.addRow([
      new Date(Date.UTC(year, month - 1, day)),
      row.kitchen_name,
      row.pencairanNote ?? '',
      row.note ?? '',
      row.opsBgnAmount,
      row.amount,
      row.difference,
      statusLabel(row.status)
    ])
  }

  const detailTotal = detail.addRow([
    '',
    'GRAND TOTAL',
    '',
    '',
    report.opsBgnTotal,
    report.grandTotal,
    report.sisaOpsPencairan,
    ''
  ])
  styleTotalRow(detailTotal)
  setCurrencyColumns(detail, [5, 6, 7])
  setColumnWidths(detail, {
    1: 18,
    2: 22,
    3: 40,
    4: 40,
    5: 20,
    6: 20,
    7: 20,
    8: 20
  })
  styleBody(detail)
  detail.getColumn(1).numFmt = 'dd-mmm-yyyy'
  detail.getColumn(1).alignment = { horizontal: 'center', vertical: 'middle' }
  detail.getColumn(2).alignment = { vertical: 'middle' }
  detail.getColumn(3).alignment = { vertical: 'top', wrapText: true }
  detail.getColumn(4).alignment = { vertical: 'top', wrapText: true }
  detail.getColumn(8).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }

  for (let rowNumber = 2; rowNumber < detail.rowCount; rowNumber += 1) {
    const currentDate = sortedRows[rowNumber - 2]?.transaction_date
    const nextDate = sortedRows[rowNumber - 1]?.transaction_date
    if (currentDate !== nextDate) {
      detail.getRow(rowNumber).eachCell({ includeEmpty: true }, (cell) => {
        cell.border = {
          ...cell.border,
          bottom: { style: 'medium', color: { argb: 'FF64748B' } }
        }
      })
    }
  }

  const filename = `ops-pencairan-real-${formatDateForFilename(startDate)}-${formatDateForFilename(endDate)}.xlsx`
  await downloadWorkbook(workbook, filename)
}
