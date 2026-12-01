/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Alert, Box, Button, IconButton, Paper, Skeleton, Tooltip, Typography, useTheme } from '@mui/material'
import Grid from '@mui/material/Grid2'
import AssignmentIcon from '@mui/icons-material/AssignmentOutlined'
import WarningIcon from '@mui/icons-material/WarningAmberRounded'
import CheckIcon from '@mui/icons-material/CheckCircleOutline'
import TimerIcon from '@mui/icons-material/TimerOutlined'
import VerifiedIcon from '@mui/icons-material/VerifiedUserOutlined'
import EventBusyIcon from '@mui/icons-material/EventBusyOutlined'
import SwapIcon from '@mui/icons-material/SwapHorizOutlined'
import BuildIcon from '@mui/icons-material/BuildOutlined'
import RefreshIcon from '@mui/icons-material/Refresh'
import RankBars, { RankItem as Item } from '@components/general/RankBars'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import { useGetData } from '@hooks/useGetData'
import { useDevice } from '@hooks/useDevice'
import { useUserScope } from '@hooks/useUserScope'
import { useAccessCheck } from '@utility/accessCheck'
import { num } from '@components/section/statements/statementFormat'
import { TASK_STATES, TASK_STATE_COLOR } from '@src/data/type/lookups'

type Dict = Record<string, string>
type Tone = 'primary' | 'error' | 'warning' | 'success' | 'info'

/**
 * Page container. On phones the page is its own scroll area that fills the space between the app header
 * and the bottom navigation, so the last cards are never hidden behind the navigation and can be scrolled to.
 * The two CSS variables are the same ones the bank-draft sheets use; the numbers are the fallbacks
 * (top bar + page title, bottom navigation). Set the variables once in the layout, or adjust them here.
 */
const pageSx = (isMobile: boolean) => ({
    width: '100%',
    boxSizing: 'border-box',
    p: { xs: 1.5, md: 3 },
    pb: { xs: 3, md: 10 },
    ...(isMobile ? {
        height: 'calc(100dvh - var(--app-top-offset, 96px) - var(--app-bottom-offset, 57px))',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        WebkitOverflowScrolling: 'touch',
    } : {}),
}) as const

/** One number on the page. A click opens the list it counts (when the user may open it). */
const StatCard = ({ label, value, hint, icon, tone = 'primary', to }: { label: string; value: string; hint?: string; icon: ReactNode; tone?: Tone; to?: string }) => {
    const navigate = useNavigate()
    return (
        <Paper
            elevation={0}
            onClick={to ? () => navigate({ to }) : undefined}
            sx={(t) => ({
                p: { xs: 1.25, sm: 2 },
                height: '100%',
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 1, sm: 2 },
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'divider',
                cursor: to ? 'pointer' : 'default',
                transition: 'box-shadow .15s, border-color .15s',
                '&:hover': to ? { borderColor: t.palette[tone].main, boxShadow: `0 2px 10px ${t.palette[tone].main}22` } : undefined,
            })}
        >
            <Box
                sx={(t) => ({
                    width: { xs: 36, sm: 46 }, height: { xs: 36, sm: 46 }, flexShrink: 0, borderRadius: '50%', display: 'grid', placeItems: 'center',
                    color: t.palette[tone].main, bgcolor: `${t.palette[tone].main}18`,
                    '& svg': { fontSize: { xs: 20, sm: 24 } },
                })}
            >
                {icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.4, fontSize: { xs: '0.72rem', sm: '0.875rem' } }}>{label}</Typography>
                <Typography
                    variant="h5"
                    fontWeight={700}
                    sx={{ lineHeight: 1.3, fontSize: { xs: '1.05rem', sm: '1.5rem' }, color: tone === 'primary' ? 'text.primary' : `${tone}.main` }}
                >{value}</Typography>
                {hint && <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>{hint}</Typography>}
            </Box>
        </Paper>
    )
}

const SkeletonPage = ({ isMobile }: { isMobile: boolean }) => (
    <Box sx={pageSx(isMobile)}>
        <Skeleton width={140} height={36} sx={{ mb: 2 }} />
        <Grid container spacing={{ xs: 1.25, md: 2 }} sx={{ mb: 2 }}>
            {Array.from({ length: 4 }).map((_, i) => <Grid key={i} size={{ xs: 6, lg: 3 }}><Skeleton variant="rounded" height={isMobile ? 68 : 92} /></Grid>)}
        </Grid>
        <Grid container spacing={{ xs: 1.25, md: 2 }}>
            {Array.from({ length: 2 }).map((_, i) => <Grid key={i} size={{ xs: 12, md: 6 }}><Skeleton variant="rounded" height={isMobile ? 200 : 260} /></Grid>)}
        </Grid>
    </Box>
)

/**
 * The home dashboard (GET api/Report/Dashboard): open tasks by state and technician, overdue tasks, the average time to finish,
 * the most picked errors, warranty counts, pending part movements and open repairs. A customer user gets their own
 * numbers only (and no errors, parts or repairs), so those cards are not shown to them.
 */
const DashboardPage = () => {
    const theme = useTheme()
    const { isMobile } = useDevice()
    const { isCustomer } = useUserScope()
    const { accessCheck } = useAccessCheck()
    const dashboard = useGetData<any>('api/Report/Dashboard', 'rp-dashboard')
    // the state names come from the server (shared cache key with the work task screens); the built-in list is the fallback
    const enums = useGetData<{ states?: Dict }>('api/WorkTask/Lookups', 'wt-enums')

    if (dashboard.isLoading) return <SkeletonPage isMobile={isMobile} />
    const d = dashboard.data?.value
    if (!d) {
        return (
            <Alert severity="error" sx={{ m: { xs: 1.5, md: 3 } }} action={<Button color="inherit" size="small" onClick={() => dashboard.refetch()}>تلاش دوباره</Button>}>
                {dashboard.data?.errorMessage ?? 'دریافت داشبورد انجام نشد'}
            </Alert>
        )
    }

    const stateName = (id: number) =>
        enums.data?.value?.states?.[String(id)] ?? TASK_STATES.find((s) => s.id === id)?.name ?? String(id)
    const stateColor = (id: number) => {
        const c = TASK_STATE_COLOR[id]
        return c && c !== 'default' ? (theme.palette as any)[c]?.main : theme.palette.grey[500]
    }
    const byState: Item[] = Object.entries(d.openTasksByState ?? {})
        .map(([id, count]) => ({ name: stateName(Number(id)), count: count as number, color: stateColor(Number(id)) }))
        .sort((a, b) => b.count - a.count)
    const openTotal = byState.reduce((a, s) => a + s.count, 0)
    // a technician called "." (or empty) is how the old data marks "nobody in particular"
    const byTech: Item[] = (d.openTasksByTechnician ?? []).map((t: any) => ({ name: (t.name ?? '').trim().length > 1 ? t.name : 'بدون ارجاع مشخص', count: t.count }))
    const topErrors: Item[] = (d.topErrorsLast30Days ?? []).map((t: any) => ({ name: t.name, count: t.count, color: theme.palette.warning.main }))

    const link = (accessID: number, path: string) => (accessCheck({ accessInfoId: accessID, KindAccessInfo: 'readAccess' }) ? path : undefined)
    const updated = new Date(dashboard.dataUpdatedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })

    return (
        <Box sx={pageSx(isMobile)}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: { xs: 1.5, md: 2.5 } }}>
                <Box>
                    <Typography variant="h6" fontWeight={700} sx={{ fontSize: { xs: '1rem', md: '1.25rem' } }}>داشبورد</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.68rem', md: '0.75rem' } }}>آخرین بروزرسانی: {updated}</Typography>
                </Box>
                <Tooltip title="بروزرسانی">
                    <span>
                        <IconButton onClick={() => dashboard.refetch()} disabled={dashboard.isFetching} aria-label="بروزرسانی" size={isMobile ? 'small' : 'medium'}>
                            {dashboard.isFetching ? <CustomCircularProgress thickness={3} size={20} /> : <RefreshIcon />}
                        </IconButton>
                    </span>
                </Tooltip>
            </Box>

            {/* every number is the same size; on phones two cards per row, a lone last card takes the full row */}
            <Box sx={{
                display: 'grid', gap: { xs: 1.25, sm: 2 }, mb: { xs: 1.5, md: 2.5 }, gridTemplateColumns: 'repeat(12, 1fr)',
                '& > *': { gridColumn: { xs: 'span 6', sm: 'span 6', lg: 'span 3' } },
                // the second row of three (a customer has one card there) shares the width evenly
                '& > *:nth-of-type(n+5)': { gridColumn: { xs: 'span 6', sm: 'span 6', lg: isCustomer ? 'span 12' : 'span 4' } },
                // an odd number of cards: the last one fills its row on small screens
                '& > *:last-child:nth-of-type(odd)': { gridColumn: { xs: 'span 12', sm: 'span 12' } },
            }}>
                <StatCard label="فعالیت‌های باز" value={num(openTotal)} icon={<AssignmentIcon />} tone="primary" to={link(111, '/workTasksList')} />
                <StatCard
                    label="فعالیت‌های دیرکرد"
                    value={num(d.overdueTasks)}
                    hint={d.overdueTasks > 0 ? 'نیاز به پیگیری' : 'همه در مهلت'}
                    icon={d.overdueTasks > 0 ? <WarningIcon /> : <CheckIcon />}
                    tone={d.overdueTasks > 0 ? 'error' : 'success'}
                    to={link(111, '/workTasksList')}
                />
                <StatCard label="میانگین زمان تا اتمام" value={`${num(d.avgHoursToFinishLast30Days)} ساعت`} hint="۳۰ روز اخیر" icon={<TimerIcon />} tone="info" />
                <StatCard
                    label="گارانتی در حال اتمام"
                    value={num(d.kiosksWarrantyEndingIn30Days)}
                    hint="۳۰ روز آینده"
                    icon={<EventBusyIcon />}
                    tone={d.kiosksWarrantyEndingIn30Days > 0 ? 'warning' : 'success'}
                />
                <StatCard label="کیوسک‌های تحت گارانتی" value={num(d.kiosksUnderWarranty)} icon={<VerifiedIcon />} tone="success" to={link(110, '/kiosksList')} />
                {!isCustomer && <StatCard label="انتقال‌های قطعه در انتظار" value={num(d.partTransfersPending)} icon={<SwapIcon />} tone="info" to={link(112, '/partTransfersList')} />}
                {!isCustomer && <StatCard label="تعمیرات باز" value={num(d.repairsOpen)} icon={<BuildIcon />} tone="primary" to={link(113, '/repairsList')} />}
            </Box>

            <Grid container spacing={{ xs: 1.25, md: 2 }}>
                <Grid size={{ xs: 12, md: 6 }}><RankBars title="فعالیت‌های باز بر اساس وضعیت" data={byState} /></Grid>
                <Grid size={{ xs: 12, md: 6 }}><RankBars title="فعالیت‌های باز بر اساس تکنسین" subtitle="بیشترین بار کاری در بالا" data={byTech} /></Grid>
                {!isCustomer && (
                    <Grid size={{ xs: 12 }}><RankBars title="پرتکرارترین خطاها" subtitle="۳۰ روز اخیر" data={topErrors} limit={10} /></Grid>
                )}
            </Grid>
        </Box>
    )
}

export default DashboardPage