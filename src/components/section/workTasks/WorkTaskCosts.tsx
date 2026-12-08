import { useState } from 'react'
import { Alert, Box, Chip, Stack, Typography } from '@mui/material'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import { dateFn } from '@utility/dateConverter'
import { persianToLatinNumber } from '@utility/persianToLatinNumber'
import { WorkTaskField, workTaskGrid } from './WorkTaskSection'

const contractor = {
    numberOfVisits: 'تعداد دفعات مراجعه', costTicket: 'هزینه بلیت', costTransportation: 'هزینه ایاب و ذهاب',
    costStay: 'هزینه اقامت', costOther: 'سایر هزینه‌های پیمانکار', contractorOtherPenalty: 'سایر جرائم پیمانکار',
}
const customer = {
    customerInspectionCost: 'هزینه کارشناسی', customerTransportationCost: 'هزینه ایاب و ذهاب',
    customerPartCost: 'هزینه قطعه', customerOtherCost: 'سایر هزینه‌ها', receivedAmount: 'مبلغ دریافت‌شده از مشتری',
}

type CostKey = keyof typeof contractor | keyof typeof customer
export type WorkTaskCostData = Partial<Record<CostKey, number>> & {
    delayDays?: number; invoiceNo?: string; isPaid: boolean
    paidAmount?: number; paymentRef?: string; paidAt?: string
}
type CostValues = Record<CostKey, number> & { invoiceNo: string }
export type WorkTaskCostUpdate = { invalid: true; values?: never } | { invalid: false; values: CostValues }

const costKeys = Object.keys({ ...contractor, ...customer }) as CostKey[]
export const workTaskCostsChanged = (current: WorkTaskCostData, baseline: WorkTaskCostData) =>
    (current.invoiceNo ?? '') !== (baseline.invoiceNo ?? '')
    || costKeys.some(key => (current[key] ?? 0) !== (baseline[key] ?? 0))

const rial = (value?: number) => `${(value ?? 0).toLocaleString('fa-IR')} ریال`
const panel = { p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }

const CostGroup = ({ title, fields, children, field }: {
    title: string; fields: Partial<Record<CostKey, string>>; children?: React.ReactNode
    field: (name: CostKey, label: string) => React.ReactNode
}) => (
    <Box sx={panel}>
        <Typography component="h4" variant="subtitle2" fontWeight={700} mb={1.25}>{title}</Typography>
        <Box sx={workTaskGrid}>
            {Object.entries(fields).map(([name, label]) => field(name as CostKey, label))}
            {children}
        </Box>
    </Box>
)

const CostSection = ({ children }: { children: React.ReactNode }) => (
    <Stack component="section" gap={1.5} sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={700}>هزینه‌ها و پرداخت</Typography>
        {children}
    </Stack>
)

const PaymentInfo = ({ task }: { task: WorkTaskCostData }) => (
    <Box sx={workTaskGrid}>
        <WorkTaskField label="وضعیت پرداخت">
            <Chip size="small" color={task.isPaid ? 'success' : 'default'} label={task.isPaid ? 'پرداخت شده' : 'پرداخت نشده'} />
        </WorkTaskField>
        {task.isPaid && (
            <>
                <WorkTaskField label="مبلغ پرداخت‌شده">{rial(task.paidAmount)}</WorkTaskField>
                <WorkTaskField label="مرجع پرداخت">{task.paymentRef}</WorkTaskField>
                <WorkTaskField label="تاریخ پرداخت">{task.paidAt && dateFn(task.paidAt)}</WorkTaskField>
            </>
        )}
    </Box>
)

export const WorkTaskCostsEditor = ({ task, busy, invalid, onChange }: {
    task: WorkTaskCostData; busy: boolean; invalid: boolean; onChange: (update: WorkTaskCostUpdate | null) => void
}) => {
    const [initial] = useState(() => ({
        amounts: Object.fromEntries(costKeys.map(key => [key, String(task[key] ?? 0)])) as Record<CostKey, string>,
        invoiceNo: task.invoiceNo ?? '',
    }))
    const [draft, setDraft] = useState(initial)

    const updateDraft = (next: typeof draft) => {
        setDraft(next)
        const amounts = Object.fromEntries(costKeys.map(key => [key, Number(persianToLatinNumber(next.amounts[key]))])) as Record<CostKey, number>
        if (next.invoiceNo.trim() === initial.invoiceNo.trim() && costKeys.every(key => amounts[key] === Number(initial.amounts[key]))) {
            onChange(null)
            return
        }
        const invalidAmounts = Object.values(amounts).some(value => !Number.isSafeInteger(value) || value < 0)
            || amounts.numberOfVisits > 2147483647
        onChange(invalidAmounts ? { invalid: true } : { invalid: false, values: { ...amounts, invoiceNo: next.invoiceNo } })
    }

    const field = (name: CostKey, label: string) => (
        <TextFieldComp key={name} disabled={busy} label={label}
            textFieldProps={{ size: 'small', value: draft.amounts[name], inputProps: { inputMode: 'numeric' } }}
            onChange={(event) => {
                const value = event.target.value
                if (/^[0-9۰-۹]*$/.test(value)) updateDraft({ ...draft, amounts: { ...draft.amounts, [name]: value } })
            }} />
    )

    return (
        <CostSection>
            <CostGroup title="پیمانکار" fields={contractor} field={field}>
                <WorkTaskField label="تأخیر روزانه">{(task.delayDays ?? 0).toLocaleString('fa-IR')}</WorkTaskField>
                <TextFieldComp disabled={busy} label="شماره فاکتور" textFieldProps={{ size: 'small', value: draft.invoiceNo }}
                    onChange={event => updateDraft({ ...draft, invoiceNo: event.target.value })} />
            </CostGroup>
            <CostGroup title="مشتری" fields={customer} field={field} />
            <PaymentInfo task={task} />
            {invalid && <Alert severity="error">مبلغ یا تعداد مراجعه خارج از محدوده است.</Alert>}
        </CostSection>
    )
}

export const WorkTaskCosts = ({ task }: { task: WorkTaskCostData }) => {
    const field = (name: CostKey, label: string) => (
        <WorkTaskField key={name} label={label}>
            {name === 'numberOfVisits' ? (task[name] ?? 0).toLocaleString('fa-IR') : rial(task[name])}
        </WorkTaskField>
    )

    return (
        <CostSection>
            <CostGroup title="پیمانکار" fields={contractor} field={field}>
                <WorkTaskField label="تأخیر روزانه">{(task.delayDays ?? 0).toLocaleString('fa-IR')}</WorkTaskField>
                <WorkTaskField label="شماره فاکتور">{task.invoiceNo && <bdi>{task.invoiceNo}</bdi>}</WorkTaskField>
            </CostGroup>
            <CostGroup title="مشتری" fields={customer} field={field} />
            <PaymentInfo task={task} />
        </CostSection>
    )
}
