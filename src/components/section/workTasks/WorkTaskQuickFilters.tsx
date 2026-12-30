import { useDevice } from '@hooks/useDevice'
import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import { usePostQuery } from '@hooks/usePostQuery'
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
    clearTypes?: boolean
}

const OPEN_STATES = [TASK_STATE.DRAFT, TASK_STATE.NEW, TASK_STATE.ASSIGNED]


export const QUICKS: Quick[] = [
    { key: 'breakdown', label: 'خرابی و نصب', states: () => byStateIds(OPEN_STATES), types: () => byNames(['نصب', 'خرابی']) },
    { key: 'periodic', label: 'بازدید دوره‌ای', states: () => byStateIds(OPEN_STATES), types: () => byNames(['بازدید دوره']) },
    { key: 'other', label: 'سایر', states: () => byStateIds(OPEN_STATES), types: () => byNames(['سایر']) },
    { key: 'draft', label: 'پیش‌نویس', states: () => byStateIds([TASK_STATE.DRAFT]), clearTypes: true },
    { key: 'done', label: 'انجام شده', states: () => byStateIds([TASK_STATE.DONE]), clearTypes: true },
]

/** the filter that is active when the page opens: the "خرابی و نصب" button */
export const defaultQuickFilter = (base: WorkTaskFilterState): WorkTaskFilterState => {
    const q = QUICKS[0]
    return { ...base, states: q.states(), types: q.types ? q.types() : base.types }
}

const sameIds = (a: Opt[], b: Opt[]) =>
    a.length === b.length && a.every((x) => b.some((y) => y.id === x.id))

type Props = {
    value: WorkTaskFilterState
    /** the filter body of the list (without paging), so the counts follow every other filter of the page */
    countFilter: Record<string, unknown>
    onChange: (next: WorkTaskFilterState) => void
}

export const matchesQuick = (value: WorkTaskFilterState, q: Quick) =>
    sameIds(value.states, q.states()) && sameIds(value.types, q.types?.() ?? [])

const WorkTaskQuickFilters = ({ value, countFilter, onChange }: Props) => {
    const { isMobile } = useDevice()
    const active = isMobile ? 'confirmMobile' : 'main'
    const inactive = isMobile ? 'cancelMobile' : 'cancel'
    // one request for all the buttons; it runs again when any other filter changes
    const body = {
        filter: countFilter,
        groups: QUICKS.map((q) => ({
            key: q.key,
            states: q.states().map((s) => s.id),
            types: q.types ? q.types().map((t) => t.id) : [],
        })),
    }
    const counts = usePostQuery<Record<string, number>>('api/WorkTask/QuickCounts', 'worktask-quick-counts', body)
    const numbers = counts.data?.value

    const isActive = (q: Quick) => matchesQuick(value, q)

    const apply = (q: Quick) => {
        if (isActive(q)) {
            onChange({ ...value, states: [], types: q.types ? [] : value.types })
            return
        }
        onChange({ ...value, states: q.states(), types: q.types ? q.types() : q.clearTypes ? [] : value.types })
    }

    return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: '1 1 auto', minWidth: 0, overflowX: 'auto', py: 0.5, '&::-webkit-scrollbar': { display: 'none' } }}>
            {QUICKS.map((q) => {
                const n = numbers?.[q.key]
                return (
                    <Button
                        key={q.key}
                        aria-pressed={isActive(q)} variant={isActive(q) ? active : inactive}
                        onClick={() => apply(q)}
                        sx={{ whiteSpace: 'nowrap', flex: '0 0 auto', px: 1.5, py: 0 }}
                    >
                        {q.label}
                        {n !== undefined && (
                            <Box
                                component="span"
                                sx={{
                                    ml: 1, minWidth: 22, px: 0.75, borderRadius: 999, fontSize: 12, lineHeight: '20px',
                                    bgcolor: 'action.selected',
                                }}
                            >
                                {n.toLocaleString('fa-IR')}
                            </Box>
                        )}
                    </Button>
                )
            })}
        </Box>
    )
}

export default WorkTaskQuickFilters
