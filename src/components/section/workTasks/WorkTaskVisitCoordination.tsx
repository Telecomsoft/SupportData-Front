import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link as MuiLink, Stack, Typography } from '@mui/material'
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined'
import { nameOf, TASK_STATES, TASK_TYPES } from '@src/data/type/lookups'
import { dateFn } from '@utility/dateConverter'
import { num } from '@components/section/statements/statementFormat'
import WorkTaskStateChip from './WorkTaskStateChip'

type RelatedTask = { id: number; workTaskType: number; state: number; assignedToName?: string; dueAt?: string }

export type VisitCoordination = { relatedTasks: RelatedTask[]; plannedVisitDates: string[] }

const rowStyle = { px: 1.5, py: 1.25, border: '1px solid', borderColor: 'divider', borderRadius: 2 }

export default function WorkTaskVisitCoordination({ taskID, coordination, refresh }: {
    taskID: number; coordination: VisitCoordination; refresh: () => void
}) {
    const [open, setOpen] = useState(false)
    const titleID = useId()
    const { relatedTasks, plannedVisitDates } = coordination
    const others = relatedTasks.length + plannedVisitDates.length
    if (!others) return null

    return (
        <>
            <Chip size="small" variant="outlined" color="primary" icon={<EventAvailableOutlinedIcon />}
                label={`${num(others + 1)} مورد برای یک مراجعه`} aria-haspopup="dialog"
                onClick={() => { setOpen(true); refresh() }} />
            <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby={titleID} maxWidth="sm" fullWidth>
                <DialogTitle id={titleID}>هماهنگی یک مراجعه به کیوسک</DialogTitle>
                <DialogContent dividers>
                    <Stack gap={1.5}>
                        <Typography variant="body2" color="text.secondary">
                            این موارد را می‌توانید همراه با دستورکار <bdi dir="ltr">#{num(taskID)}</bdi> برای یک مراجعه هماهنگ کنید.
                        </Typography>
                        <Stack component="ul" gap={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                            {relatedTasks.map(task => (
                                <Stack component="li" gap={0.75} key={task.id} sx={rowStyle}>
                                    <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={0.75}>
                                        <MuiLink component={Link} to={`/workTaskDetail/${task.id}`}
                                            fontWeight={700} underline="hover" onClick={() => setOpen(false)}>
                                            {nameOf(TASK_TYPES, task.workTaskType) || 'دستورکار'} <bdi dir="ltr">#{num(task.id)}</bdi>
                                        </MuiLink>
                                        <WorkTaskStateChip task={{ state: task.state, stateName: nameOf(TASK_STATES, task.state) }} />
                                    </Stack>
                                    <Stack direction="row" useFlexGap flexWrap="wrap" columnGap={2} rowGap={0.5}
                                        justifyContent="space-between">
                                        <Typography variant="body2" color="text.secondary">
                                            {task.assignedToName ? `مسئول · ${task.assignedToName}` : 'بدون مسئول'}
                                        </Typography>
                                        {task.dueAt && <Typography variant="body2" color="text.secondary">
                                            مهلت · <time dateTime={task.dueAt}>{dateFn(task.dueAt)}</time>
                                        </Typography>}
                                    </Stack>
                                </Stack>
                            ))}
                            {plannedVisitDates.map(dueAt => (
                                <Stack component="li" gap={0.75} key={dueAt} sx={rowStyle}>
                                    <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={0.75}>
                                        <Typography variant="body2" fontWeight={700}>بازدید دوره‌ای</Typography>
                                        <Chip size="small" variant="outlined" label="دستورکار هنوز ثبت نشده" />
                                    </Stack>
                                    <Typography variant="body2" color="text.secondary">
                                        موعد بازدید · <time dateTime={dueAt}>{dateFn(dueAt, false)}</time>
                                    </Typography>
                                </Stack>
                            ))}
                        </Stack>
                    </Stack>
                </DialogContent>
                <DialogActions><Button onClick={() => setOpen(false)}>بستن</Button></DialogActions>
            </Dialog>
        </>
    )
}
