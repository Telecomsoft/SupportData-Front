import type { Option } from './lookups'

export type TechnicianOption = Option & { provinceID?: number | null }
export type ManualAssignee = { name: string; phone: string; nationalCode: string }
export type TaskAssignee =
    | { mode: 'directory'; person: TechnicianOption | null }
    | { mode: 'manual'; contact: ManualAssignee }

export const emptyAssignee: TaskAssignee = { mode: 'directory', person: null }

const normalizeDigits = (text: string) => text.replace(/[۰-۹٠-٩]/g, digit => {
    const code = digit.charCodeAt(0)
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660)
})

export const assigneeError = (value: TaskAssignee, required: boolean) => {
    if (value.mode === 'directory') return required && !value.person ? 'مسئول را انتخاب کنید.' : undefined
    const { name, phone, nationalCode } = value.contact
    if (!name.trim() || name.trim().length > 160) return 'نام و نام خانوادگی مسئول را وارد کنید.'
    if (!/^\+?[0-9]{7,15}$/.test(normalizeDigits(phone).replace(/[\s()-]/g, ''))) return 'شماره تماس مسئول را وارد کنید.'
    if (!/^[0-9]{10}$/.test(normalizeDigits(nationalCode).trim())) return 'کد ملی مسئول باید ۱۰ رقم باشد.'
}

export const assigneePayload = (value: TaskAssignee | undefined | null) => ({
    assignedToID: value?.mode === 'directory' ? value.person?.id ?? null : null,
    manualAssignee: value?.mode === 'manual' ? value.contact : null,
})

export const taskHasAssignee = (task: { assignedToID?: number | null; isManuallyAssigned?: boolean }) =>
    Boolean(task.assignedToID || task.isManuallyAssigned)
