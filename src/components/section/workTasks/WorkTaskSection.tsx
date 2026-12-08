import type { ReactNode } from 'react'
import { useState } from 'react'
import { Box, Paper, Stack, Typography } from '@mui/material'
import { usePutData } from '@hooks/usePutData'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import type { snackbarOpenType } from '@type/snackbarOpen'

export const WorkTaskField = ({ label, children }: { label: string; children?: ReactNode }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.75rem', mb: 0.5 }}>{label}</Typography>
        <Typography component="div" variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.8 }}>
            {(typeof children === 'string' ? children.trim() || undefined : children) ?? '—'}
        </Typography>
    </Box>
)

export const workTaskGrid = {
    display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5,
}

export const WorkTaskSection = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => (
    <Paper component="section" variant="outlined" sx={{ minWidth: 0, p: { xs: 2, md: 2.5 }, borderRadius: 3 }}>
        <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" justifyContent="space-between" mb={2} gap={1}>
            <Typography component="h2" variant="subtitle1" fontWeight={700}>{title}</Typography>
            {action}
        </Stack>
        {children}
    </Paper>
)

export const useSaveWorkTaskSection = <T,>(action: string, snackbarOpen: snackbarOpenType) => {
    const [error, setError] = useState('')
    const update = usePutData<object, { error: number; errorMessage?: string; value?: T }>(`api/WorkTask/${action}`, action)
    const save = async (value: object) => {
        setError('')
        try {
            const result = await update.mutateAsync(value)
            if (result.error !== 0 || !result.value) {
                setError(result.errorMessage || 'ذخیره انجام نشد.')
                return
            }
            snackbarOpen('تغییرات ذخیره شد', SNACKBAR_SEVERITIES.SUCCESS)
            return result.value
        } catch {
            setError('ذخیره انجام نشد. دوباره تلاش کنید.')
        }
    }
    return { save, error }
}
