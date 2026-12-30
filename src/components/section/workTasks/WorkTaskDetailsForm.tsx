import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import type { snackbarOpenType } from '@type/snackbarOpen'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import Grid from '@mui/material/Grid2'
import { useForm, useWatch } from 'react-hook-form'
import type { ManualAssignee } from '@src/data/type/workTaskAssignment'
import { appliesToCustomer } from './CustomerErrorField'
import KioskSearchField, { type KioskSearchItem } from './KioskSearchField'
import { WorkTaskField, WorkTaskSection, useSaveWorkTaskSection, workTaskGrid } from './WorkTaskSection'
import { WorkTaskCosts, WorkTaskCostsEditor, workTaskCostsChanged, type WorkTaskCostData, type WorkTaskCostUpdate } from './WorkTaskCosts'
import { useGetData } from '@hooks/useGetData'
import { nameOf, TASK_STATE, TASK_TYPES, WORK_MODES, type Option } from '@src/data/type/lookups'

import ReportedErrors, { ReportedErrorPicker, type CatalogError } from './ReportedErrors'

type CatalogPart = { id: number; code?: string; name?: string; isActive: boolean; isSerialTracked: boolean }

type Task = WorkTaskCostData & {
    id: number; customerID?: number | null; updatedAt?: string; kioskID?: number; kioskSerial?: string; workTaskType: number; state: number;
    kioskProvinceID?: number; isGeneratedVisit?: boolean; manualAssignee?: ManualAssignee
    assignedToID?: number; contractorID?: number; workMode?: number
    errorIDs?: number[]; errors?: CatalogError[]; replacedDeviceModelIDs?: number[]
    reportedIssue?: string; diagnosisNote?: string; workDoneNote?: string; delayReason?: string; description?: string
}
type FormData = {
    kiosk: KioskSearchItem | null; workTaskType: number; workMode: number | null
    errorIDs: number[]; replacedDeviceModelIDs: number[]
    reportedIssue: string; diagnosisNote: string; workDoneNote: string; delayReason: string; description: string
}
type Props = {
    canEdit: boolean; onSaved: () => Promise<Task | undefined>; snackbarOpen: snackbarOpenType
    task: Task; isCustomer: boolean; canChangeKiosk: boolean; kioskRestriction?: string
}

const detailFieldSize = { xs: 12, sm: 6 }

const chosenOption = (options: Option[], id?: number | null, label?: string) =>
    id == null ? null : options.find(option => option.id === id) ?? { id, name: label || `#${id}` }

export const useWorkTaskCatalog = (enabled: boolean) => useGetData<{ errors: CatalogError[]; parts: CatalogPart[] }>(
    'api/WorkTask/FormCatalog', 'worktask-form-catalog', { enabled },
)

const formValues = (task: Task): Omit<FormData, 'kiosk'> => ({
    workTaskType: task.workTaskType, workMode: task.workMode ?? null, errorIDs: task.errorIDs ?? [],
    replacedDeviceModelIDs: task.replacedDeviceModelIDs ?? [], reportedIssue: task.reportedIssue ?? '',
    diagnosisNote: task.diagnosisNote ?? '', workDoneNote: task.workDoneNote ?? '',
    delayReason: task.delayReason ?? '', description: task.description ?? '',
})

const formKiosk = (task: Task): KioskSearchItem | null =>
    task.kioskID ? { id: task.kioskID, customerID: task.customerID, serial: task.kioskSerial ?? '', provinceID: task.kioskProvinceID } : null

const formChanged = (values: ReturnType<typeof formValues>, defaults: ReturnType<typeof formValues>) =>
    (Object.keys(values) as (keyof typeof values)[]).some(key => {
        if (key === 'errorIDs' || key === 'replacedDeviceModelIDs') {
            const ids = new Set(values[key])
            const originalIds = new Set(defaults[key])
            return ids.size !== originalIds.size || [...ids].some(id => !originalIds.has(id))
        }
        // The API trims these two notes before persisting them.
        if (key === 'workDoneNote' || key === 'delayReason') return values[key].trim() !== defaults[key].trim()
        return values[key] !== defaults[key]
    })

const DetailsEditor = ({ task, canChangeKiosk, kioskRestriction, errors, onSaved, snackbarOpen, catalogUnavailable }:
    Props & { errors: CatalogError[]; catalogUnavailable: boolean }) => {
    const [baseline, setBaseline] = useState(task)
    const [costBaseline, setCostBaseline] = useState(task)
    const [costRevision, setCostRevision] = useState(0)
    const [kioskOpen, setKioskOpen] = useState(false)
    const [received, setReceived] = useState<{ previous: Task; saved: Task }>()
    const freshTask = received?.previous === task ? received.saved : task
    const observedDetails = useRef(task)
    const observedCosts = useRef(task)
    const saving = useRef(false)
    const [costUpdate, setCostUpdate] = useState<WorkTaskCostUpdate | null>(null)
    const [values, setValues] = useState(() => formValues(task))
    const [savingSection, setSavingSection] = useState<'details' | 'costs'>()
    const busy = savingSection !== undefined
    const { control, getValues, reset } = useForm<Pick<FormData, 'kiosk'>>({
        defaultValues: { kiosk: formKiosk(task) },
    })
    const kiosk = useWatch({ control, name: 'kiosk' })
    const detailsSave = useSaveWorkTaskSection<Task>('UpdateWorkTaskDetails', snackbarOpen)
    const costsSave = useSaveWorkTaskSection<Task>('UpdateWorkTaskCosts', snackbarOpen)

    const selectedErrors = values.errorIDs.map(id => errors.find(error => error.id === id) ?? { id, code: id })
    const defaults = useMemo(() => formValues(baseline), [baseline])
    const kioskChanged = (kiosk?.id ?? null) !== (baseline.kioskID ?? null)
    const customerID = kioskChanged ? kiosk?.customerID : baseline.customerID
    const eligibleErrors = errors.filter(error => appliesToCustomer(error, customerID) ||
        (!kioskChanged && defaults.errorIDs.includes(error.id)))
    const incompatible = values.errorIDs.some(id => errors.some(error => error.id === id && !eligibleErrors.includes(error)))
    const dirty = kioskChanged || formChanged(values, defaults)
    const needsKiosk = baseline.state !== TASK_STATE.DRAFT && [1002, 1003].includes(values.workTaskType)
    const invalidKiosk = needsKiosk && !kiosk && (kioskChanged || values.workTaskType !== baseline.workTaskType)

    const resetDraft = useCallback((fresh: Task) => {
        setBaseline(fresh)
        setValues(formValues(fresh))
        reset({ kiosk: formKiosk(fresh) })
        setKioskOpen(false)
    }, [reset])

    useEffect(() => {
        if (busy || observedDetails.current === freshTask) return
        if (!dirty) {
            observedDetails.current = freshTask
            resetDraft(freshTask)
            return
        }

        // Rebase over cost saves and workflow changes, but retain the conflict check for edited fields.
        const fresh = formValues(freshTask)
        const delayChangedOnBoth = fresh.delayReason !== defaults.delayReason && values.delayReason !== defaults.delayReason
        if (delayChangedOnBoth || (freshTask.kioskID ?? null) !== (baseline.kioskID ?? null)
            || formChanged(fresh, { ...defaults, delayReason: fresh.delayReason })) return

        observedDetails.current = freshTask
        setBaseline(freshTask)
        if (fresh.delayReason !== defaults.delayReason) {
            setValues(previous => ({ ...previous, delayReason: fresh.delayReason }))
        }
    }, [baseline, busy, defaults, dirty, freshTask, resetDraft, values.delayReason])

    useEffect(() => {
        if (busy || observedCosts.current === freshTask) return
        const changed = workTaskCostsChanged(freshTask, costBaseline)
        if (costUpdate && changed) return

        observedCosts.current = freshTask
        setCostBaseline(freshTask)
        if (changed) setCostRevision(previous => previous + 1)
    }, [busy, costBaseline, costUpdate, freshTask])

    const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
        setValues(prev => ({ ...prev, [key]: value }))

    const onSubmit = async (event: FormEvent, section: 'details' | 'costs') => {
        event.preventDefault()
        if (saving.current) return
        if (section === 'details' ? !dirty || incompatible || invalidKiosk || (kioskChanged && !canChangeKiosk) : !costUpdate?.values) return

        saving.current = true
        setSavingSection(section)
        try {
            const saved = section === 'costs'
                ? await costsSave.save({ ...costUpdate?.values, id: costBaseline.id, updatedAt: costBaseline.updatedAt })
                : await detailsSave.save({
                    ...values, id: baseline.id, updatedAt: baseline.updatedAt, kioskID: getValues('kiosk')?.id ?? null,
                    state: baseline.state, assignedToID: baseline.assignedToID ?? null,
                    contractorID: baseline.contractorID ?? null,
                })
            if (!saved) return

            const fresh = await onSaved()
            const next = fresh ?? { ...freshTask, ...saved, manualAssignee: freshTask.manualAssignee }
            setReceived(fresh ? undefined : { previous: task, saved: next })
            if (section === 'details') {
                observedDetails.current = next
                resetDraft(next)
            } else {
                observedCosts.current = next
                setCostBaseline(next)
                setCostUpdate(null)
                setCostRevision(previous => previous + 1)
            }
        } finally {
            saving.current = false
            setSavingSection(undefined)
        }
    }

    const option = (label: string, options: Option[], id: number | null, change: (id: number | null) => void, required = false, disabled = false) => {
        const selected = chosenOption(options, id)
        return (
            <AutoCompleteComp size={detailFieldSize} label={label} disabled={busy || disabled} options={
                selected && !options.some(o => o.id === selected.id) ? [...options, selected] : options
            } selectedValue={selected} required={required}
                onSelectionChange={item => change(item?.id ?? null)} />
        )
    }
    const notes = (label: string, key: 'reportedIssue' | 'diagnosisNote' | 'delayReason' | 'workDoneNote' | 'description') => (
        <TextFieldComp size={detailFieldSize} multiline maxRows={8} label={label} disabled={busy}
            textFieldProps={{ value: values[key], size: 'small', minRows: 2 }}
            onChange={event => set(key, event.target.value)} />
    )

    const kioskAction = (
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" useFlexGap sx={{ minWidth: 0, marginInlineStart: 'auto', justifyContent: 'flex-end' }}>
            {baseline.kioskSerial && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>سریال کیوسک </Box>
                <bdi dir="ltr">{baseline.kioskSerial}</bdi>
            </Typography>}
            {canChangeKiosk && (
                <Button type="button" size="small" startIcon={<EditOutlinedIcon />} disabled={busy}
                    aria-expanded={kioskOpen} onClick={() => {
                        if (kioskOpen) reset({ kiosk: formKiosk(baseline) })
                        setKioskOpen(!kioskOpen)
                    }}>
                    {kioskOpen ? 'انصراف از تغییر کیوسک' : baseline.kioskID ? 'تغییر کیوسک' : 'انتخاب کیوسک'}
                </Button>
            )}
        </Stack>
    )

    return (
        <WorkTaskSection title="فرم دستورکار" action={kioskAction}>
            {catalogUnavailable && <Alert severity="warning" sx={{ mb: 2 }}>فهرست خطاها در دسترس نیست.</Alert>}
            <Box component="form" onSubmit={event => void onSubmit(event, 'details')}>
                <Stack gap={1.5}>
                    {kioskRestriction && <Typography variant="caption" color="text.secondary">{kioskRestriction}</Typography>}
                    {canChangeKiosk && kioskOpen && (
                        <Grid container>
                            <KioskSearchField value="kiosk" label="کیوسک جدید" control={control} disabled={busy} autoFocus
                                helperText={invalidKiosk ? 'برای این نوع دستورکار کیوسک را انتخاب کنید.' :
                                    'با ذخیره مشخصات، مشتری، شعبه و مهلت پاسخ به‌روزرسانی می‌شوند.'} />
                        </Grid>
                    )}
                    <Grid container spacing={1.5}>
                        {option('نوع دستورکار', TASK_TYPES, values.workTaskType, id => id != null && set('workTaskType', id), true, task.isGeneratedVisit)}
                        {option('نحوه انجام کار', WORK_MODES, values.workMode, id => set('workMode', id))}
                    </Grid>
                    {task.manualAssignee && (
                        <Box sx={workTaskGrid}>
                            <WorkTaskField label="شماره تماس مسئول"><bdi dir="ltr">{task.manualAssignee.phone}</bdi></WorkTaskField>
                            <WorkTaskField label="کد ملی مسئول"><bdi dir="ltr">{task.manualAssignee.nationalCode}</bdi></WorkTaskField>
                        </Box>
                    )}
                    <Grid container spacing={1.5} alignItems="flex-start">
                        <Grid size={detailFieldSize}>
                            <ReportedErrorPicker options={eligibleErrors} errors={selectedErrors} disabled={busy}
                                onChange={ids => set('errorIDs', ids)} />
                            {incompatible && <Alert severity="warning" sx={{ mt: 1 }}>خطاهای نامرتبط با مشتری جدید را حذف کنید.</Alert>}
                        </Grid>
                        {notes('شرح گزارش', 'reportedIssue')}
                        {notes('توضیحات تکمیلی کارشناس', 'diagnosisNote')}
                        {notes('علت تاخیر', 'delayReason')}
                        {notes('کار انجام شده', 'workDoneNote')}
                        {notes('ملاحظات', 'description')}
                    </Grid>
                    {dirty && detailsSave.error && <Alert severity="error">{detailsSave.error}</Alert>}
                    <Stack direction="row" justifyContent="flex-end"
                        sx={{ position: 'sticky', bottom: 0, zIndex: 1, bgcolor: 'background.paper', py: 0.5 }}>
                        <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />}
                            disabled={busy || !dirty || incompatible || invalidKiosk || (kioskChanged && !canChangeKiosk)}>
                            {savingSection === 'details' ? 'در حال ذخیره…' : 'ذخیره مشخصات'}
                        </Button>
                    </Stack>
                </Stack>
            </Box>

            <Box component="form" sx={{ mt: 2 }} onSubmit={event => void onSubmit(event, 'costs')}>
                <WorkTaskCostsEditor key={costRevision} task={freshTask} busy={busy}
                    invalid={costUpdate?.invalid ?? false} onChange={setCostUpdate} />
                {costUpdate && costsSave.error && <Alert severity="error" sx={{ mt: 1 }}>{costsSave.error}</Alert>}
                <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
                    <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />}
                        disabled={busy || !costUpdate?.values}>
                        {savingSection === 'costs' ? 'در حال ذخیره…' : 'ذخیره هزینه‌ها'}
                    </Button>
                </Stack>
            </Box>
        </WorkTaskSection>
    )
}

const notePanel = { minWidth: 0, p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }

const WorkTaskDetailsForm = (props: Props) => {
    const { task, isCustomer, canEdit } = props
    const catalog = useWorkTaskCatalog(!isCustomer)
    const errors = useMemo(() => {
        if (isCustomer) return []
        const saved = new Map(task.errors?.map(error => [error.id, error]))
        return catalog.data?.value?.errors.map(error => ({
            ...saved.get(error.id), ...error,
        })) ?? task.errors ?? []
    }, [catalog.data, isCustomer, task.errors])
    const catalogReady = !catalog.isError && catalog.data?.error === 0
    const savedErrors = (task.errorIDs ?? []).map(id => errors.find(error => error.id === id) ?? { id, code: id })
    if (canEdit && !isCustomer) {
        return <DetailsEditor {...props} errors={errors} catalogUnavailable={!catalog.isLoading && !catalogReady} />
    }
    return (
        <WorkTaskSection title="فرم دستورکار" action={task.kioskSerial &&
            <Typography variant="body2">سریال کیوسک <bdi dir="ltr">{task.kioskSerial}</bdi></Typography>}>
            <Stack gap={2}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
                    <Box sx={notePanel}><WorkTaskField label="شرح گزارش">{task.reportedIssue}</WorkTaskField></Box>
                    <Box sx={notePanel}><WorkTaskField label="کار انجام شده">{task.workDoneNote}</WorkTaskField></Box>
                </Box>

                <Box sx={workTaskGrid}>
                    <WorkTaskField label="نحوه انجام کار">{nameOf(WORK_MODES, task.workMode)}</WorkTaskField>
                    {task.manualAssignee && (
                        <>
                            <WorkTaskField label="شماره تماس مسئول"><bdi dir="ltr">{task.manualAssignee.phone}</bdi></WorkTaskField>
                            <WorkTaskField label="کد ملی مسئول"><bdi dir="ltr">{task.manualAssignee.nationalCode}</bdi></WorkTaskField>
                        </>
                    )}
                </Box>

                <Divider />
                {!isCustomer && (
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
                        <Box sx={{ gridColumn: '1 / -1' }}>
                            <WorkTaskField label="خطاهای ثبت‌شده">
                                {savedErrors.length ? <ReportedErrors errors={savedErrors} /> : undefined}
                            </WorkTaskField>
                        </Box>
                        <WorkTaskField label="توضیحات تکمیلی کارشناس">{task.diagnosisNote}</WorkTaskField>
                        <WorkTaskField label="علت تأخیر">{task.delayReason}</WorkTaskField>
                    </Box>
                )}
                <WorkTaskField label="ملاحظات">{task.description}</WorkTaskField>
                {!isCustomer && <WorkTaskCosts task={task} />}
            </Stack>
        </WorkTaskSection>
    )
}

export default WorkTaskDetailsForm
