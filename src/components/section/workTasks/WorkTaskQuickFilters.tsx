import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import { TASK_STATE, TASK_STATES, TASK_TYPES } from '@src/data/type/lookups'
import type { WorkTaskFilterState } from './WorkTaskFilterBar'

type Opt = { id: number; name: string }

const normalize = (s: string) => (s ?? '').replace(/[يی]/g, 'ی').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim()
const byNames = (names: string[]): Opt[] =>
    TASK_TYPES.filter((t) => names.some((n) => normalize(t.name).includes(normalize(n))))
const byStateIds = (ids: number[]): Opt[] => TASK_STATES.filter((s) => ids.includes(s.id))

type Quick = {
    key: string
    label: string
    states: () => Opt[]
    types?: () => Opt[]
    clearTypes?: boolean // یعنی نوع باید خالی شود
}
const OPEN_STATES = [TASK_STATE.DRAFT, TASK_STATE.NEW, TASK_STATE.ASSIGNED]

const QUICKS: Quick[] = [
    { key: 'breakdown', label: 'خرابی و نصب', states: () => byStateIds(OPEN_STATES), types: () => byNames(['نصب', 'خرابی']) },
    { key: 'periodic', label: 'بازدید دوره‌ای', states: () => byStateIds(OPEN_STATES), types: () => byNames(['بازدید دوره']) },
    { key: 'other', label: 'سایر', states: () => byStateIds(OPEN_STATES), types: () => byNames(['سایر']) },
    { key: 'done', label: 'انجام شده', states: () => byStateIds([TASK_STATE.DONE]), clearTypes: true },
]

const sameIds = (a: Opt[], b: Opt[]) =>
    a.length === b.length && a.every((x) => b.some((y) => y.id === x.id))

type Props = {
    value: WorkTaskFilterState
    onChange: (next: WorkTaskFilterState) => void
}

const WorkTaskQuickFilters = ({ value, onChange }: Props) => {
    const isActive = (q: Quick) =>
        sameIds(value.states, q.states()) &&
        (q.types ? sameIds(value.types, q.types()) : q.clearTypes ? value.types.length === 0 : true)

    const apply = (q: Quick) => {
        if (isActive(q)) {
            // کلیک دوباره = برداشتن فیلتر سریع
            onChange({ ...value, states: [], types: q.types ? [] : value.types })
            return
        }
        onChange({
            ...value,
            states: q.states(),
            types: q.types ? q.types() : q.clearTypes ? [] : value.types,
        })
    }

    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                flex: 1,
                minWidth: 0,
                overflowX: 'auto',
                py: 0.5,
                '&::-webkit-scrollbar': { display: 'none' },
            }}
        >
            {QUICKS.map((q) => (
                <Button
                    key={q.key}
                    size="small"
                    variant={isActive(q) ? 'contained' : 'outlined'}
                    onClick={() => apply(q)}
                    sx={{ whiteSpace: 'nowrap', flexShrink: 0, borderRadius: 999, px: 2, minHeight: 36 }}
                >
                    {q.label}
                </Button>
            ))}
        </Box>
    )
}

export default WorkTaskQuickFilters