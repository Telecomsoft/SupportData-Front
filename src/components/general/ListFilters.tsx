import { Box } from '@mui/material'
import { ReactNode } from 'react'

export default function ListFilters({ children }: { children: ReactNode }) {
    return (
        <Box sx={{ containerType: 'inline-size', mb: 1.25, flexShrink: 0 }}>
            <Box sx={{
                display: 'grid', alignItems: 'end', gap: 1.5, p: 1.5,
                bgcolor: 'background.paper', borderRadius: 2.5, border: '1px solid', borderColor: 'dataGrid.borderColor',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 185px), 1fr))',
                '@container (max-width: 760px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
                '@container (max-width: 430px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
                '& > *': { minWidth: 0, width: '100%' },
                '& .MuiOutlinedInput-root': { minHeight: 40 },
                '& .MuiToggleButtonGroup-root': { minHeight: 40, display: 'flex' },
                '& .MuiToggleButton-root': { flex: '1 0 auto', px: 0.75, py: 0.5, fontSize: 12 },
            }}>
                {children}
            </Box>
        </Box>
    )
}
