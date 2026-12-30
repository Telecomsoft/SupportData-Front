import ListFilters from '@components/general/ListFilters'
import { useEffect, useState } from 'react'
import { Box, ToggleButton, ToggleButtonGroup } from '@mui/material'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import StyledTextField from '@components/general/input/StyledTextField'

type Opt = { id: number; name: string }

export type KioskFilterState = {
    contract: Opt | null
    hasWarranty: boolean | null
    customer: Opt | null
    city: Opt | null
    model: Opt | null
    branchCode: string
    isActive: boolean | null   // null = all
}

export const EMPTY_KIOSK_FILTER: KioskFilterState = { contract: null, hasWarranty: null, customer: null, city: null, model: null, branchCode: '', isActive: null }

type Props = {
    value: KioskFilterState
    onChange: (next: KioskFilterState) => void
    contracts: Opt[]
    customers: Opt[]
    cities: Opt[]
    models: Opt[]
}

/** The filter row above the kiosk list. Every change goes to the server (the list is paged there). */
const KioskFilterBar = ({ value, onChange, contracts, customers, cities, models }: Props) => {
    // the branch code is typed: wait until the typing stops before asking the server
    const [branch, setBranch] = useState(value.branchCode)
    useEffect(() => {
        const t = setTimeout(() => value.branchCode !== branch && onChange({ ...value, branchCode: branch }), 400)
        return () => clearTimeout(t)
    }, [branch, value, onChange])

    const combo = (label: string, options: Opt[], selected: Opt | null, set: (o: Opt | null) => void) => (
        <Box sx={{ flex: { xs: '1 1 11rem', md: '1 1 10rem' }, minWidth: 0 }}>
            <AutoCompleteComp label={label} options={options} selectedValue={selected} onSelectionChange={set} />
        </Box>
    )

    return (
        <ListFilters>
            {combo('مشتری', customers, value.customer, (o) => onChange({ ...value, customer: o }))}
            {combo('قرارداد', contracts, value.contract, (o) => onChange({ ...value, contract: o }))}
            {combo('شهر', cities, value.city, (o) => onChange({ ...value, city: o }))}
            {combo('مدل', models, value.model, (o) => onChange({ ...value, model: o }))}
            <Box sx={{ flex: { xs: '1 1 8rem', md: '0 1 9rem' }, minWidth: 0 }}>
                <StyledTextField id="kiosk-filter-branch" size="small" label="کد شعبه" value={branch}
                    onChange={event => setBranch(event.target.value)} />
            </Box>
            <ToggleButtonGroup size="small" exclusive aria-label="گارانتی"
                sx={{ gridColumn: 'span 2', '@container (max-width: 430px)': { gridColumn: 'auto' } }}
                value={value.hasWarranty === null ? 'all' : value.hasWarranty ? 'yes' : 'no'}
                onChange={(_, v) => v && onChange({ ...value, hasWarranty: v === 'all' ? null : v === 'yes' })}>
                <ToggleButton value="all">همه</ToggleButton>
                <ToggleButton value="yes">دارای گارانتی</ToggleButton>
                <ToggleButton value="no">بدون گارانتی</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup
                size="small"
                exclusive
                aria-label="وضعیت کیوسک"
                sx={{ flexShrink: 0, minHeight: 36 }}
                value={value.isActive === null ? 'all' : value.isActive ? 'active' : 'inactive'}
                onChange={(_, v) => v && onChange({ ...value, isActive: v === 'all' ? null : v === 'active' })}
            >
                <ToggleButton value="all">همه</ToggleButton>
                <ToggleButton value="active">فعال</ToggleButton>
                <ToggleButton value="inactive">غیرفعال</ToggleButton>
            </ToggleButtonGroup>
        </ListFilters>
    )
}

export default KioskFilterBar
