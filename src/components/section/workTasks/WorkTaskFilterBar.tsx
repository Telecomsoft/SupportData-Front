import { useState } from 'react'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import SimpleInfoDialog from '@components/general/SimpleInfoDialog'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import CheckboxComponent from '@components/general/hookFromInputs/CheckboxComp'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import SectionTitle from '@components/general/hookFromInputs/SectionTitle'
import { useDevice } from '@hooks/useDevice'
import TuneRounded from '@mui/icons-material/TuneRounded'
import ScheduleRounded from '@mui/icons-material/ScheduleRounded'
import JalaliFilterDate from '@components/general/JalaliFilterDate'
import { TASK_STATES, TASK_TYPES } from '@src/data/type/lookups'
import { dateFn } from '@utility/dateConverter'
import WorkTaskQuickFilters, { matchesQuick, QUICKS } from './WorkTaskQuickFilters'


type Opt = { id: number; name: string }

export type WorkTaskFilterState = {
    states: Opt[]
    types: Opt[]
    customer: Opt | null
    city: Opt | null
    assignedTo: Opt | null
    kioskSerial: string
    branchCode: string
    branchName: string
    from: string | null          // "YYYY-MM-DDT00:00:00"
    to: string | null            // "YYYY-MM-DDT23:59:59"
    overdueOnly: boolean
}

export const EMPTY_WORKTASK_FILTER: WorkTaskFilterState = {
    states: [], types: [], customer: null, city: null, assignedTo: null, kioskSerial: '', branchCode: '', branchName: '', from: null, to: null, overdueOnly: false,
}

type Props = {
    countFilter: Record<string, unknown>
    value: WorkTaskFilterState
    onChange: (next: WorkTaskFilterState) => void
    customers: Opt[]
    cities: Opt[]
    technicians: Opt[]
    isCustomer: boolean          // a customer user has no customer / technician filter
}

const fields = {
    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
    gap: 1.5, '& > *': { minWidth: 0 },
}

const WorkTaskFilterBar = ({ value, onChange, customers, cities, technicians, isCustomer, countFilter }: Props) => {
    const { isMobile } = useDevice()
    const primary = isMobile ? 'confirmMobile' : 'main'
    const secondary = isMobile ? 'cancelMobile' : 'cancel'
    const [open, setOpen] = useState(false)
    const [draft, setDraft] = useState(value)
    const edit = () => { setDraft(value); setOpen(true) }
    const change = (patch: Partial<WorkTaskFilterState>) => setDraft(prev => ({ ...prev, ...patch }))
    const invalid = !!(draft.from && draft.to && draft.from > draft.to)
    const apply = () => {
        if (invalid) return
        onChange({ ...draft, kioskSerial: draft.kioskSerial.trim(), branchName: draft.branchName.trim(), branchCode: draft.branchCode.trim() })
        setOpen(false)
    }

    // The highlighted shortcut already explains its status/type selections.
    const preset = QUICKS.some(q => matchesQuick(value, q))
    const tags: { label: string; clear: Partial<WorkTaskFilterState> }[] = []
    const tag = (label: string, text: string | undefined, clear: Partial<WorkTaskFilterState>) => {
        if (text) tags.push({ label: label + ' · ' + text, clear })
    }
    if (!preset) {
        tag('وضعیت', value.states.map(s => s.name).join('، '), { states: [] })
        tag('نوع', value.types.map(t => t.name).join('، '), { types: [] })
    }
    if (!isCustomer) {
        tag('مشتری', value.customer?.name, { customer: null })
        tag('مسئول', value.assignedTo?.name, { assignedTo: null })
    }
    tag('شهر', value.city?.name, { city: null })
    tag('سریال', value.kioskSerial, { kioskSerial: '' })
    tag('کد شعبه', value.branchCode, { branchCode: '' })
    tag('شعبه', value.branchName, { branchName: '' })
    if (value.from) tag('از', dateFn(value.from, false), { from: null })
    if (value.to) tag('تا', dateFn(value.to, false), { to: null })

    const combo = (label: string, key: 'city' | 'customer' | 'assignedTo', options: Opt[]) => (
        <AutoCompleteComp label={label} options={options} selectedValue={draft[key]}
            onSelectionChange={selected => change({ [key]: selected })} noOptionsText="موردی پیدا نشد" />
    )
    const multi = (label: string, key: 'states' | 'types', options: Opt[]) => (
        <AutoCompleteComp multiple label={label} options={options} selectedValue={draft[key]}
            onSelectionChange={selected => change({ [key]: selected })} noOptionsText="موردی پیدا نشد" />
    )
    const text = (label: string, key: 'kioskSerial' | 'branchCode' | 'branchName') => (
        <TextFieldComp label={label} textFieldProps={{ size: 'small', value: draft[key] }} onChange={e => change({ [key]: e.target.value })} />
    )
    const heading = (label: string) => <Box sx={{ mb: 1 }}><SectionTitle item={{ label }} /></Box>

    return (
        <Box sx={{ minWidth: 0, containerType: 'inline-size' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, '@container (max-width: 930px)': { flexDirection: 'column', alignItems: 'stretch', gap: 0.5 } }}>
                <WorkTaskQuickFilters value={value} countFilter={countFilter} onChange={onChange} />
                <Stack direction="row" gap={1} alignItems="center" sx={{ py: 0.5, flexShrink: 0 }}>
                    <Button variant={value.overdueOnly ? primary : secondary} aria-pressed={value.overdueOnly} startIcon={<ScheduleRounded />}
                        onClick={() => onChange({ ...value, overdueOnly: !value.overdueOnly })}
                        sx={{ whiteSpace: 'nowrap' }}>
                        فقط دیرکردها
                    </Button>
                    <Button variant={primary} startIcon={<TuneRounded />} onClick={edit} aria-haspopup="dialog"
                        sx={{ gap: 0.5, whiteSpace: 'nowrap' }}>
                        فیلترها{tags.length > 0 && <strong> ({tags.length.toLocaleString('fa-IR')})</strong>}
                    </Button>
                </Stack>
            </Box>
            {tags.length > 0 && (
                <Stack direction="row" flexWrap="wrap" alignItems="center" gap={0.75} sx={{ borderTop: 1, borderColor: 'divider', pt: 1, pb: 0.5, mt: 0.5 }}>
                    {tags.map(t => <Chip key={t.label} size="small" label={t.label} title={t.label} onClick={edit}
                        onDelete={() => onChange({ ...value, ...t.clear })} sx={{ maxWidth: '100%', borderRadius: 1.5 }} />)}
                    <Button variant={secondary} onClick={() => onChange({ ...EMPTY_WORKTASK_FILTER, ...(preset && { states: value.states, types: value.types }), overdueOnly: value.overdueOnly })}>حذف فیلترهای اضافی</Button>
                </Stack>
            )}
            <SimpleInfoDialog open={open} onClose={() => setOpen(false)} title="فیلتر فعالیت‌ها" dialogWidth={560}
                customContent={<Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                        {heading('مشخصات فعالیت')}
                        <CheckboxComponent item={{ title: 'فقط دیرکردها' }} checked={draft.overdueOnly}
                            onCheckedChange={overdueOnly => change({ overdueOnly })} />
                    </Stack>
                    <Box sx={fields}>
                        {multi('وضعیت', 'states', TASK_STATES)}
                        {multi('نوع فعالیت', 'types', TASK_TYPES)}
                        {!isCustomer && combo('مشتری', 'customer', customers)}
                        {!isCustomer && combo('ارجاع‌شده به', 'assignedTo', technicians)}
                    </Box>
                    <Box sx={{ my: 2.5 }}>
                        {heading('کیوسک و شعبه')}
                        <Box sx={fields}>
                            {text('سریال کیوسک', 'kioskSerial')}
                            {combo('شهر', 'city', cities)}
                            {text('کد شعبه', 'branchCode')}
                            {text('نام شعبه', 'branchName')}
                        </Box>
                    </Box>
                    {heading('تاریخ گزارش')}
                    <Box sx={{ ...fields, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                        <JalaliFilterDate fullWidth label="از تاریخ" value={draft.from} onChange={from => change({ from })} />
                        <JalaliFilterDate fullWidth label="تا تاریخ" value={draft.to} onChange={to => change({ to })} endOfDay />
                    </Box>
                    {invalid && <Typography role="alert" variant="caption" color="error">تاریخ پایان باید برابر یا بعد از تاریخ شروع باشد.</Typography>}
                </Box>}
                actions={<Stack gap={1} direction="row" flexWrap="wrap" justifyContent="flex-end">
                    <Button variant={secondary} onClick={() => setDraft({ ...EMPTY_WORKTASK_FILTER })}>پاک کردن همه</Button>
                    <Button variant={secondary} onClick={() => setOpen(false)}>انصراف</Button>
                    <Button variant={primary} disabled={invalid} onClick={apply}>اعمال فیلترها</Button>
                </Stack>}
            />
        </Box>
    )
}

export default WorkTaskFilterBar
