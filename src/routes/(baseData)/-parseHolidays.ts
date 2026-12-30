import jalaali from 'jalaali-js'
import * as XLSX from 'xlsx'

export function parseHolidays(buffer: ArrayBuffer) {
  const book = XLSX.read(buffer, { sheets: 0, sheetRows: 1002 })
  const sheet = book.Sheets[book.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, blankrows: true })
  const [dateHeader, nameHeader] = rows.shift() ?? []
  if (!['تاریخ شمسی', 'تاریخ', 'Date'].includes(String(dateHeader).trim()) ||
      !['عنوان تعطیلی', 'عنوان', 'Name'].includes(String(nameHeader).trim()))
    throw new Error('ستون‌های تاریخ شمسی و عنوان تعطیلی را مطابق فایل نمونه وارد کنید.')
  if (rows.length > 1000) throw new Error('حداکثر ۱۰۰۰ ردیف مجاز است.')
  const result: { date: string; name: string }[] = []
  rows.forEach(([raw, title], i) => {
    const name = String(title ?? '').trim()
    const value = String(raw ?? '').trim().replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15))
    if (!value && !name) return
    const invalid = new Error('تاریخ یا عنوان نامعتبر در ردیف ' + (i + 2))
    if (!name) throw invalid
    let y: number, m: number, d: number
    if (typeof raw === 'number') {
      const parts = XLSX.SSF.parse_date_code(raw, { date1904: !!book.Workbook?.WBProps?.date1904 })
      if (!parts) throw invalid
      ;({ y, m, d } = parts)
    } else {
      if (!/^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(value)) throw invalid
      ;[y, m, d] = value.split(/[/-]/).map(Number)
      if (y < 1600) {
        if (!jalaali.isValidJalaaliDate(y, m, d)) throw invalid
        const g = jalaali.toGregorian(y, m, d)
        y = g.gy
        m = g.gm
        d = g.gd
      }
    }
    const date = new Date(Date.UTC(y, m - 1, d))
    if (y < 2000 || y > 9999 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) throw invalid
    result.push({ date: date.toISOString().slice(0, 10), name })
  })
  if (!result.length) throw new Error('فایل فاقد اطلاعات تعطیلات است.')
  return result
}
