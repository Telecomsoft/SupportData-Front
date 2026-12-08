import { Alert } from '@mui/material'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import CheckboxComp from '@components/general/hookFromInputs/CheckboxComp'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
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
    inline?: boolean
}

const emptyContact: ManualAssignee = { name: '', phone: '', nationalCode: '' }

export const WorkTaskAssigneePicker = ({ value, onChange, options, provinceID, disabled, error, helperText, inline = false }: PickerProps) => {
    const person = value.mode === 'directory' ? value.person : null
    const choices = person && !options.some(o => o.id === person.id) ? [...options, person] : options
    const isLocal = (option: TechnicianOption) => provinceID != null && option.provinceID === provinceID
    const sorted = provinceID == null ? choices : [...choices.filter(isLocal), ...choices.filter(option => !isLocal(option))]
    const sideBySide = inline && value.mode === 'directory'
    const contactFieldSize = inline ? { xs: 12, md: 4 } : 12
    return (
        <Grid container spacing={1.25} alignItems="center">
            <CheckboxComp item={{ title: 'ورود دستی مسئول', disabled, size: sideBySide ? { xs: 12, sm: 4, lg: 3 } : 12 }} checked={value.mode === 'manual'}
                onCheckedChange={enabled => onChange(enabled ? { mode: 'manual', contact: emptyContact } : emptyAssignee)} />
            {value.mode === 'directory' ? (
                <AutoCompleteComp size={sideBySide ? { xs: 12, sm: 8, lg: 9 } : 12}
                    label="ارجاع به" disabled={disabled} openOnFocus autoHighlight
                    options={sorted} selectedValue={person}
                    groupBy={provinceID == null ? undefined : option => isLocal(option) ? 'هم‌استان با کیوسک' : 'سایر افراد'}
                    onSelectionChange={selected => onChange({ mode: 'directory', person: selected })}
                    noOptionsText="فردی پیدا نشد" helperText={helperText} />
            ) : (
                <>
                    <TextFieldComp size={contactFieldSize} disabled={disabled} label="نام و نام خانوادگی"
                        textFieldProps={{ size: 'small', value: value.contact.name, inputProps: { maxLength: 160 } }}
                        onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, name: e.target.value } })} />
                    <TextFieldComp size={contactFieldSize} disabled={disabled} label="شماره تماس"
                        textFieldProps={{ size: 'small', value: value.contact.phone, inputProps: { inputMode: 'tel', dir: 'ltr' } }}
                        onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, phone: e.target.value } })} />
                    <TextFieldComp size={contactFieldSize} disabled={disabled} label="کد ملی"
                        textFieldProps={{ size: 'small', value: value.contact.nationalCode, inputProps: { inputMode: 'numeric', dir: 'ltr', maxLength: 10 } }}
                        onChange={e => onChange({ mode: 'manual', contact: { ...value.contact, nationalCode: e.target.value } })} />
                </>
            )}
            {error && <Grid size={12}><Alert severity="error">{error}</Alert></Grid>}
        </Grid>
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
