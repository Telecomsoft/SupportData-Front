import type { ReactNode } from 'react'
import { useState } from 'react'
import { Box, Button, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined'
import { usePutData } from '@hooks/usePutData'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import type { snackbarOpenType } from '@type/snackbarOpen'

export type SectionProps = {
    canEdit: boolean
    onSaved: () => void
    snackbarOpen: snackbarOpenType
}

export const WorkTaskField = ({ label, children }: { label: string; children?: ReactNode }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography component="div" variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {children ?? '—'}
        </Typography>
    </Box>
)

export const workTaskGrid = {
    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5,
}

export const WorkTaskSection = ({ title, edit, children, action }: {
    title: string; edit?: (close: () => void) => ReactNode; children: ReactNode; action?: ReactNode
}) => {
    const [editing, setEditing] = useState(false)
    return (
        <Paper variant="outlined" sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2.5 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1.5} gap={1}>
                <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>
                <Stack direction="row" alignItems="center" gap={1}>
                    {!editing && action}
                    {edit && !editing && (
                        <Tooltip title={`ویرایش ${title}`}>
                            <IconButton size="small" aria-label={`ویرایش ${title}`} onClick={() => setEditing(true)}>
                                <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                </Stack>
            </Stack>
            {editing && edit ? edit(() => setEditing(false)) : children}
        </Paper>
    )
}

export const WorkTaskSaveActions = ({ close, busy, disabled }: { close: () => void; busy: boolean; disabled?: boolean }) => (
    <Stack direction="row" justifyContent="flex-end" gap={1} mt={2}>
        <Button type="button" onClick={close} disabled={busy}>انصراف</Button>
        <Button type="submit" variant="contained" startIcon={<SaveOutlinedIcon />} disabled={busy || disabled}>
            {busy ? 'در حال ذخیره…' : 'ذخیره'}
        </Button>
    </Stack>
)

export const useSaveWorkTaskSection = (action: string, { onSaved, snackbarOpen }: SectionProps, close: () => void) => {
    const [error, setError] = useState('')
    const update = usePutData<object, { error: number; errorMessage?: string }>(`api/WorkTask/${action}`, action)
    const save = async (value: object) => {
        setError('')
        try {
            const result = await update.mutateAsync(value)
            if (result.error !== 0) {
                setError(result.errorMessage || 'ذخیره انجام نشد.')
                return
            }
            close()
            onSaved()
            snackbarOpen('تغییرات ذخیره شد', SNACKBAR_SEVERITIES.SUCCESS)
        } catch {
            setError('ذخیره انجام نشد. دوباره تلاش کنید.')
        }
    }
    return { save, error, busy: update.isPending }
}
