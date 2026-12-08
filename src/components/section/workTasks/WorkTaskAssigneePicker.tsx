import { Alert, Autocomplete, FormControlLabel, Stack, Switch, TextField } from '@mui/material'
import Grid from '@mui/material/Grid2'
import { Controller, useWatch, type Control, type FieldValues } from 'react-hook-form'
import { TASK_STATE } from '@src/data/type/lookups'
import { assigneeError, emptyAssignee, type ManualAssignee, type TaskAssignee, type TechnicianOption } from '@src/data/type/workTaskAssignment'

type PickerProps = {
    value: TaskAssignee
    onChange: (value: TaskAssignee) => void
    options: TechnicianOption[]
    provinceID?: number | null
    disabled?: boolean
    error?: string
    helperText?: string
}

const emptyContact: ManualAssignee = { name: '', phone: '', nationalCode: '' }

export const WorkTaskAssigneePicker = ({ value, onChange, options, provinceID, disabled, error, helperText }: PickerProps) => {
    const person = value.mode === 'directory' ? value.person : null
    const choices = person && !options.some(o => o.id === person.id) ? [...options, person] : options
    const isLocal = (option: TechnicianOption) => provinceID != null && option.provinceID === provinceID
    const sorted = provinceID == null ? choices : [...choices.filter(isLocal), ...choices.filter(option => !isLocal(option))]
    return (
        <Stack gap={1.25}>
            <FormControlLabel
                label="ورود دستی مسئول"
                control={<Switch size="small" disabled={disabled} checked={value.mode === 'manual'}
                    onChange={(_, enabled) => onChange(enabled ? { mode: 'manual', contact: emptyContact } : emptyAssignee)} />}
            />
            {value.mode === 'directory' ? (
                <Autocomplete
                    size="small" fullWidth disabled={disabled} openOnFocus autoHighlight
                    options={sorted} value={person} getOptionLabel={item => item.name} getOptionKey={item => item.id}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    groupBy={provinceID == null ? undefined : option => isLocal(option) ? 'هم‌استان با کیوسک' : 'سایر افراد'}
                    onChange={(_, selected) => onChange({ mode: 'directory', person: selected })}
                    noOptionsText="فردی پیدا نشد"
                    renderInput={params => <TextField {...params} label="ارجاع به" helperText={helperText} />}
                />
            ) : (
                <Grid container spacing={1.25}>
                    <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField size="small" fullWidth disabled={disabled} label="نام و نام خانوادگی"
                            value={value.contact.name} onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, name: e.target.value } })}
                            slotProps={{ htmlInput: { maxLength: 160 } }} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField size="small" fullWidth disabled={disabled} label="شماره تماس"
                            value={value.contact.phone} onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, phone: e.target.value } })}
                            slotProps={{ htmlInput: { inputMode: 'tel', dir: 'ltr' } }} />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 4 }}>
                        <TextField size="small" fullWidth disabled={disabled} label="کد ملی"
                            value={value.contact.nationalCode} onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, nationalCode: e.target.value } })}
                            slotProps={{ htmlInput: { inputMode: 'numeric', dir: 'ltr', maxLength: 10 } }} />
                    </Grid>
                </Grid>
            )}
            {error && <Alert severity="error">{error}</Alert>}
        </Stack>
    )
}

const WorkTaskAssigneeField = ({ control, value, autoCompleteOption, conditionValue, item, helperText }: {
    control: Control<FieldValues>; value: string; autoCompleteOption?: TechnicianOption[]
    conditionValue?: { provinceID?: number | null }
    item: { assignmentRequired?: boolean }; helperText?: string
}) => {
    const [kiosk, state] = useWatch({ control, name: ['kiosk', 'state'] })
    const draft = state?.id === TASK_STATE.DRAFT
    return (
        <Grid size={12}>
            <Controller control={control} name={value} defaultValue={emptyAssignee}
                rules={{ validate: (assignee?: TaskAssignee) => draft || (assigneeError(assignee ?? emptyAssignee, Boolean(item.assignmentRequired)) ?? true) }}
                render={({ field, fieldState }) => (
                    <WorkTaskAssigneePicker value={field.value ?? emptyAssignee} onChange={field.onChange}
                        options={autoCompleteOption ?? []} provinceID={kiosk?.provinceID ?? conditionValue?.provinceID}
                        disabled={draft} error={fieldState.error?.message} helperText={fieldState.error ? undefined : helperText} />
                )} />
        </Grid>
    )
}

export default WorkTaskAssigneeField
