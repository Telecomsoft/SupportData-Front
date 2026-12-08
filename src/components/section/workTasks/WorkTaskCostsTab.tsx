import { Alert, Box, Chip, TextField, Typography } from '@mui/material'
import { useState, type FormEvent } from 'react'
import { dateFn } from '@utility/dateConverter'
import { persianToLatinNumber } from '@utility/persianToLatinNumber'
import { WorkTaskField, WorkTaskSaveActions, WorkTaskSection, useSaveWorkTaskSection, workTaskGrid, type SectionProps } from './WorkTaskSection'

const contractor = {
    numberOfVisits: 'تعداد دفعات مراجعه', costTicket: 'هزینه بلیت', costTransportation: 'هزینه ایاب و ذهاب',
    costStay: 'هزینه اقامت', costOther: 'سایر هزینه های پیمانکار', contractorOtherPenalty: 'سایر جرائم پیمانکار',
}
const customer = {
    customerInspectionCost: 'هزینه کارشناسی', customerTransportationCost: 'هزینه ایاب و ذهاب',
    customerPartCost: 'هزینه قطعه', customerOtherCost: 'سایر هزینه ها', receivedAmount: 'مبلغ دریافت شده از مشتری',
}

type CostKey = keyof typeof contractor | keyof typeof customer
type Costs = Partial<Record<CostKey, number>> & {
    id: number; updatedAt?: string; delayDays?: number; invoiceNo?: string; isPaid: boolean
    paidAmount?: number; paymentRef?: string; paidAt?: string
}
type Props = SectionProps & { task: Costs }

const rial = (value?: number) => `${(value ?? 0).toLocaleString('fa-IR')} ریال`
const panel = { p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }

const CostGroup = ({ title, fields, children, field }: {
    title: string; fields: Partial<Record<CostKey, string>>; children?: React.ReactNode
    field: (name: CostKey, label: string) => React.ReactNode
}) => (
    <Box sx={panel}>
        <Typography variant="subtitle2" fontWeight={700} mb={1.25}>{title}</Typography>
        <Box sx={workTaskGrid}>
            {Object.entries(fields).map(([name, label]) => field(name as CostKey, label))}
            {children}
        </Box>
    </Box>
)

const CostsEditor = ({ task, close, ...section }: Props & { close: () => void }) => {
    const [values, setValues] = useState(() => Object.fromEntries(
        Object.keys({ ...contractor, ...customer }).map(key => [key, String(task[key as CostKey] ?? 0)]),
    ))
    const [updatedAt] = useState(task.updatedAt)
    const [invoiceNo, setInvoiceNo] = useState(task.invoiceNo ?? '')
    const { save, busy, error } = useSaveWorkTaskSection('UpdateWorkTaskCosts', section, close)
    const normalized = Object.entries(values).map(([key, value]) => [key, Number(persianToLatinNumber(value))] as const)
    const invalid = normalized.some(([key, value]) => !Number.isSafeInteger(value) || value < 0 || (key === 'numberOfVisits' && value > 2147483647))

    const onSubmit = (event: FormEvent) => {
        event.preventDefault()
        if (!busy && !invalid) void save({ id: task.id, updatedAt, invoiceNo, ...Object.fromEntries(normalized) })
    }

    const field = (name: CostKey, label: string) => (
        <TextField key={name} size="small" fullWidth disabled={busy} label={label} value={values[name]}
            onChange={(event) => {
                const value = event.target.value
                if (/^[0-9۰-۹]*$/.test(value)) setValues(prev => ({ ...prev, [name]: value }))
            }} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
    )

    return (
        <Box component="form" onSubmit={onSubmit}>
            <Box sx={{ display: 'grid', gap: 1.5 }}>
                <CostGroup title="پیمانکار" fields={contractor} field={field}>
                    <WorkTaskField label="تاخیر روزانه">{(task.delayDays ?? 0).toLocaleString('fa-IR')}</WorkTaskField>
                    <TextField size="small" disabled={busy} label="شماره فاکتور" value={invoiceNo}
                        onChange={(e) => setInvoiceNo(e.target.value)} />
                </CostGroup>
                <CostGroup title="مشتری" fields={customer} field={field} />
                {(error || invalid) && <Alert severity="error">{error || 'مبلغ یا تعداد مراجعه خارج از محدوده است.'}</Alert>}
            </Box>
            <WorkTaskSaveActions close={close} busy={busy} disabled={invalid} />
        </Box>
    )
}

const WorkTaskCostsTab = ({ task, ...section }: Props) => {
    const field = (name: CostKey, label: string) => (
        <WorkTaskField key={name} label={label}>
            {name === 'numberOfVisits' ? (task[name] ?? 0).toLocaleString('fa-IR') : rial(task[name])}
        </WorkTaskField>
    )
    return (
        <WorkTaskSection title="هزینه ها و پرداخت" edit={section.canEdit ? (close) => <CostsEditor {...section} task={task} close={close} /> : undefined}>
            <Box sx={{ display: 'grid', gap: 1.5 }}>
                <CostGroup title="پیمانکار" fields={contractor} field={field}>
                    <WorkTaskField label="تاخیر روزانه">{(task.delayDays ?? 0).toLocaleString('fa-IR')}</WorkTaskField>
                    <WorkTaskField label="شماره فاکتور">{task.invoiceNo && <bdi>{task.invoiceNo}</bdi>}</WorkTaskField>
                </CostGroup>
                <CostGroup title="مشتری" fields={customer} field={field} />
                <Box sx={workTaskGrid}>
                    <WorkTaskField label="وضعیت پرداخت"><Chip size="small" color={task.isPaid ? 'success' : 'default'} label={task.isPaid ? 'پرداخت شده' : 'پرداخت نشده'} /></WorkTaskField>
                    {task.isPaid && (
                        <>
                            <WorkTaskField label="مبلغ پرداخت شده">{rial(task.paidAmount)}</WorkTaskField>
                            <WorkTaskField label="مرجع پرداخت">{task.paymentRef}</WorkTaskField>
                            <WorkTaskField label="تاریخ پرداخت">{task.paidAt && dateFn(task.paidAt)}</WorkTaskField>
                        </>
                    )}
                </Box>
            </Box>
        </WorkTaskSection>
    )
}

export default WorkTaskCostsTab
