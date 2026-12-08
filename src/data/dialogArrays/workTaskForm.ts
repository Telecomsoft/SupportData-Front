import { DialogArrayType } from '@type/dialogArrayType'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import SectionTitle from '@components/general/hookFromInputs/SectionTitle'
import JalaliDatePicker from '@components/JalaliDatePicker'
import KioskSearchField from '@components/section/workTasks/KioskSearchField'
import { REQUIRED_VALIDATOR } from '@src/data/validators/validators'
import WorkTaskAssigneeField from '@components/section/workTasks/WorkTaskAssigneePicker'
import { TASK_STATE } from '@src/data/type/lookups'

type Opts = { isMobile: boolean; isCustomer?: boolean; canAssign?: boolean; isBankRequest?: boolean }

/**
 * Registering a task (POST api/WorkTask/AddWorkTask). Only what the person reporting knows: the rest
 * (diagnosis, costs...) is filled in later, on the task's own page, with the edit form and the details form.
 */
export const buildWorkTaskCreateForm = ({ isMobile, isCustomer, canAssign, isBankRequest }: Opts): DialogArrayType[] => {
    const half = isMobile ? 12 : 5.9

    return [
        // the form value `kiosk` is the chosen kiosk object; the page sends its id (see the add dialog's apiValueGetter)
        { label: 'کیوسک (سریال، کد/نام شعبه، شهر، مشتری ...)', value: 'kiosk', kind: 'custom', size: 12, component: KioskSearchField, helperText: 'برای خرابی و بازدید الزامی است' },
        { label: 'نوع دستورکار', value: 'workTaskType', kind: 'combo', type: 'choice', size: half, component: AutoCompleteComp, validators: { ...REQUIRED_VALIDATOR } },
        ...(isCustomer ? [] : [
            ...(!isBankRequest ? [{ label: 'وضعیت', value: 'state', kind: 'combo', type: 'choice', emptyValue: TASK_STATE.NEW, size: half, component: AutoCompleteComp } as DialogArrayType] : []),
            { label: 'مشکل گزارش شده از فهرست خطاها', value: 'errorIDs', autocompleteType: 'multiple', type: 'multiple', kind: 'combo', size: 12, component: AutoCompleteComp } as DialogArrayType,
            { label: 'مشتری (فقط وقتی کیوسک ندارد)', value: 'customerID', kind: 'combo', type: 'choice', size: half, component: AutoCompleteComp } as DialogArrayType,
            { label: 'زمان گزارش (خالی = همین حالا)', value: 'reportedAt', type: 'date', kind: 'textField', size: half, component: JalaliDatePicker } as DialogArrayType,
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
export const buildChangeStateForm = (message: string, requiresReason = false): DialogArrayType[] => [
    { label: message, value: '_msg', kind: 'custom', noValue: true, component: SectionTitle },
    { label: 'زمان واقعی انجام (خالی = همین حالا)', value: 'effectiveAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker },
    requiresReason
        ? { label: 'علت تاخیر', value: 'delayReason', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp, validators: REQUIRED_VALIDATOR }
        : { label: 'توضیح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp },
]

/** POST api/WorkTask/CorrectWorkTaskDates */
export const buildCorrectDatesForm = (hasFinished: boolean): DialogArrayType[] => [
    { label: 'مهلت و روز تاخیر دوباره محاسبه می‌شوند و این تغییر در تاریخچه ثبت می‌ماند.', value: '_msg', kind: 'custom', noValue: true, component: SectionTitle },
    { label: 'زمان گزارش', value: 'reportedAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker },
    ...(hasFinished ? [{ label: 'زمان اتمام', value: 'finishedAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker } as DialogArrayType] : []),
    { label: 'دلیل اصلاح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp, validators: { ...REQUIRED_VALIDATOR } },
]

/** PUT api/WorkTask/RecordWorkTaskPayment */
export const buildPaymentForm = (): DialogArrayType[] => [
    { label: 'مبلغ پرداخت‌شده (ریال)', value: 'paidAmount', type: 'natural', kind: 'textField', size: 12, component: TextFieldComp, validators: { ...REQUIRED_VALIDATOR, validate: (v: unknown) => Number(v) > 0 || 'مبلغ باید بیشتر از صفر باشد' } },
    { label: 'شماره پیگیری / مرجع پرداخت', value: 'paymentRef', kind: 'textField', size: 12, component: TextFieldComp, ltr: true },
    { label: 'تاریخ پرداخت (خالی = امروز)', value: 'paidAt', type: 'date', kind: 'textField', size: 12, component: JalaliDatePicker },
]

/** POST api/WorkTask/ReplaceKioskPart: the faulty part comes out of the kiosk, a part from the technician's stock goes in. */
export const buildReplacePartForm = (): DialogArrayType[] => [
    { label: 'قطعه‌ی خارج‌شونده (خراب)', value: 'removeKioskPartID', kind: 'combo', type: 'choice', size: 12, component: AutoCompleteComp },
    { label: 'قطعه‌ی نصب‌شونده (از موجودی تکنسین)', value: 'fitDeviceModelID', kind: 'combo', type: 'choice', size: 12, component: AutoCompleteComp },
    { label: 'سریال قطعه‌ی نصب‌شونده', value: 'fitSerial', kind: 'textField', size: 12, component: TextFieldComp, ltr: true, helperText: 'فقط برای قطعاتی که سریال دارند' },
    { label: 'توضیح', value: 'note', kind: 'textField', multiline: true, maxRows: 3, size: 12, component: TextFieldComp },
]
