import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import type { snackbarOpenType } from '@type/snackbarOpen'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import Grid from '@mui/material/Grid2'
import { useForm, useWatch } from 'react-hook-form'
import type { ManualAssignee } from '@src/data/type/workTaskAssignment'
import KioskSearchField, { type KioskSearchItem } from './KioskSearchField'
import { WorkTaskField, WorkTaskSection, useSaveWorkTaskSection, workTaskGrid } from './WorkTaskSection'
import { WorkTaskCosts, WorkTaskCostsEditor, workTaskCostsChanged, type WorkTaskCostData, type WorkTaskCostUpdate } from './WorkTaskCosts'
import { useGetData } from '@hooks/useGetData'
import { nameOf, TASK_TYPES, WORK_MODES, type Option } from '@src/data/type/lookups'

type CatalogError = { id: number; code: number; title?: string; solution?: string }
type CatalogPart = { id: number; code?: string; name?: string; isActive: boolean }

type Task = WorkTaskCostData & {
    id: number; updatedAt?: string; kioskID?: number; kioskSerial?: string; workTaskType: number; state: number;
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
    task: Task; isCustomer: boolean; canChangeKiosk: boolean
}

const errorLabel = (e: CatalogError) => [e.code, e.title].filter(Boolean).join(' — ')
const detailFieldSize = { xs: 12, md: 6 }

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
    task.kioskID ? { id: task.kioskID, serial: task.kioskSerial ?? '', provinceID: task.kioskProvinceID } : null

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

const DetailsEditor = ({ task, canChangeKiosk, errors, onSaved, snackbarOpen }:
    Props & { errors: CatalogError[] }) => {
    const [baseline, setBaseline] = useState(task)
    const observedTask = useRef(task)
    const [controlRevision, setControlRevision] = useState(0)
    const [costUpdate, setCostUpdate] = useState<WorkTaskCostUpdate | null>(null)
    const [values, setValues] = useState(() => formValues(task))
    const [busy, setBusy] = useState(false)
    const { control, getValues, reset } = useForm<Pick<FormData, 'kiosk'>>({
        defaultValues: { kiosk: formKiosk(task) },
    })
    const kiosk = useWatch({ control, name: 'kiosk' })
    const saveAction = costUpdate?.values ? 'UpdateWorkTaskForm' : 'UpdateWorkTaskDetails'
    const { save, error } = useSaveWorkTaskSection<Task>(saveAction, snackbarOpen)

    const selectedErrorsWithSolutions = errors.filter(error => values.errorIDs.includes(error.id) && error.solution)
    const defaults = useMemo(() => formValues(baseline), [baseline])
    const dirty = costUpdate !== null || (kiosk?.id ?? null) !== (baseline.kioskID ?? null) || formChanged(values, defaults)
    const invalid = costUpdate?.invalid ?? false

    const resetDraft = useCallback((fresh: Task) => {
        setBaseline(fresh)
        setValues(formValues(fresh))
        setCostUpdate(null)
        reset({ kiosk: formKiosk(fresh) })
        setControlRevision(previous => previous + 1)
    }, [reset])

    useEffect(() => {
        if (busy || observedTask.current === task) return

        if (dirty) {
            const fresh = formValues(task)
            // Workflow actions can update the task version and the delay reason while a detail draft is open.
            // Keep the older version if persisted form fields changed so a stale save cannot overwrite them.
            const delayChangedOnBoth = fresh.delayReason !== defaults.delayReason && values.delayReason !== defaults.delayReason
            if (delayChangedOnBoth || (task.kioskID ?? null) !== (baseline.kioskID ?? null)
                || formChanged(fresh, { ...defaults, delayReason: fresh.delayReason }) || workTaskCostsChanged(task, baseline)) return

            observedTask.current = task
            setBaseline(task)
            if (fresh.delayReason !== defaults.delayReason) {
                setValues(previous => ({ ...previous, delayReason: fresh.delayReason }))
            }
            return
        }

        observedTask.current = task
        resetDraft(task)
    }, [baseline, busy, defaults, dirty, resetDraft, task, values.delayReason])

    const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
        setValues(prev => ({ ...prev, [key]: value }))

    const onSubmit = async (event: FormEvent) => {
        event.preventDefault()
        if (busy || !dirty || invalid) return
        setBusy(true)
        try {
            // The existing details endpoint expects the unchanged workflow values alongside the editable fields.
            const saved = await save({
                ...values, id: baseline.id, updatedAt: baseline.updatedAt, kioskID: getValues('kiosk')?.id ?? null,
                state: baseline.state, assignedToID: baseline.assignedToID ?? null,
                contractorID: baseline.contractorID ?? null, costs: costUpdate?.values,
            })
            if (!saved) return

            const fresh = await onSaved()
            observedTask.current = fresh ?? task
            // The detail response also includes the manual contact.
            resetDraft(fresh ?? { ...baseline, ...saved, manualAssignee: baseline.manualAssignee })
        } finally {
            setBusy(false)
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
    const multiple = (label: string, options: Option[], key: 'errorIDs') => {
        const selected = values[key].map(id => chosenOption(options, id)!)
        return (
            <AutoCompleteComp multiple size={detailFieldSize} label={label} disabled={busy} options={
                [...options, ...selected.filter(item => !options.some(o => o.id === item.id))]
            } selectedValue={selected} onSelectionChange={items => set(key, items.map(item => item.id))} />
        )
    }
    const notes = (label: string, key: 'reportedIssue' | 'diagnosisNote' | 'delayReason' | 'workDoneNote' | 'description') => (
        <TextFieldComp size={key === 'description' ? 12 : detailFieldSize} multiline maxRows={8} label={label} disabled={busy}
            textFieldProps={{ value: values[key], size: 'small', minRows: 2 }}
            onChange={event => set(key, event.target.value)} />
    )

    return (
        <Box component="form" onSubmit={onSubmit}>
            <Stack gap={1.5}>
                {canChangeKiosk ? (
                    <Grid container>
                        <KioskSearchField key={controlRevision} value="kiosk" label="سریال کیوسک" initialInputValue={baseline.kioskSerial ?? ''}
                            control={control} disabled={busy} />
                    </Grid>
                ) : <WorkTaskField label="سریال کیوسک">{task.kioskSerial}</WorkTaskField>}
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
                    {multiple('مشکل گزارش شده از فهرست خطاها', errors.map(error => ({ id: error.id, name: errorLabel(error) })), 'errorIDs')}
                    {notes('شرح گزارش', 'reportedIssue')}
                    {notes('توضیحات تکمیلی کارشناس', 'diagnosisNote')}
                    {notes('علت تاخیر', 'delayReason')}
                    {notes('کار انجام شده', 'workDoneNote')}
                    {notes('ملاحظات', 'description')}
                </Grid>
                {selectedErrorsWithSolutions.length > 0 && (
                    <Stack gap={1.5}>
                        {selectedErrorsWithSolutions.map(error => (
                            <WorkTaskField key={error.id} label={errorLabel(error)}>{error.solution}</WorkTaskField>
                        ))}
                    </Stack>
                )}

                <WorkTaskCostsEditor key={controlRevision} task={baseline} busy={busy} invalid={costUpdate?.invalid ?? false} onChange={setCostUpdate} />
                {dirty && error && <Alert severity="error">{error}</Alert>}
            </Stack>
            <Stack direction="row" justifyContent="flex-end" sx={{ mt: 2 }}>
                <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={busy || !dirty || invalid}>
                    {busy ? 'در حال ذخیره…' : 'ذخیره'}
                </Button>
            </Stack>
        </Box>
    )
}

const notePanel = { minWidth: 0, p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }

const WorkTaskDetailsForm = (props: Props) => {
    const { task, isCustomer, canEdit } = props
    const catalog = useWorkTaskCatalog(!isCustomer)
    const errors = catalog.data?.value?.errors ?? task.errors ?? []
    const catalogReady = !catalog.isError && catalog.data?.error === 0
    const savedErrors = (task.errorIDs ?? []).map(id => errors.find(error => error.id === id) ?? { id, code: id })
    return (
        <WorkTaskSection title="فرم دستورکار">
            {canEdit && !isCustomer ? (
                <>
                    {!catalog.isLoading && !catalogReady &&
                        <Alert severity="warning" sx={{ mb: 2 }}>فهرست خطاها در دسترس نیست.</Alert>}
                    <DetailsEditor {...props} errors={errors} />
                </>
            ) : (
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
                                    {savedErrors.length > 0 ? savedErrors.map(e => (
                                        <Box key={e.id} sx={{ mb: 0.75 }}>
                                            <Typography variant="body2" fontWeight={600}>{errorLabel(e)}</Typography>
                                            {e.solution && <Typography variant="body2" color="text.secondary">{e.solution}</Typography>}
                                        </Box>
                                    )) : undefined}
                                </WorkTaskField>
                            </Box>
                            <WorkTaskField label="توضیحات تکمیلی کارشناس">{task.diagnosisNote}</WorkTaskField>
                            <WorkTaskField label="علت تأخیر">{task.delayReason}</WorkTaskField>
                        </Box>
                    )}
                    <WorkTaskField label="ملاحظات">{task.description}</WorkTaskField>
                    {!isCustomer && <WorkTaskCosts task={task} />}
                </Stack>
            )}
        </WorkTaskSection>
    )
}

export default WorkTaskDetailsForm
