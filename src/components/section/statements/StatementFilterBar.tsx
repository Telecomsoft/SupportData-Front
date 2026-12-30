import ListFilters from '@components/general/ListFilters'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import { Autocomplete, ToggleButton, ToggleButtonGroup } from '@mui/material'
import JalaliFilterDate from '@components/general/JalaliFilterDate'
import StyledTextField from '@components/general/input/StyledTextField'

type Opt = { id: number; name: string }

export type StatementFilterState = {
    contractor: Opt | null
    states: Opt[]
    includeSettled: boolean
    from: string | null          // "YYYY-MM-DDT00:00:00": statements whose period overlaps From..To
    to: string | null
}

export const EMPTY_STATEMENT_FILTER: StatementFilterState = { contractor: null, states: [], includeSettled: false, from: null, to: null }

type Props = {
    value: StatementFilterState
    onChange: (next: StatementFilterState) => void
    states: Opt[]
    contractors: Opt[]
    isContractor: boolean        // a contractor user sees only their own statements: no contractor filter
}


/** The filter row above the statement list. Every change goes to the server (the list is paged there). */
const StatementFilterBar = ({ value, onChange, states, contractors, isContractor }: Props) => {
    const date = (label: string, current: string | null, set: (iso: string | null) => void) => (
        <JalaliFilterDate fullWidth label={label} value={current} onChange={set} />
    )

    return (
        <ListFilters>
            {!isContractor && (
                <Autocomplete
                    size="small"
                    options={contractors}
                    value={value.contractor}
                    getOptionLabel={(o) => o.name}
                    isOptionEqualToValue={(a, b) => a.id === b.id}
                    onChange={(_, contractor) => onChange({ ...value, contractor })}
                    renderInput={(p) => <StyledTextField {...p} label="پیمانکار" />}
                />
            )}
            <AutoCompleteComp multiple label="وضعیت" options={states} selectedValue={value.states}
                onSelectionChange={states => onChange({ ...value, states })} />
            {date('بازه از', value.from, (from) => onChange({ ...value, from }))}
            {date('بازه تا', value.to, (to) => onChange({ ...value, to }))}
            {/* settled statements are hidden unless asked (the server's old default); picking states overrides this */}
            <ToggleButtonGroup size="small" exclusive value={value.includeSettled ? 'all' : 'open'} onChange={(_, v) => v && onChange({ ...value, includeSettled: v === 'all' })}>
                <ToggleButton value="open">بدون تسویه‌شده‌ها</ToggleButton>
                <ToggleButton value="all">همه</ToggleButton>
            </ToggleButtonGroup>
        </ListFilters>
    )
}

export default StatementFilterBar
