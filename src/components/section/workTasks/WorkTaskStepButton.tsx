/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react'
import axios from 'axios'
import {
    Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Slide, Stack, Typography,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import TaskAltIcon from '@mui/icons-material/TaskAlt'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import { snackbarOpenType } from '@type/snackbarOpen'
import { TASK_TRANSITIONS } from '@src/data/type/lookups'
import { useGetAuthorizationConfig } from '@hooks/useGetAuthorizationConfig'
import { useAccessCheck } from '@utility/accessCheck'
import { useDevice } from '@hooks/useDevice'
import getEndpoint from '@utility/getEndPoint'
import StyledTextField from '@components/general/input/StyledTextField'

/** The one step a task usually takes next, by its state. Other moves (cancel, wait for parts, send back) stay on the task page. */
const NEXT_STEP: Record<number, { to: number; color: 'primary' | 'success' }> = {
    2: { to: 4, color: 'primary' },     // assigned      -> start work
    4: { to: 7, color: 'primary' },     // in progress   -> finish
    5: { to: 4, color: 'primary' },     // waiting parts -> continue work
    7: { to: 8, color: 'success' },     // finished      -> final approval
}

/** The transition this user may take next on a task row (or undefined). The server checks the same rules again. */
export const useNextStep = () => {
    const { canPerform } = useAccessCheck()
    return (task: any) => {
        const next = NEXT_STEP[task?.state]
        if (!next || task.isLocked) return undefined
        const tr = TASK_TRANSITIONS.find((x) => x.from === task.state && x.to === next.to)
        if (!tr || (tr.permission !== 0 && !canPerform(tr.permission))) return undefined
        return { ...tr, color: next.color }
    }
}

type Props = { task: any; snackbarOpen: snackbarOpenType; onDone: () => void; variant?: 'outlined' | 'contained' }

/**
 * The next-step button of a list row ("تایید نهایی" for a finished task, "شروع کار" for an assigned one...).
 * A click asks for confirmation (with an optional note), then calls the same endpoint as the task page.
 * On mobile the confirmation is a bottom sheet (handle, icon + title + close, content, pill buttons).
 */
const WorkTaskStepButton = ({ task, snackbarOpen, onDone, variant = 'outlined' }: Props) => {
    const nextStep = useNextStep()
    const authConfig = useGetAuthorizationConfig()
    const { isMobile } = useDevice()
    const [open, setOpen] = useState(false)
    const [note, setNote] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const step = nextStep(task)
    if (!step) return null

    const close = () => { if (busy) return; setOpen(false); setNote(''); setError('') }
    const submit = async () => {
        setBusy(true)
        setError('')
        try {
            const res = await axios.post(getEndpoint() + 'api/WorkTask/ChangeWorkTaskState', { workTaskID: task.id, newState: step.to, note: note || null }, authConfig).then((r) => r.data)
            if (res?.error !== 0) { setError(`${res?.errorMessage ?? 'انجام نشد'}`); return }
            setOpen(false)
            setNote('')
            snackbarOpen(`دستورکار #${task.id}: ${step.label}`, SNACKBAR_SEVERITIES.SUCCESS)
            onDone()
        } catch (e: any) {
            setError(e?.response?.data?.errorMessage ?? e?.message ?? 'انجام نشد')
        } finally {
            setBusy(false)
        }
    }

    const title = `${step.label} - دستورکار #${task.id}`

    return (
        <>
            <Button
                size="small" variant={variant} color={step.color}
                sx={{ whiteSpace: 'nowrap', minWidth: 0, px: 1, py: 0.25, fontSize: 12, lineHeight: 1.4 }}
                onClick={(e) => { e.stopPropagation(); setOpen(true) }}
                onDoubleClick={(e) => e.stopPropagation()}
            >
                {step.label}
            </Button>

            {/* ---------- موبایل: Bottom Sheet ---------- */}
            {open && isMobile && (
                <Dialog
                    open
                    onClose={close}
                    fullWidth
                    onClick={(e) => e.stopPropagation()}
                    TransitionComponent={Slide}
                    TransitionProps={{ direction: 'up' } as any}
                    // layout موبایل AppBar را با zIndex: 12000 می‌گذارد؛ دیالوگ باید بالاتر از آن باشد
                    sx={{
                        zIndex: (theme) => Math.max(theme.zIndex.modal, 500),
                        '& .MuiDialog-container': { alignItems: 'flex-end' },
                        mb:isMobile ? 7 : 0,
                    }}
                    PaperProps={{
                        sx: {
                            m: 0,
                            width: '100%',
                            maxWidth: '100%',
                            maxHeight: '92dvh',
                            borderRadius: '20px 20px 0 0',
                            display: 'flex',
                            flexDirection: 'column',
                            overflow: 'hidden',
                        },
                    }}
                >
                    {/* دستگیره‌ی بالای شیت */}
                    <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1, pb: 0.5, flexShrink: 0 }}>
                        <Box sx={{ width: 40, height: 4, borderRadius: 99, bgcolor: 'action.disabled', opacity: 0.6 }} />
                    </Box>

                    {/* هدر: آیکون | عنوان | بستن */}
                    <Stack
                        direction="row"
                        alignItems="center"
                        gap={1.25}
                        sx={{
                            px: 'clamp(12px, 4vw, 20px)',
                            py: 1,
                            flexShrink: 0,
                            borderBottom: '1px solid',
                            borderColor: 'divider',
                        }}
                    >
                        <Box
                            sx={{
                                width: 40,
                                height: 40,
                                flexShrink: 0,
                                display: 'grid',
                                placeItems: 'center',
                                borderRadius: 2,
                                color: '#fff',
                                bgcolor: `${step.color}.main`,
                            }}
                        >
                            <TaskAltIcon sx={{ fontSize: 22 }} />
                        </Box>
                        <Typography
                            component="h2"
                            noWrap
                            sx={{
                                flex: 1,
                                minWidth: 0,
                                textAlign: 'center',
                                fontWeight: 700,
                                fontSize: 'clamp(0.88rem, 4.1vw, 1rem)',
                            }}
                        >
                            {title}
                        </Typography>
                        <IconButton
                            onClick={close}
                            disabled={busy}
                            aria-label="بستن"
                            sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: 2, bgcolor: 'action.hover' }}
                        >
                            <CloseIcon />
                        </IconButton>
                    </Stack>

                    {/* محتوا (در صورت نیاز اسکرول) */}
                    <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', px: 'clamp(12px, 4vw, 20px)', py: 1.5 }}>
                        <Stack gap={1.5}>
                            <Typography sx={{ fontSize: 'clamp(0.8rem, 3.8vw, 0.9rem)', lineHeight: 1.7 }}>
                                {step.confirm}
                            </Typography>
                            {error && <Alert severity="error" sx={{ fontSize: '0.8rem', borderRadius: 2 }}>{error}</Alert>}
                            <StyledTextField label="توضیح (اختیاری)" value={note} onChange={(e) => setNote(e.target.value)} multiline maxRows={4} />
                        </Stack>
                    </Box>

                    {/* فوتر: دکمه‌های گرد با عرض مساوی */}
                    <Stack
                        direction="row"
                        gap={1.25}
                        sx={{
                            px: 'clamp(12px, 4vw, 20px)',
                            pt: 1.25,
                            pb: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                            flexShrink: 0,
                            borderTop: '1px solid',
                            borderColor: 'divider',
                            '& .MuiButton-root': { flex: 1, minHeight: 46, borderRadius: 999, fontSize: '0.9rem', fontWeight: 600 },
                        }}
                    >
                        <Button variant="cancel" onClick={close} disabled={busy}>انصراف</Button>
                        <Button variant="main" onClick={submit} disabled={busy}>تایید</Button>
                    </Stack>
                </Dialog>
            )}

            {/* ---------- دسکتاپ: همان دیالوگ قبلی ---------- */}
            {open && !isMobile && (
                <Dialog open onClose={close} fullWidth maxWidth="xs" onClick={(e) => e.stopPropagation()}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogContent>
                        <Stack gap={2} sx={{ pt: 1 }}>
                            <Typography>{step.confirm}</Typography>
                            {error && <Alert severity="error">{error}</Alert>}
                            <StyledTextField label="توضیح (اختیاری)" value={note} onChange={(e) => setNote(e.target.value)} multiline maxRows={3} />
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
                        <Button variant="cancel" onClick={close} disabled={busy}>انصراف</Button>
                        <Button variant="main" onClick={submit} disabled={busy}>تایید</Button>
                    </DialogActions>
                </Dialog>
            )}
        </>
    )
}

export default WorkTaskStepButton