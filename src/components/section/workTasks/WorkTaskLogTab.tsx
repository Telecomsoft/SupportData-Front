import { Alert, Box, Button, Chip, Skeleton, Stack, Typography } from '@mui/material'
import { useGetData } from '@hooks/useGetData'
import { formatWorkTaskLog, historyDate, type HistoryChange, type TaskLog } from './workTaskLogFormat'

const valueText = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }

const ChangeValue = ({ label, value }: { label: string; value?: string }) => (
    <Box sx={{ minWidth: 0, px: 1.25, py: 0.75, borderRadius: 1, bgcolor: 'action.hover' }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="body2" dir="auto" sx={valueText}>{value ?? 'ثبت نشده'}</Typography>
    </Box>
)

const ChangeRow = ({ change }: { change: HistoryChange }) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(130px, 1fr) minmax(0, 2fr)' },
        gap: { xs: 0.5, sm: 1.5 }, alignItems: 'start' }}>
        <Typography component="dt" variant="body2" fontWeight={700} sx={{ pt: { sm: 0.75 } }}>{change.label}</Typography>
        <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
            {'value' in change ? (
                <Typography variant="body2" dir="auto" sx={{ ...valueText, pt: { sm: 0.75 } }}>{change.value}</Typography>
            ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                    <ChangeValue label="قبل" value={change.before} />
                    <ChangeValue label="بعد" value={change.after} />
                </Box>
            )}
        </Box>
    </Box>
)

type Props = {
    taskID: number
    refreshKey: number
    partChanges?: { deviceModelID: number; name?: string }[]
}

const WorkTaskLogTab = ({ taskID, refreshKey, partChanges }: Props) => {
    const logs = useGetData<TaskLog[]>(`api/WorkTask/ListWorkTaskLogs/${taskID}`, 'worktask-logs', {
        ids: [String(taskID), String(refreshKey)],
    })

    if (logs.isLoading) return <Skeleton role="status" aria-label="در حال بارگذاری تاریخچه" variant="rounded" height={96} />
    if (logs.isError || logs.data?.error) {
        return (
            <Alert severity="error" action={<Button color="inherit" disabled={logs.isFetching}
                onClick={() => void logs.refetch()}>تلاش مجدد</Button>}>
                {logs.data?.errorMessage || 'بارگذاری تاریخچه انجام نشد.'}
            </Alert>
        )
    }

    const entries = logs.data?.value ?? []
    if (!entries.length) {
        return <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>سابقه‌ای ثبت نشده است.</Typography>
    }

    const modelNames = new Map<number, string>()
    for (const part of partChanges ?? []) {
        if (part.name) modelNames.set(part.deviceModelID, part.name)
    }

    return (
        <Stack component="ol" gap={1.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {entries.slice().reverse().map(log => {
                const entry = formatWorkTaskLog(log, modelNames)
                const loggedAt = historyDate(log.changedAt)
                const effectiveAt = historyDate(log.effectiveAt)
                const showEffectiveAt = effectiveAt && effectiveAt !== loggedAt

                return (
                    <Box component="li" key={log.id} sx={{ position: 'relative', paddingInlineStart: { xs: '18px', sm: '24px' },
                        '&:not(:last-of-type)::before': { content: '""', position: 'absolute', insetInlineStart: 5, top: 18,
                            bottom: -18, borderInlineStart: '1px solid', borderColor: 'divider' } }}>
                        <Box aria-hidden="true" sx={{ position: 'absolute', insetInlineStart: 1, top: 17, width: 9, height: 9,
                            borderRadius: '50%', bgcolor: 'primary.main' }} />
                        <Stack gap={1.25} sx={{ minWidth: 0, p: { xs: 1.5, sm: 2 }, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={0.75}>
                                <Chip size="small" label={entry.title} />
                                {loggedAt && <Typography component="time" dateTime={log.changedAt} variant="caption" color="text.secondary">{loggedAt}</Typography>}
                            </Stack>
                            {entry.changes.length > 0 && (
                                <Stack component="dl" gap={1} sx={{ m: 0 }}>
                                    {entry.changes.map(change => <ChangeRow key={change.label} change={change} />)}
                                </Stack>
                            )}
                            {entry.note && <Typography variant="body2" dir="auto" sx={valueText}>{entry.note}</Typography>}
                            {(log.userName || showEffectiveAt) && (
                                <Stack direction="row" useFlexGap flexWrap="wrap" gap={{ xs: 0.75, sm: 2 }}>
                                    {log.userName && <Typography variant="caption" color="text.secondary">ثبت توسط {log.userName}</Typography>}
                                    {showEffectiveAt && <Typography variant="caption" color="text.secondary">زمان وقوع · {effectiveAt}</Typography>}
                                </Stack>
                            )}
                        </Stack>
                    </Box>
                )
            })}
        </Stack>
    )
}

export default WorkTaskLogTab
