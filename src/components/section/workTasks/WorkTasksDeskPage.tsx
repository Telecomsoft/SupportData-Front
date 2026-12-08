import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from '@tanstack/react-router'
import {
    Alert, alpha, Box, Button, LinearProgress, Paper, Skeleton, Stack, Typography,
} from '@mui/material'
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline'
import PersonOffOutlinedIcon from '@mui/icons-material/PersonOffOutlined'
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded'
import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded'
import HelpdeskDrafts, { type BankDraft } from '@components/section/workTasks/HelpdeskDrafts'
import { DRAFT_TEXT } from '@src/data/type/helpdeskDraft'
import { useWorkTaskCatalog } from '@components/section/workTasks/WorkTaskDetailsForm'
import WorkTaskBulkBar from '@components/section/workTasks/WorkTaskBulkBar'
import WorkTaskDeskRow, { type WorkTaskDeskTask } from '@components/section/workTasks/WorkTaskDeskRow'
import { BranchKiosksContext } from '@components/section/workTasks/KioskSearchField'
import GeneralDialog from '@components/general/GeneralDialog'
import { assigneePayload, type TaskAssignee } from '@src/data/type/workTaskAssignment'
import { canAssignWorkTask, useWorkTaskTransitions } from '@hooks/useWorkTaskTransitions'
import { useWorkTaskLookups } from '@hooks/useWorkTaskLookups'
import { useWorkTaskPdf } from '@hooks/useWorkTaskPdf'
import { usePostQuery } from '@hooks/usePostQuery'
import { useDevice } from '@hooks/useDevice'
import { useAccessCheck } from '@utility/accessCheck'
import { useUserScope } from '@hooks/useUserScope'
import { buildWorkTaskCreateForm } from '@src/data/dialogArrays/workTaskForm'
import { TASK_STATE, TASK_TYPES } from '@src/data/type/lookups'
import {
    WORK_TASK_DESK_TEXT as text,
    type WorkTaskDeskLane as Lane,
    type WorkTaskDeskSearch,
} from '@src/data/type/workTaskDesk'
import { buildPayload } from '@utility/buildPayload'
import { num } from '@components/section/statements/statementFormat'
import { sizeConverter } from '@utility/sizeConverter'
import type { snackbarOpenType } from '@type/snackbarOpen'

const PAGE_SIZE = 12
const REFRESH_INTERVAL = 60_000
const OPEN_STATES = [TASK_STATE.DRAFT, TASK_STATE.NEW, TASK_STATE.ASSIGNED]
const ACTION_STATES = [...OPEN_STATES, TASK_STATE.DONE]
const LIVE = { refetchInterval: REFRESH_INTERVAL }

const CARD_GRID = 'repeat(auto-fill, minmax(275px, 1fr))'

// موبایل: layout بالا ۱۱۲px و پایین ۱۶۰px padding دارد. صفحه تا ۸۸px بالای پایین ادامه پیدا می‌کند
// (۶۰px BottomNav + ۲۸px فاصله) = ۱۱۲ + ۸۸
const MOBILE_CONTENT_OFFSET = 200

type WorkTaskPage = { items: WorkTaskDeskTask[]; total: number }
type WorkTaskFilterBody = {
    states: number[]
    overdueOnly?: boolean
    index: number
    number: number
}

const queueBody = (states: number[], number = 1): WorkTaskFilterBody => ({
    states,
    index: 0,
    number,
})

const MetricCard = ({
    label, hint, value, icon, tone, selected, onClick, compact,
}: {
    label: string
    hint: string
    value: number | null
    icon: React.ReactNode
    tone: 'primary' | 'error' | 'warning' | 'success'
    selected: boolean
    onClick: () => void
    compact?: boolean
}) => (
    <Paper
        component="button"
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        elevation={0}
        sx={(theme) => {
            const mainColor = theme.palette[tone].main
            return {
                p: compact ? 0.7 : { xs: 0.85, sm: 1 },
                minWidth: 0,
                width: '100%',
                textAlign: 'start',
                color: 'text.primary',
                bgcolor: selected ? alpha(mainColor, 0.06) : 'background.paper',
                border: '1px solid',
                borderColor: selected ? alpha(mainColor, 0.45) : alpha(theme.palette.divider, 0.6),
                borderRadius: compact ? 2.25 : 2.75,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: compact ? 0.75 : 1.05,
                boxShadow: selected
                    ? `0 6px 14px -4px ${alpha(mainColor, 0.14)}`
                    : '0 2px 6px -2px rgba(15, 23, 42, 0.025)',
                transition: 'all .18s cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': {
                    transform: 'translateY(-1px)',
                    borderColor: alpha(mainColor, 0.5),
                    boxShadow: `0 6px 16px -4px ${alpha(mainColor, 0.12)}`,
                },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
            }
        }}
    >
        <Box sx={(theme) => {
            const mainColor = theme.palette[tone].main
            return {
                display: 'grid',
                placeItems: 'center',
                width: compact ? 26 : 32,
                height: compact ? 26 : 32,
                flexShrink: 0,
                borderRadius: compact ? 1.5 : 2,
                color: selected ? '#fff' : mainColor,
                bgcolor: selected ? mainColor : alpha(mainColor, 0.1),
                transition: 'all .18s ease',
                '& .MuiSvgIcon-root': { fontSize: compact ? 14 : 16.5 },
            }
        }}>
            {icon}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography noWrap color="text.secondary" sx={{ fontSize: compact ? 10.5 : 11, fontWeight: 600, lineHeight: 1.25 }}>
                {label}
            </Typography>
            <Typography sx={{ fontSize: compact ? 15 : 17, fontWeight: 800, lineHeight: 1.15, my: 0, fontVariantNumeric: 'tabular-nums' }}>
                {value === null ? '—' : num(value)}
            </Typography>
            <Typography noWrap color="text.disabled" sx={{ fontSize: compact ? 9.5 : 10, lineHeight: 1.25 }}>
                {hint}
            </Typography>
        </Box>
    </Paper>
)

const PageSkeleton = () => (
    <Box sx={{ display: 'grid', gridTemplateColumns: CARD_GRID, gap: 1.15, p: { xs: 1.25, sm: 1.75 } }}>
        {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} variant="rounded" height={124} sx={{ borderRadius: 3 }} />
        ))}
    </Box>
)

export default function WorkTasksDeskPage({
    snackbarOpen, search, onSearchChange,
}: {
    snackbarOpen: snackbarOpenType
    search: WorkTaskDeskSearch
    onSearchChange: (patch: Partial<WorkTaskDeskSearch>, replace?: boolean) => void
}) {
    const { isCustomer, isContractor } = useUserScope()
    const { canPerform } = useAccessCheck()
    const { isMobile } = useDevice()
    const lookups = useWorkTaskLookups()
    const stateRules = useWorkTaskTransitions()
    const { print: printTask, printingID, printMany, printingMany } = useWorkTaskPdf(snackbarOpen)
    const [selectedIDs, setSelectedIDs] = useState<number[]>([])
    const [showDrafts, setShowDrafts] = useState(false)
    const [draftVersion, setDraftVersion] = useState(0)
    const [draft, setDraft] = useState<BankDraft | null>(null)
    const [adding, setAdding] = useState(false)
    const catalog = useWorkTaskCatalog(adding)
    const bulkBarRef = useRef<HTMLDivElement>(null)

    const updateSearch = useCallback((patch: Partial<WorkTaskDeskSearch>, replace = true) => {
        setSelectedIDs([])
        onSearchChange(patch, replace)
    }, [onSearchChange])

    const openCount = usePostQuery<WorkTaskPage>('api/WorkTask/ListWorkTasks', 'desk-action-count', queueBody(ACTION_STATES), LIVE)
    const overdueCount = usePostQuery<WorkTaskPage>(
        'api/WorkTask/ListWorkTasks', 'desk-overdue-count', { ...queueBody(OPEN_STATES), overdueOnly: true }, LIVE,
    )
    const unassignedCount = usePostQuery<WorkTaskPage>('api/WorkTask/ListWorkTasks', 'desk-unassigned-count', queueBody([TASK_STATE.NEW]), LIVE)
    const approvalCount = usePostQuery<WorkTaskPage>('api/WorkTask/ListWorkTasks', 'desk-approval-count', queueBody([TASK_STATE.DONE]), LIVE)

    const body = useMemo<WorkTaskFilterBody>(() => {
        const baseStates: Record<Lane, number[]> = {
            all: ACTION_STATES,
            overdue: OPEN_STATES,
            unassigned: [TASK_STATE.NEW],
            approval: [TASK_STATE.DONE],
        }
        return {
            states: baseStates[search.lane],
            ...(search.lane === 'overdue' ? { overdueOnly: true } : {}),
            index: (search.page - 1) * PAGE_SIZE,
            number: PAGE_SIZE,
        }
    }, [search.lane, search.page])

    const tasks = usePostQuery<WorkTaskPage>('api/WorkTask/ListWorkTasks', 'desk-worktasks', body, LIVE)
    const canSeeBankDesk = canPerform(201) && canPerform(111) && !isCustomer && !isContractor
    const canPrint = canPerform(115)
    const createForm = useMemo(
        () => buildWorkTaskCreateForm({ isMobile, isCustomer: false, canAssign: canAssignWorkTask(TASK_STATE.NEW, stateRules, canPerform), isBankRequest: true }),
        [isMobile, canPerform, stateRules],
    )
    const items = useMemo(() => tasks.data?.value?.items ?? [], [tasks.data?.value?.items])
    const total = tasks.data?.value?.total ?? 0
    const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))
    const page = tasks.data && !tasks.isPlaceholderData ? Math.min(search.page, pageCount) : search.page

    useEffect(() => {
        if (tasks.data && !tasks.isPlaceholderData && page !== search.page) updateSearch({ page })
    }, [page, search.page, tasks.data, tasks.isPlaceholderData, updateSearch])

    const queryError = tasks.isError || Boolean(tasks.data?.error)
    const errorMessage = tasks.data?.errorMessage ?? tasks.error?.message ?? text.listError
    const selectedTasks = items.filter((task) => selectedIDs.includes(task.id))

    const laneTitle: Record<Lane, string> = {
        all: text.allQueue,
        overdue: text.overdueQueue,
        unassigned: text.unassignedQueue,
        approval: text.approvalQueue,
    }

    const refresh = () => {
        void Promise.all([
            openCount.refetch(),
            overdueCount.refetch(),
            unassignedCount.refetch(),
            approvalCount.refetch(),
            tasks.refetch(),
        ])
    }
    const changeLane = (next: Lane) => updateSearch({ lane: next, page: 1 })
    const toggleSelected = (id: number) => {
        setSelectedIDs((selected) => selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])
    }
    const selectForAssignment = (id: number) => {
        setSelectedIDs([id])
        window.requestAnimationFrame(() => bulkBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
    }
    const openTask = (id: number) => window.open(`/workTaskDetail/${id}`, '_blank', 'noopener')
    const laneMetricCount = (query: typeof openCount) => {
        if (query.isError || query.data?.error) return null
        return query.data?.value?.total ?? null
    }
    const sortedItems = useMemo(() => {
        const sorted = [...items]
        if (search.sort === 'state') sorted.sort((a, b) => a.state - b.state || a.id - b.id)
        if (search.sort === 'deadline') sorted.sort((a, b) => {
            if (!a.dueAt) return 1
            if (!b.dueAt) return -1
            return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
        })
        if (search.sort === 'newest') sorted.sort((a, b) => {
            const reportedDelta = new Date(b.reportedAt ?? 0).getTime() - new Date(a.reportedAt ?? 0).getTime()
            return reportedDelta || b.id - a.id
        })
        return sorted
    }, [items, search.sort])

    const updatedAt = tasks.dataUpdatedAt
        ? new Date(tasks.dataUpdatedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
        : '—'

    const handleListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Escape' && selectedIDs.length > 0) {
            setSelectedIDs([])
            event.preventDefault()
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a' && event.target === event.currentTarget) {
            setSelectedIDs(items.map((item) => item.id))
            event.preventDefault()
        }
    }

    return (
        <Box
            dir="rtl"
            sx={{
                width: '100%',
                maxWidth: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                height: isMobile ? `calc(100dvh - ${MOBILE_CONTENT_OFFSET}px)` : 'calc(100dvh - 100px)',
                // موبایل: کل صفحه اسکرول می‌خورد (layout والد اسکرول ندارد، پس خود این Box اسکرول‌کننده است)
                // دسکتاپ: صفحه ثابت است و فقط لیست کارت‌ها اسکرول می‌شود
                overflowY: isMobile ? 'auto' : 'visible',
                overflowX: 'hidden',
                overscrollBehavior: 'contain',
                // layout موبایل خودش px: 2 می‌دهد، پس اینجا دوباره padding نمی‌گذاریم
                pt: isMobile ? 0.25 : { xs: 1.25, sm: 2 },
                pb: isMobile ? 1 : { xs: 1.25, sm: 2 },
                px: isMobile ? 0 : { xs: 1.25, sm: 2, lg: 3 },
            }}
        >
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 1560,
                    mx: 'auto',
                    // موبایل: ارتفاع از محتوا می‌آید (auto)؛ دسکتاپ: فضای باقی‌مانده را پر می‌کند
                    flex: isMobile ? 'none' : 1,
                    minHeight: isMobile ? 'auto' : 0,
                    display: 'flex',
                    flexDirection: 'column',
                }}
            >
                {/* هدر: موبایل = عنوان و دکمه در یک ردیف، توضیح زیرش */}
                <Stack
                    direction={isMobile ? 'row' : { xs: 'column', sm: 'row' }}
                    flexWrap={isMobile ? 'wrap' : 'nowrap'}
                    justifyContent="space-between"
                    alignItems={isMobile ? 'center' : { xs: 'flex-start', sm: 'center' }}
                    columnGap={1}
                    rowGap={isMobile ? 0.15 : 1}
                    sx={{ mb: isMobile ? 1 : 1.5, px: isMobile ? 0.25 : 0.5, flexShrink: 0 }}
                >
                    {/* در موبایل Box «contents» است تا عنوان، دکمه و توضیح مستقیم در ردیف flex بچینند */}
                    <Box sx={{ display: isMobile ? 'contents' : 'block' }}>
                        <Typography
                            sx={{
                                fontSize: isMobile ? 14 : 19,
                                fontWeight: 800,
                                letterSpacing: '-0.01em',
                                lineHeight: 1.3,
                                order: isMobile ? 1 : 0,
                                flex: isMobile ? '1 1 auto' : undefined,
                                minWidth: 0,
                            }}
                        >
                            {text.title}
                        </Typography>
                        <Typography
                            color="text.secondary"
                            sx={{
                                fontSize: isMobile ? 10.5 : 12,
                                mt: isMobile ? 0 : 0.15,
                                lineHeight: 1.4,
                                order: isMobile ? 3 : 0,
                                flexBasis: isMobile ? '100%' : undefined,
                            }}
                        >
                            {text.subtitle}
                        </Typography>
                    </Box>

                    <Button
                        component={Link}
                        to="/workTasksList"
                        variant="outlined"
                        size="small"
                        endIcon={<ArrowBackIosNewRoundedIcon sx={{ fontSize: `${isMobile ? 10 : 12}px !important` }} />}
                        sx={{
                            order: isMobile ? 2 : 0,
                            flexShrink: 0,
                            borderRadius: 999,
                            px: isMobile ? 1.1 : 1.75,
                            py: isMobile ? 0.2 : 0.5,
                            minHeight: isMobile ? 24 : undefined,
                            fontSize: isMobile ? 10.5 : 11.5,
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            bgcolor: 'background.paper',
                            borderColor: 'divider',
                            color: 'text.primary',
                            boxShadow: '0 2px 6px rgba(15,23,42,0.03)',
                            '&:hover': { bgcolor: 'action.hover', borderColor: 'text.disabled' },
                        }}
                    >
                        {text.fullManagement}
                    </Button>
                </Stack>

                {canSeeBankDesk && (
                    <Box sx={{ mb: isMobile ? 0.9 : 1.25, flexShrink: 0 }}>
                        <HelpdeskDrafts
                            show={showDrafts}
                            setShow={setShowDrafts}
                            version={draftVersion}
                            loadOnMount
                            compact
                            review={(selectedDraft) => {
                                setDraft(selectedDraft)
                                setAdding(true)
                            }}
                        />
                    </Box>
                )}

                {/* کارت‌های آماری جمع‌وجور */}
                <Box
                    aria-label={text.title}
                    sx={{
                        display: 'grid',
                        gap: isMobile ? 0.75 : 1,
                        mb: isMobile ? 1 : 1.5,
                        flexShrink: 0,
                        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
                    }}
                >
                    <MetricCard
                        compact={isMobile}
                        label={text.totalActionable}
                        hint={text.totalHint}
                        value={laneMetricCount(openCount)}
                        icon={<AssignmentOutlinedIcon />}
                        tone="primary"
                        selected={search.lane === 'all'}
                        onClick={() => changeLane('all')}
                    />
                    <MetricCard
                        compact={isMobile}
                        label={text.overdue}
                        hint={text.overdueHint}
                        value={laneMetricCount(overdueCount)}
                        icon={<WarningAmberRoundedIcon />}
                        tone="error"
                        selected={search.lane === 'overdue'}
                        onClick={() => changeLane('overdue')}
                    />
                    <MetricCard
                        compact={isMobile}
                        label={text.unassigned}
                        hint={text.unassignedHint}
                        value={laneMetricCount(unassignedCount)}
                        icon={<PersonOffOutlinedIcon />}
                        tone="warning"
                        selected={search.lane === 'unassigned'}
                        onClick={() => changeLane('unassigned')}
                    />
                    <MetricCard
                        compact={isMobile}
                        label={text.readyApproval}
                        hint={text.readyApprovalHint}
                        value={laneMetricCount(approvalCount)}
                        icon={<CheckCircleOutlineIcon />}
                        tone="success"
                        selected={search.lane === 'approval'}
                        onClick={() => changeLane('approval')}
                    />
                </Box>

                {/* کانتینر اصلی صف کارها: ارتفاعش خودکار است (موبایل: با محتوا بزرگ می‌شود) */}
                <Paper
                    component="section"
                    aria-labelledby="work-task-queue-title"
                    elevation={0}
                    sx={(theme) => ({
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 'none',
                        height: 'auto',
                        minHeight: 'auto',
                        border: '1px solid',
                        borderColor: alpha(theme.palette.divider, 0.55),
                        borderRadius: isMobile ? 3 : 3.5,
                        bgcolor: theme.palette.mode === 'dark' ? alpha(theme.palette.background.paper, 0.75) : alpha('#FFFFFF', 0.85),
                        backdropFilter: 'blur(12px)',
                        boxShadow: '0 8px 32px -4px rgba(15, 23, 42, 0.04)',
                        // دسکتاپ: گوشه‌های باکس لیست را گرد می‌برد؛ موبایل: محتوا آزاد است
                        overflow: isMobile ? 'visible' : 'hidden',
                    })}
                >
                    <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={1}
                        sx={{
                            px: isMobile ? 1.25 : { xs: 1.5, sm: 2 },
                            pt: isMobile ? 1 : 1.4,
                            pb: isMobile ? 0.6 : 1,
                            flexShrink: 0,
                        }}
                    >
                        <Box sx={{ minWidth: 0 }}>
                            <Typography
                                id="work-task-queue-title"
                                component="h2"
                                sx={{ fontSize: isMobile ? 13.5 : 15, fontWeight: 800, lineHeight: 1.3 }}
                            >
                                {laneTitle[search.lane]}
                            </Typography>
                            <Typography color="text.secondary" sx={{ fontSize: isMobile ? 9.5 : 10.5, mt: 0.1, lineHeight: 1.35 }}>
                                {text.showing} {num(Math.min(total, (search.page - 1) * PAGE_SIZE + 1))}–{num(Math.min(total, search.page * PAGE_SIZE))} {text.of} {num(total)} · {text.refreshedAt}: {updatedAt}
                                {!isMobile && <> · {text.autoRefresh}</>}
                            </Typography>
                        </Box>
                        {tasks.isFetching && <LinearProgress aria-label={text.refresh} sx={{ width: 52, height: 3.5, borderRadius: 99, flexShrink: 0 }} />}
                    </Stack>

                    {selectedTasks.length > 0 && (
                        <Box ref={bulkBarRef} sx={{ px: isMobile ? 1.25 : { xs: 1.5, sm: 2 }, mb: 1, flexShrink: 0 }}>
                            <WorkTaskBulkBar
                                tasks={selectedTasks}
                                technicians={lookups.options.assignedToID}
                                contractors={lookups.options.contractorID}
                                snackbarOpen={snackbarOpen}
                                onDone={() => { setSelectedIDs([]); refresh() }}
                                clearSelection={() => setSelectedIDs([])}
                                onPrint={canPrint ? printMany : undefined}
                                printing={printingMany}
                            />
                        </Box>
                    )}

                    {/* ناحیه کارت‌ها: دسکتاپ = اسکرول اختصاصی، موبایل = بدون اسکرول (کل صفحه اسکرول می‌شود) */}
                    <Box
                        role="region"
                        tabIndex={0}
                        aria-label={laneTitle[search.lane]}
                        onKeyDown={handleListKeyDown}
                        sx={(theme) => ({
                            flex: isMobile ? 'none' : 1,
                            minHeight: isMobile ? 'auto' : 0,
                            maxHeight: isMobile ? 'none' : { xs: '56vh', sm: '60vh', lg: 'calc(100dvh - 320px)' },
                            overflowY: isMobile ? 'visible' : 'auto',
                            overscrollBehavior: 'contain',
                            px: isMobile ? 1 : { xs: 1.25, sm: 2 },
                            py: 0.5,
                            pb: isMobile ? 1 : 1.5,
                            outline: 'none',
                            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
                            '&::-webkit-scrollbar': { width: 6 },
                            '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
                            '&::-webkit-scrollbar-thumb': {
                                bgcolor: alpha(theme.palette.text.disabled, 0.35),
                                borderRadius: 999,
                                '&:hover': { bgcolor: alpha(theme.palette.text.disabled, 0.55) },
                            },
                        })}
                    >
                        {queryError ? (
                            <Alert
                                severity="error"
                                icon={<ErrorOutlineIcon fontSize="small" />}
                                action={<Button color="inherit" size="small" onClick={refresh} sx={{ borderRadius: 99 }}>{text.retry}</Button>}
                                sx={{ my: 1.5, borderRadius: 2.5, fontSize: 12 }}
                            >
                                {errorMessage}
                            </Alert>
                        ) : tasks.isLoading ? (
                            <PageSkeleton />
                        ) : items.length === 0 ? (
                            <Stack alignItems="center" gap={0.75} sx={{ py: isMobile ? 3 : 5, px: 2 }}>
                                <Box sx={(theme) => ({
                                    width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center',
                                    bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main',
                                })}>
                                    <CheckCircleOutlineIcon sx={{ fontSize: 24 }} />
                                </Box>
                                <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>{text.emptyTitle}</Typography>
                                <Typography color="text.secondary" sx={{ fontSize: 11.5 }}>{text.emptyDescription}</Typography>
                            </Stack>
                        ) : (
                            <Box sx={{ display: 'grid', gridTemplateColumns: CARD_GRID, gap: isMobile ? 0.85 : 1.15 }}>
                                {sortedItems.map((task) => (
                                    <WorkTaskDeskRow
                                        key={task.id}
                                        task={task}
                                        selected={selectedIDs.includes(task.id)}
                                        snackbarOpen={snackbarOpen}
                                        printing={printingID === task.id}
                                        onToggle={toggleSelected}
                                        onOpen={openTask}
                                        onAssign={selectForAssignment}
                                        onPrint={canPrint ? printTask : undefined}
                                        onStepDone={refresh}
                                    />
                                ))}
                            </Box>
                        )}
                    </Box>

                    {/* فوتر صفحه‌بندی ثابت در پایین باکس */}
                    {/* <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={1}
                        sx={(theme) => ({
                            flexShrink: 0,
                            px: { xs: 1.5, sm: 2 },
                            py: 1,
                            borderTop: '1px solid',
                            borderColor: alpha(theme.palette.divider, 0.5),
                            bgcolor: alpha(theme.palette.background.paper, 0.6),
                        })}
                    >
                        <Typography color="text.secondary" sx={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                            {text.showing} {num(Math.min(total, (search.page - 1) * PAGE_SIZE + 1))}–{num(Math.min(total, search.page * PAGE_SIZE))} {text.of} {num(total)}
                        </Typography>
                        <Stack direction="row" alignItems="center" gap={0.75}>
                            <Button
                                size="small"
                                variant="outlined"
                                disabled={page <= 1 || tasks.isFetching}
                                onClick={() => updateSearch({ page: page - 1 }, false)}
                                sx={{ fontSize: 11, py: 0.25, px: 1.25, minHeight: 26, borderRadius: 999, borderColor: 'divider' }}
                            >
                                {text.previousPage}
                            </Button>
                            <Typography sx={{ fontSize: 11, fontWeight: 600, px: 0.5 }}>
                                {text.page} {num(page)} {text.of} {num(pageCount)}
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                disabled={page >= pageCount || tasks.isFetching}
                                onClick={() => updateSearch({ page: page + 1 }, false)}
                                sx={{ fontSize: 11, py: 0.25, px: 1.25, minHeight: 26, borderRadius: 999, borderColor: 'divider' }}
                            >
                                {text.nextPage}
                            </Button>
                        </Stack>
                    </Stack> */}
                </Paper>

                {adding && draft && (
                    <BranchKiosksContext.Provider value={draft.kiosks}>
                        <GeneralDialog
                            open="add"
                            title={DRAFT_TEXT.reviewRequest(draft.ticketCode)}
                            width={sizeConverter(680, 'width')}
                            close={() => {
                                setAdding(false)
                                setShowDrafts(true)
                                setDraft(null)
                            }}
                            array={createForm}
                            createEndpoint={`api/WorkTask/AddWorkTask?helpdeskDraftId=${draft.id}`}
                            autoCompleteOption={{
                                workTaskType: TASK_TYPES,
                                errorIDs: (catalog.data?.value?.errors ?? []).map(e => ({ id: e.id, name: `${e.code} — ${e.title ?? ''}` })),
                                customerID: lookups.options.customerID,
                                assignment: lookups.options.assignedToID,
                            }}
                            addDefaultValue={{
                                ...(draft.kiosks?.length === 1 ? { kiosk: draft.kiosks[0] } : {}),
                                reportedIssue: draft.reportedIssue,
                                description: draft.description,
                                reportedAt: draft.reportedAt,
                                workTaskType: TASK_TYPES.find((option) => option.id === 1002),
                            }}
                            sendFinalData
                            apiValueGetter={(data: Record<string, unknown>) => {
                                const payload: Record<string, unknown> = buildPayload(createForm, data, {})
                                delete payload.kiosk
                                const kiosk = data.kiosk
                                if (typeof kiosk === 'object' && kiosk !== null && 'id' in kiosk && kiosk.id) {
                                    payload.kioskID = kiosk.id
                                }
                                if (!payload.reportedAt) delete payload.reportedAt
                                const { assignment, ...fields } = payload
                                return { ...fields, ...assigneePayload(assignment as TaskAssignee) }
                            }}
                            wrapperFunc={(created) => {
                                setAdding(false)
                                setDraft(null)
                                setDraftVersion((version) => version + 1)
                                refresh()
                                if (created?.id) openTask(created.id)
                            }}
                            snackbarOpen={snackbarOpen}
                        />
                    </BranchKiosksContext.Provider>
                )}
            </Box>
        </Box>
    )
}