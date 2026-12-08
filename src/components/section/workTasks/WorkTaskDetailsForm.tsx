import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert, Autocomplete, Box, Chip, Divider, Stack, TextField, Typography } from '@mui/material'
import Grid from '@mui/material/Grid2'
import { useForm, useWatch } from 'react-hook-form'
import { WorkTaskAssigneePicker } from './WorkTaskAssigneePicker'
import { assigneeError, assigneePayload, emptyAssignee, type ManualAssignee, type TaskAssignee, type TechnicianOption } from '@src/data/type/workTaskAssignment'
import KioskSearchField, { type KioskSearchItem } from './KioskSearchField'
import { WorkTaskField, WorkTaskSaveActions, WorkTaskSection, useSaveWorkTaskSection, workTaskGrid, type SectionProps } from './WorkTaskSection'
import { useGetData } from '@hooks/useGetData'
import { nameOf, TASK_STATE, TASK_STATES, TASK_TYPES, WORK_MODES, type Option } from '@src/data/type/lookups'

type CatalogError = { id: number; code: number; title?: string; solution?: string }
type CatalogPart = { id: number; code?: string; name?: string; isActive: boolean }
type PartChange = { id: number; deviceModelID: number; name?: string; serial?: string; installed: boolean; removed: boolean }

type Task = {
    id: number; updatedAt?: string; kioskID?: number; kioskSerial?: string; workTaskType: number; state: number;
    kioskProvinceID?: number; isGeneratedVisit?: boolean; manualAssignee?: ManualAssignee; isManuallyAssigned?: boolean
    assignedToID?: number; assignedToName?: string; contractorID?: number; contractorName?: string; workMode?: number
    errorIDs?: number[]; errors?: CatalogError[]; replacedDeviceModelIDs?: number[]; partChanges?: PartChange[]
    reportedIssue?: string; diagnosisNote?: string; workDoneNote?: string; delayReason?: string; description?: string
}
type FormData = {
    kiosk: KioskSearchItem | null; workTaskType: number; state: number
    contractorID: number | null; workMode: number | null
    errorIDs: number[]; replacedDeviceModelIDs: number[]
    reportedIssue: string; diagnosisNote: string; workDoneNote: string; delayReason: string; description: string
}
type Props = SectionProps & {
    task: Task; isCustomer: boolean; canAssign: boolean; canChangeKiosk: boolean; nextStates: number[]
    people: { assignedToID: TechnicianOption[]; contractorID: Option[] }; replaceAction?: ReactNode
}

const errorLabel = (e: CatalogError) => [e.code, e.title].filter(Boolean).join(' — ')
const partLabel = (p: CatalogPart) => [p.code, p.name].filter(Boolean).join(' — ') || `#${p.id}`
const chosenOption = (options: Option[], id?: number | null, label?: string) =>
    id == null ? null : options.find(option => option.id === id) ?? { id, name: label || `#${id}` }

export const useWorkTaskCatalog = (enabled: boolean) => useGetData<{ errors: CatalogError[]; parts: CatalogPart[] }>(
    'api/WorkTask/FormCatalog', 'worktask-form-catalog', { enabled },
)

const DetailsEditor = ({ task, canAssign, canChangeKiosk, nextStates, people, errors, parts, close, ...section }:
    Props & { errors: Option[]; parts: Option[]; close: () => void }) => {
    const [updatedAt] = useState(task.updatedAt)
    const [values, setValues] = useState<Omit<FormData, 'kiosk'>>(() => ({
        workTaskType: task.workTaskType, state: task.state,
        contractorID: task.contractorID ?? null, workMode: task.workMode ?? null, errorIDs: task.errorIDs ?? [],
        replacedDeviceModelIDs: task.replacedDeviceModelIDs ?? [], reportedIssue: task.reportedIssue ?? '',
        diagnosisNote: task.diagnosisNote ?? '', workDoneNote: task.workDoneNote ?? '', delayReason: task.delayReason ?? '', description: task.description ?? '',
    }))
    const [assignee, setAssignee] = useState<TaskAssignee>(() => {
        if (task.manualAssignee) return { mode: 'manual', contact: task.manualAssignee }
        if (!task.assignedToID) return emptyAssignee
        return { mode: 'directory', person: people.assignedToID.find(o => o.id === task.assignedToID) ??
            { id: task.assignedToID, name: task.assignedToName ?? `#${task.assignedToID}` } }
    })
    const { control, getValues } = useForm<Pick<FormData, 'kiosk'>>({
        defaultValues: { kiosk: task.kioskID ? { id: task.kioskID, serial: task.kioskSerial ?? '', provinceID: task.kioskProvinceID } : null },
    })
    const kiosk = useWatch({ control, name: 'kiosk' })
    const { save, busy, error } = useSaveWorkTaskSection('UpdateWorkTaskDetails', section, close)
    const requiresReason = values.state === TASK_STATE.DRAFT && task.state !== TASK_STATE.DRAFT
    const invalidAssignee = canAssign ? assigneeError(assignee, values.state === TASK_STATE.ASSIGNED) : undefined
    const invalid = Boolean(invalidAssignee || (requiresReason && !values.delayReason.trim()))

    const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
        setValues(prev => ({ ...prev, [key]: value }))

    const onSubmit = (event: FormEvent) => {
        event.preventDefault()
        if (busy || invalid) return
        const assignment = canAssign ? assigneePayload(assignee) : { assignedToID: task.assignedToID ?? null }
        void save({ ...values, ...assignment, id: task.id, updatedAt, kioskID: getValues('kiosk')?.id ?? null })
    }
    const option = (label: string, options: Option[], id: number | null, change: (id: number | null) => void, required = false, disabled = false, fallback?: string) => {
        const selected = chosenOption(options, id, fallback)
        return (
            <Autocomplete size="small" fullWidth disabled={busy || disabled} options={
                selected && !options.some(o => o.id === selected.id) ? [...options, selected] : options
            } value={selected} disableClearable={required} getOptionLabel={item => item.name}
                getOptionKey={item => item.id} isOptionEqualToValue={(a, b) => a.id === b.id}
                onChange={(_, item) => change(item?.id ?? null)}
                renderInput={params => <TextField {...params} label={label} required={required} />} />
        )
    }
    const multiple = (label: string, options: Option[], key: 'errorIDs' | 'replacedDeviceModelIDs') => {
        const selected = values[key].map(id => chosenOption(options, id)!)
        return (
            <Autocomplete multiple size="small" fullWidth disabled={busy} options={
                [...options, ...selected.filter(item => !options.some(o => o.id === item.id))]
            } value={selected} getOptionLabel={item => item.name} getOptionKey={item => item.id}
                isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, items) => set(key, items.map(item => item.id))}
                renderInput={params => <TextField {...params} label={label} />} />
        )
    }
    const notes = (label: string, key: 'reportedIssue' | 'diagnosisNote' | 'delayReason' | 'workDoneNote' | 'description', required = false) => (
        <TextField size="small" fullWidth multiline minRows={2} maxRows={8} label={label}
            value={values[key]} required={required} disabled={busy} onChange={event => set(key, event.target.value)} />
    )

    return (
        <Box component="form" onSubmit={onSubmit}>
            <Stack gap={1.5}>
                {canChangeKiosk ? (
                    <Grid container>
                        <KioskSearchField value="kiosk" label="سریال کیوسک" initialInputValue={task.kioskSerial} control={control} disabled={busy} />
                    </Grid>
                ) : <WorkTaskField label="سریال کیوسک">{task.kioskSerial}</WorkTaskField>}
                <Box sx={workTaskGrid}>
                    {option('نوع دستورکار', TASK_TYPES, values.workTaskType, id => id != null && set('workTaskType', id), true, task.isGeneratedVisit)}
                    {option('وضعیت', TASK_STATES.filter(o => o.id === task.state || nextStates.includes(o.id)),
                        values.state, id => id != null && set('state', id), true, nextStates.length === 0)}
                    {option('نحوه انجام کار', WORK_MODES, values.workMode, id => set('workMode', id))}
                    {option('پیمانکار', people.contractorID, values.contractorID, id => set('contractorID', id), false, !canAssign, task.contractorName)}
                    {!canAssign && <WorkTaskField label="ارجاع به">{task.assignedToName}</WorkTaskField>}
                </Box>
                {canAssign && <WorkTaskAssigneePicker value={assignee} options={people.assignedToID}
                    disabled={busy} provinceID={kiosk?.provinceID} error={invalidAssignee}
                    onChange={choice => {
                        setAssignee(choice)
                        if ((choice.mode === 'manual' || choice.person) && nextStates.includes(TASK_STATE.ASSIGNED))
                            set('state', TASK_STATE.ASSIGNED)
                    }} />}
                {multiple('مشکل گزارش شده از فهرست خطاها', errors, 'errorIDs')}
                {notes('شرح گزارش', 'reportedIssue')}
                {notes('توضیحات تکمیلی کارشناس', 'diagnosisNote')}
                {notes('علت تاخیر', 'delayReason', requiresReason)}
                {notes('کار انجام شده', 'workDoneNote')}
                {multiple('قطعات تعویض شده از فهرست مدل قطعات', parts, 'replacedDeviceModelIDs')}
                {notes('ملاحظات', 'description')}
                {error && <Alert severity="error">{error}</Alert>}
            </Stack>
            <WorkTaskSaveActions close={close} busy={busy} disabled={invalid} />
        </Box>
    )
}

const WorkTaskDetailsForm = (props: Props) => {
    const { task, isCustomer, canEdit, replaceAction } = props
    const catalog = useWorkTaskCatalog(!isCustomer)
    const errors = catalog.data?.value?.errors ?? task.errors ?? []
    const parts = catalog.data?.value?.parts ?? []
    const catalogReady = !catalog.isError && catalog.data?.error === 0
    const savedErrors = (task.errorIDs ?? []).map(id => errors.find(error => error.id === id) ?? { id, code: id })
    return (
        <WorkTaskSection title="فرم دستورکار" action={replaceAction}
            edit={canEdit ? close => <DetailsEditor {...props} close={close}
                errors={errors.map(e => ({ id: e.id, name: errorLabel(e) }))}
                parts={parts.filter(p => p.isActive || task.replacedDeviceModelIDs?.includes(p.id)).map(p => ({ id: p.id, name: partLabel(p) }))} />
                : undefined}>
            <Stack gap={1.5}>
                {canEdit && !catalog.isLoading && !catalogReady && <Alert severity="warning">فهرست خطاها و قطعات در دسترس نیست.</Alert>}
                <Box sx={workTaskGrid}>
                    <WorkTaskField label="سریال کیوسک">{task.kioskSerial && <bdi dir="ltr">{task.kioskSerial}</bdi>}</WorkTaskField>
                    <WorkTaskField label="نوع دستورکار">{nameOf(TASK_TYPES, task.workTaskType) || undefined}</WorkTaskField>
                    <WorkTaskField label="وضعیت">{nameOf(TASK_STATES, task.state) || undefined}</WorkTaskField>
                    <WorkTaskField label="نحوه انجام کار">{nameOf(WORK_MODES, task.workMode) || undefined}</WorkTaskField>
                    <WorkTaskField label="ارجاع به">{task.assignedToName}</WorkTaskField>
                    {task.manualAssignee && (
                        <>
                            <WorkTaskField label="شماره تماس مسئول"><bdi dir="ltr">{task.manualAssignee.phone}</bdi></WorkTaskField>
                            <WorkTaskField label="کد ملی مسئول"><bdi dir="ltr">{task.manualAssignee.nationalCode}</bdi></WorkTaskField>
                        </>
                    )}
                    {!isCustomer && <WorkTaskField label="پیمانکار">{task.contractorName}</WorkTaskField>}
                </Box>
                <Divider />
                {!isCustomer && (
                    <WorkTaskField label="مشکل گزارش شده از فهرست خطاها">
                        {savedErrors.length > 0 ? savedErrors.map(e => (
                            <Box key={e.id} sx={{ mb: 0.75 }}>
                                <Typography variant="body2" fontWeight={600}>{errorLabel(e)}</Typography>
                                {e.solution && <Typography variant="body2" color="text.secondary">{e.solution}</Typography>}
                            </Box>
                        )) : undefined}
                    </WorkTaskField>
                )}
                <WorkTaskField label="شرح گزارش">{task.reportedIssue}</WorkTaskField>
                {!isCustomer && <WorkTaskField label="توضیحات تکمیلی کارشناس">{task.diagnosisNote}</WorkTaskField>}
                {!isCustomer && <WorkTaskField label="علت تاخیر">{task.delayReason}</WorkTaskField>}
                <WorkTaskField label="کار انجام شده">{task.workDoneNote}</WorkTaskField>
                {!isCustomer && (
                    <WorkTaskField label="قطعات تعویض شده">
                        {(task.replacedDeviceModelIDs?.length || task.partChanges?.length) ? (
                            <Stack direction="row" flexWrap="wrap" gap={0.75}>
                                {task.replacedDeviceModelIDs?.filter(id => !task.partChanges?.some(change => change.deviceModelID === id)).map(id => {
                                    const part = parts.find(p => p.id === id)
                                    return <Chip key={id} size="small" label={part ? partLabel(part) : `#${id}`} />
                                })}
                                {task.partChanges?.map(p => <Chip key={p.id} size="small" variant="outlined"
                                    label={`${p.installed && p.removed ? 'نصب و خارج شد' : p.installed ? 'نصب شد' : 'خارج شد'} · ${p.name || `#${p.deviceModelID}`}${p.serial ? ` (${p.serial})` : ''}`} />)}
                            </Stack>
                        ) : undefined}
                    </WorkTaskField>
                )}
                <WorkTaskField label="ملاحظات">{task.description}</WorkTaskField>
            </Stack>
        </WorkTaskSection>
    )
}

export default WorkTaskDetailsForm
