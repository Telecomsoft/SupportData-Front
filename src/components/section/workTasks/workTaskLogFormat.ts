import { nameOf, TASK_HISTORY_STATES, TASK_TYPES, WORK_MODES, type Option } from '@src/data/type/lookups'
import { dateFn } from '@utility/dateConverter'
import { num, rial } from '@components/section/statements/statementFormat'

export type TaskLog = {
    id: number
    kind: number
    changedAt: string
    effectiveAt?: string
    oldState?: number
    newState?: number
    oldValue?: string
    newValue?: string
    userName?: string
    note?: string
}

export type HistoryChange = { label: string } & ({ value: string } | { before?: string; after?: string })
type HistoryEntry = { title: string; changes: HistoryChange[]; note?: string }
type Field = [key: string, label: string, format?: (value: unknown) => string | undefined]
type Fields = Record<string, unknown>

const text = (value: unknown) => typeof value === 'string' ? value.trim() || undefined : undefined
const numericValue = (value: unknown) => {
    const amount = typeof value === 'number' ? value : text(value) ? Number(value) : NaN
    return Number.isFinite(amount) ? amount : undefined
}
const option = (choices: Option[], fallback: string) => (value: unknown) => {
    const id = numericValue(value)
    return id == null ? undefined : nameOf(choices, id) || `${fallback} ${num(id)}`
}
const state = option(TASK_HISTORY_STATES, 'وضعیت شماره')
const money = (value: unknown) => rial(numericValue(value))
const fileName = (path?: string) => path?.split(/[\\/]/).filter(Boolean).pop()

export const historyDate = (value?: string) => {
    const date = value?.trim().replace(' ', 'T')
    return date && !Number.isNaN(Date.parse(date)) ? dateFn(date) : undefined
}

const snapshotFields: Field[] = [
    ['worktasktype', 'نوع دستورکار', option(TASK_TYPES, 'نوع شماره')],
    ['kioskid', 'کیوسک', value => numericValue(value) == null ? undefined : `شناسه ${num(numericValue(value))}`],
    ['workmode', 'نحوه انجام کار', option(WORK_MODES, 'روش شماره')],
    ['reportedissue', 'شرح گزارش'],
    ['diagnosisnote', 'توضیحات تکمیلی کارشناس'],
    ['workdonenote', 'کار انجام‌شده'],
    ['delayreason', 'علت تأخیر'],
    ['description', 'ملاحظات'],
    ['numberofvisits', 'تعداد دفعات مراجعه', value => num(numericValue(value))],
    ['costticket', 'هزینه بلیت', money],
    ['costtransportation', 'هزینه ایاب و ذهاب پیمانکار', money],
    ['coststay', 'هزینه اقامت', money],
    ['costother', 'سایر هزینه‌های پیمانکار', money],
    ['contractorotherpenalty', 'جرائم پیمانکار', money],
    ['customerinspectioncost', 'هزینه کارشناسی مشتری', money],
    ['customertransportationcost', 'هزینه ایاب و ذهاب مشتری', money],
    ['customerpartcost', 'هزینه قطعه مشتری', money],
    ['customerothercost', 'سایر هزینه‌های مشتری', money],
    ['receivedamount', 'مبلغ دریافت‌شده از مشتری', money],
    ['invoiceno', 'شماره فاکتور'],
]

const collectionFields = [
    ['errorids', 'خطاهای ثبت‌شده'],
    ['workitemids', 'فعالیت‌های ثبت‌شده'],
    ['replaceddevicemodelids', 'مدل قطعات تعویض‌شده'],
    ['attachments', 'پیوست‌ها'],
]

const readSnapshot = (value?: string): Fields | undefined => {
    if (!value?.trimStart().startsWith('{')) return
    try {
        const data = JSON.parse(value)
        if (data && typeof data === 'object' && !Array.isArray(data)) {
            return Object.fromEntries(Object.entries(data).map(([key, fieldValue]) => [key.toLowerCase(), fieldValue]))
        }
    } catch {
        // Older history can contain incomplete or unstructured data.
    }
}

const compare = (label: string, before?: string, after?: string): HistoryChange[] =>
    before === after ? [] : [{ label, before, after }]

const compareFields = (fields: Field[], before: Fields, after: Fields) =>
    fields.flatMap(([key, label, format = text]) => compare(label, format(before[key]), format(after[key])))

const asSet = (value: unknown) => new Set<string>(Array.isArray(value)
    ? value.filter(item => typeof item === 'number' || typeof item === 'string').map(String)
    : [])

const snapshotChanges = (before: Fields, after: Fields) => [
    ...compareFields(snapshotFields, before, after),
    ...collectionFields.flatMap(([key, label]): HistoryChange[] => {
        const oldItems = asSet(before[key])
        const newItems = asSet(after[key])
        const added = [...newItems].filter(item => !oldItems.has(item)).length
        const removed = [...oldItems].filter(item => !newItems.has(item)).length
        const value = [added ? `${num(added)} مورد اضافه شد` : '', removed ? `${num(removed)} مورد حذف شد` : ''].filter(Boolean).join('، ')
        return value ? [{ label, value }] : []
    }),
]

const person = (value?: string) => {
    const name = text(value)
    if (!name || name === '-') return undefined
    const parts = /^#(\d+)(?:\s+(.+))?$/.exec(name)
    return parts ? parts[2] || `شناسه ${num(Number(parts[1]))}` : name
}

const assignment = (value?: string) => {
    const separator = value?.lastIndexOf(' / ') ?? -1
    return separator < 0
        ? { assignee: person(value) }
        : { assignee: person(value?.slice(0, separator)), contractor: person(value?.slice(separator + 3)) }
}

const dateFields: Field[] = [
    ['ReportedAt', 'زمان گزارش', value => historyDate(text(value))],
    ['FinishedAt', 'زمان انجام کار', value => historyDate(text(value))],
]
const readDates = (value?: string): Fields =>
    Object.fromEntries(Array.from((value ?? '').matchAll(/(?:^|;\s*)(ReportedAt|FinishedAt)=([^;]*)/g), match => [match[1], match[2]]))

const paymentFields: Field[] = [
    ['isPaid', 'وضعیت پرداخت', value => value === 'True' ? 'پرداخت شده' : value === 'False' ? 'پرداخت نشده' : undefined],
    ['amount', 'مبلغ پرداخت‌شده', value => numericValue(value) == null ? undefined : rial(numericValue(value))],
    ['reference', 'مرجع پرداخت'],
    ['paidAt', 'تاریخ پرداخت', value => historyDate(text(value))],
]
const readPayment = (value?: string): Fields | undefined => {
    const match = /^IsPaid=(True|False); PaidAmount=([^;]*); PaymentRef=(.*); PaidAt=(.*)$/s.exec(value ?? '')
    if (match) return { isPaid: match[1], amount: match[2], reference: match[3], paidAt: match[4] }
}

const readPart = (value: string | undefined, modelNames?: ReadonlyMap<number, string>) => {
    const match = /^(removed|fitted): model #(\d+)(?: serial (.*))?$/is.exec(value ?? '')
    if (!match) return
    const id = Number(match[2])
    const serial = text(match[3])
    const removed = match[1].toLowerCase() === 'removed'
    return {
        removed,
        label: removed ? 'قطعه خارج‌شده' : 'قطعه نصب‌شده',
        value: [modelNames?.get(id) || `مدل شماره ${num(id)}`, serial && serial !== '-' ? `سریال ${serial}` : ''].filter(Boolean).join(' · '),
    }
}

export const formatWorkTaskLog = (log: TaskLog, modelNames?: ReadonlyMap<number, string>): HistoryEntry => {
    const note = text(log.note)
    switch (log.kind) {
        case 1: {
            const after = state(log.newState)
            return log.oldState == null && after
                ? { title: 'وضعیت اولیه', changes: [{ label: 'وضعیت', value: after }], note }
                : { title: 'تغییر وضعیت', changes: compare('وضعیت', state(log.oldState), after), note }
        }
        case 2: {
            const before = assignment(log.oldValue)
            const after = assignment(log.newValue)
            return { title: 'ارجاع دستورکار', changes: [
                ...compare('مسئول انجام', before.assignee, after.assignee),
                ...compare('پیمانکار', before.contractor, after.contractor),
            ], note }
        }
        case 3:
            return { title: 'تصحیح تاریخ', changes: compareFields(dateFields, readDates(log.oldValue), readDates(log.newValue)), note }
        case 4: {
            const parts = [readPart(log.oldValue, modelNames), readPart(log.newValue, modelNames)].filter(part => part != null)
            if (parts.length) {
                const title = parts.length === 2 ? 'تعویض قطعه'
                    : parts[0].removed ? 'خارج کردن قطعه' : 'نصب قطعه'
                return { title, changes: parts, note: text(note?.replace(/^part replaced\s*:?\s*/i, '')) }
            }
            const beforePayment = readPayment(log.oldValue)
            const afterPayment = readPayment(log.newValue)
            if (beforePayment || afterPayment) {
                return { title: 'ثبت پرداخت', changes: compareFields(paymentFields, beforePayment ?? {}, afterPayment ?? {}),
                    note: note === 'Payment recorded' ? undefined : note }
            }
            const before = readSnapshot(log.oldValue)
            const after = readSnapshot(log.newValue)
            return { title: 'ویرایش دستورکار', changes: before && after ? snapshotChanges(before, after) : [], note }
        }
        case 5: {
            const name = fileName(log.newValue || log.oldValue)
            return { title: log.newValue ? 'افزودن پیوست' : log.oldValue ? 'حذف پیوست' : 'تغییر پیوست',
                changes: name ? [{ label: 'فایل', value: name }] : [], note }
        }
        default:
            return { title: 'تغییر دستورکار', changes: [], note }
    }
}
