import ExcelJS from 'exceljs'
import type { Summary } from '../../shared/api'
import { addDays, dateText } from './utils/time'

const brand = 'FF801829'
const ink = 'FF302521'
const duration = '[h]:mm:ss;[Red]-[h]:mm:ss;"–"'
const count = '#,##0;[Red]-#,##0;"–"'
const days = (seconds: number) => seconds / 86400
const day = (iso: string) => new Date(iso + 'T00:00:00Z')
const fill = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
})
const rule: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FFD8BEBB' } }
const font = (argb = ink, bold = false, size = 10) => ({
  name: 'Calibri',
  color: { argb },
  bold,
  size,
})

function prepare(
  book: ExcelJS.Workbook,
  name: string,
  report: Summary,
  headers: (string | Date)[],
  widths: number[],
  length: number,
) {
  const freeze = name === 'Daily hours' || length > 20
  const sheet = book.addWorksheet(name, {
    views: [
      {
        showGridLines: false,
        ...(freeze ? { state: 'frozen' as const, ySplit: 5, xSplit: 2 } : {}),
      },
    ],
    properties: { tabColor: { argb: name === 'Daily hours' ? 'FFBA8984' : brand } },
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.25, right: 0.25, top: 0.25, bottom: 0.25, header: 0.1, footer: 0.1 },
      ...(freeze ? { printTitlesRow: '1:5' } : {}),
    },
  })
  sheet.getColumn(1).width = 2
  const end = addDays(report.to, -1)
  const label = (date: string) =>
    dateText(date, { month: 'short', day: 'numeric', year: 'numeric' })
  const period = { day: 'Daily', week: 'Weekly', month: 'Monthly' }[report.period]
  sheet.getCell('B2').value = period + ' attendance'
  sheet.getCell('B2').font = font(brand, true, 14)
  sheet.getRow(2).height = 26
  sheet.getCell('B3').value = name
  sheet.getCell('B3').font = font(ink, true)
  sheet.getCell('C3').value =
    report.from === end ? label(end) : label(report.from) + ' – ' + label(end)
  sheet.getCell('C3').font = font('FF71615B')
  sheet.getRow(3).height = 18
  sheet.getRow(4).height = 8
  headers.forEach((value, index) => {
    const col = index + 2
    sheet.getColumn(col).width = widths[index]!
    sheet.getRow(2).getCell(col).border = { bottom: rule }
    const cell = sheet.getRow(5).getCell(col)
    cell.value = value
    cell.font = font('FFFFFFFF', true)
    cell.fill = fill(value instanceof Date ? 'FF594442' : brand)
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    if (value instanceof Date) cell.numFmt = 'ddd dd'
    if (index) cell.border = { left: { style: 'thin', color: { argb: 'FFFFFFFF' } } }
  })
  sheet.getRow(5).height = 24
  if (!length) {
    sheet.getCell('B6').value = 'No employee records for this period.'
    sheet.getCell('B6').font = font()
  }
  return sheet
}

function formatRow(row: ExcelJS.Row, last: number, total = false) {
  row.height = total ? 23 : 20
  for (let col = 2; col <= last; col++) {
    const cell = row.getCell(col)
    cell.font = font(total ? brand : ink, total || col === 2)
    cell.alignment = {
      vertical: 'middle',
      horizontal: col === 2 ? 'left' : 'right',
      indent: 1,
      wrapText: col === 2,
    }
    if (total) {
      cell.fill = fill('FFF3E5E1')
      cell.border = { top: rule }
    } else if (row.number % 2 === 0) cell.fill = fill('FFFAF6F1')
  }
}

function highlight(sheet: ExcelJS.Worksheet, ref: string) {
  sheet.addConditionalFormatting({
    ref,
    rules: [
      {
        type: 'cellIs',
        operator: 'greaterThan',
        formulae: [0],
        priority: 1,
        style: { font: { bold: true, color: { argb: brand } }, fill: fill('FFF8E5DF') },
      },
    ],
  })
}

export function attendanceWorkbook(report: Summary) {
  const book = new ExcelJS.Workbook()
  book.creator = 'Time Tracker'
  book.calcProperties.fullCalcOnLoad = true
  const rows = [...report.rows].sort(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.user_id.localeCompare(b.user_id) ||
      a.date.localeCompare(b.date),
  )
  const people = new Map<string, Summary['rows']>()
  for (const row of rows) {
    if (!people.has(row.user_id)) people.set(row.user_id, [])
    people.get(row.user_id)!.push(row)
  }
  const dates =
    report.period === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(report.from, i)) : []
  const width = rows.reduce((n, r) => Math.max(n, r.name.length + 6), 30)
  const summary = prepare(
    book,
    'Team summary',
    report,
    ['Employee', 'Net hours', 'Overtime', 'Late arrivals', ...dates.map(day)],
    [Math.min(width, 65), 18, 17, 18, ...dates.map(() => 14)],
    people.size,
  )
  const daily = prepare(
    book,
    'Daily hours',
    report,
    ['Employee', 'Date', 'Net hours', 'Overtime', 'Late arrivals'],
    [Math.min(width, 65), 27, 20, 19, 21],
    rows.length,
  )
  if (!rows.length) return book
  const last = 5 + rows.length
  const keyColumn = 6 + dates.length
  const key = summary.getColumn(keyColumn).letter
  summary.getColumn(keyColumn).hidden = true
  daily.getColumn(7).hidden = true
  daily.getCell('G5').value = 'Employee key'
  daily.autoFilter = 'B5:G' + last
  const range = (col: string) => "'Daily hours'!$" + col + '$6:$' + col + '$' + last
  let person = 0
  for (const records of people.values()) {
    person++
    for (const r of records) {
      const row = daily.addRow([
        null,
        r.name,
        day(r.date),
        days(r.net_seconds),
        days(r.overtime_seconds),
        r.late_arrivals,
        person,
      ])
      formatRow(row, 6)
      row.getCell(3).numFmt = 'ddd, dd mmm yyyy'
      row.getCell(4).numFmt = row.getCell(5).numFmt = duration
      row.getCell(6).numFmt = count
      if (r === records[0])
        row.eachCell((cell) => {
          cell.border = { top: rule }
        })
    }
    const row = summary.addRow([null, records[0]!.name])
    row.getCell(keyColumn).value = person
    const criteria = range('G') + ',$' + key + row.number
    const totals = records.reduce(
      (a, r) => [a[0] + r.net_seconds, a[1] + r.overtime_seconds, a[2] + r.late_arrivals],
      [0, 0, 0],
    )
    for (const [i, col] of ['D', 'E', 'F'].entries()) {
      const cell = row.getCell(i + 3)
      cell.value = {
        formula: 'SUMIFS(' + range(col) + ',' + criteria + ')',
        result: i === 2 ? totals[i] : days(totals[i]),
      }
      cell.numFmt = i === 2 ? count : duration
    }
    dates.forEach((date, i) => {
      const cell = row.getCell(i + 6)
      cell.value = {
        formula:
          'SUMIFS(' +
          range('D') +
          ',' +
          criteria +
          ',' +
          range('C') +
          ',' +
          summary.getColumn(i + 6).letter +
          '$5)',
        result: days(records.find((r) => r.date === date)?.net_seconds ?? 0),
      }
      cell.numFmt = duration
    })
    formatRow(row, keyColumn - 1)
  }
  const total = summary.addRow([null, 'Team total'])
  for (let i = 3; i < keyColumn; i++) {
    const col = summary.getColumn(i)
    let result = 0
    for (let n = 6; n < total.number; n++)
      result += Number(summary.getRow(n).getCell(i).result ?? 0)
    total.getCell(i).value = {
      formula: 'SUM(' + col.letter + '6:' + col.letter + (total.number - 1) + ')',
      result,
    }
    total.getCell(i).numFmt = i === 5 ? count : duration
  }
  formatRow(total, keyColumn - 1, true)
  highlight(summary, 'D6:E' + (total.number - 1))
  highlight(daily, 'E6:F' + last)
  return book
}

export async function downloadWorkbook(report: Summary) {
  const book = attendanceWorkbook(report)
  const data = await book.xlsx.writeBuffer()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  link.download = 'time-' + report.from + '.xlsx'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
