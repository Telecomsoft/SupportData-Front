import { DialogArrayType } from '@type/dialogArrayType'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import SectionTitle from '@components/general/hookFromInputs/SectionTitle'
import JalaliDatePicker from '@components/JalaliDatePicker'
import CustomerErrorField from '@components/section/workTasks/CustomerErrorField'
import KioskSearchField from '@components/section/workTasks/KioskSearchField'
import { REQUIRED_VALIDATOR } from '@src/data/validators/validators'
import WorkTaskAssigneeField from '@components/section/workTasks/WorkTaskAssigneePicker'
import { TASK_STATE } from '@src/data/type/lookups'

type Opts = { isMobile: boolean; isCustomer?: boolean; canAssign?: boolean }

/**
 * Registering a task (POST api/WorkTask/AddWorkTask). Only what the person reporting knows: the rest
 * (diagnosis, costs...) is filled in later, on the task's own page, with the edit form and the details form.
 */
export const buildWorkTaskCreateForm = ({ isMobile, isCustomer, canAssign }: Opts): DialogArrayType[] => {
    const half = isMobile ? 12 : 5.9

    return [
        // the form value `kiosk` is the chosen kiosk object; the page sends its id (see the add dialog's apiValueGetter)
        { label: 'کیوسک (سریال، کد/نام شعبه، شهر، مشتری ...)', value: 'kiosk', kind: 'custom', size: 12, component: KioskSearchField, helperText: 'برای خرابی و بازدید الزامی است' },
        { label: 'نوع دستورکار', value: 'workTaskType', kind: 'combo', type: 'choice', size: half, component: AutoCompleteComp, validators: { ...REQUIRED_VALIDATOR } },
        ...(isCustomer ? [] : [
            { label: 'وضعیت', value: 'state', kind: 'combo', type: 'choice', emptyValue: TASK_STATE.NEW, size: half, component: AutoCompleteComp } as DialogArrayType,
            { label: 'مشکل گزارش شده از فهرست خطاها', value: 'errorIDs', autocompleteType: 'multiple', type: 'multiple', kind: 'combo', size: 12, component: CustomerErrorField } as DialogArrayType,
            { label: 'مشتری (فقط وقتی کیوسک ندارد)', value: 'customerID', kind: 'combo', type: 'choice', size: half, component: AutoCompleteComp } as DialogArrayType,
            { label: 'زمان گزارش', value: 'reportedAt', type: 'date', kind: 'textField', size: half, component: JalaliDatePicker, defaultToNow: true, includeTime: true } as DialogArrayType,
        ]),
        { label: 'شرح گزارش', value: 'reportedIssue', kind: 'textField', multiline: true, maxRows: 4, size: 12, component: TextFieldComp, validators: isCustomer ? REQUIRED_VALIDATOR : undefined },
        ...(canAssign && !isCustomer
            ? [{ value: 'assignment', kind: 'custom', size: 12, component: WorkTaskAssigneeField,
                helperText: 'خالی = تکنسین پیش‌فرض کیوسک', assignmentRequired: false } as DialogArrayType]
            : []),
        { label: 'توضیحات', value: 'description', kind: 'textField', multiline: true, maxRows: 2, size: 12, component: TextFieldComp },
    ]
}

/** POST api/WorkTask/AssignWorkTask */
export const buildAssignForm = (): DialogArrayType[] => [
    { value: 'assignment', kind: 'custom', size: 12, component: WorkTaskAssigneeField, assignmentRequired: true },
    { label: 'پیمانکار (خالی = شرکت پیمانکاری خود تکنسین)', value: 'contractorID', kind: 'combo', type: 'choice', size: 12, component: AutoCompleteComp },
    { label: 'توضیح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp },
]

/** POST api/WorkTask/ChangeWorkTaskState */
export const buildChangeStateForm = (
    message: string, reason: 'delay' | 'cancel' | 'optional' = 'optional',
): DialogArrayType[] => {
    const heading: DialogArrayType = { label: message, value: '_msg', kind: 'custom', noValue: true, component: SectionTitle }
    const note: DialogArrayType = { label: 'توضیح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp }
    if (reason === 'cancel') return [heading, { ...note, label: 'علت لغو', validators: REQUIRED_VALIDATOR }]
    return [
        heading,
        { label: 'زمان واقعی انجام', value: 'effectiveAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker, defaultToNow: true, includeTime: true },
        reason === 'delay' ? { ...note, label: 'علت تاخیر', value: 'delayReason', validators: REQUIRED_VALIDATOR } : note,
    ]
}

/** POST api/WorkTask/CorrectWorkTaskDates */
export const buildCorrectDatesForm = (hasFinished: boolean): DialogArrayType[] => [
    { label: 'مهلت و روز تاخیر دوباره محاسبه می‌شوند و این تغییر در تاریخچه ثبت می‌ماند.', value: '_msg', kind: 'custom', noValue: true, component: SectionTitle },
    { label: 'زمان گزارش', value: 'reportedAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker, includeTime: true },
    ...(hasFinished ? [{ label: 'زمان اتمام', value: 'finishedAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker, includeTime: true } as DialogArrayType] : []),
    { label: 'دلیل اصلاح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp, validators: { ...REQUIRED_VALIDATOR } },
]

/** PUT api/WorkTask/RecordWorkTaskPayment */
export const buildPaymentForm = (): DialogArrayType[] => [
    { label: 'مبلغ پرداخت‌شده (ریال)', value: 'paidAmount', type: 'natural', kind: 'textField', size: 12, component: TextFieldComp, validators: { ...REQUIRED_VALIDATOR, validate: (v: unknown) => Number(v) > 0 || 'مبلغ باید بیشتر از صفر باشد' } },
    { label: 'شماره پیگیری / مرجع پرداخت', value: 'paymentRef', kind: 'textField', size: 12, component: TextFieldComp, ltr: true },
    { label: 'زمان پرداخت', value: 'paidAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker, defaultToNow: true, includeTime: true },
]
