import SideBarLayout from './SidebarLayout'
import Grid from '@mui/material/Grid2'
import { ReactNode, useState } from 'react'
import { sizeConverter } from '@utility/sizeConverter'

type LayoutProps = {
    children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
    const [isOpen, setIsOpen] = useState<boolean>(true)

    return (
        <Grid container justifyContent={'space-between'} sx={{ height: '100dvh', overflow: 'hidden' }}>
            <Grid container size={isOpen ? 1.7 : 0.6} sx={{ transition: 'all 0.2s ease-in-out'}}>
                <SideBarLayout setIsOpen={setIsOpen} isOpen={isOpen} />
            </Grid>
            <Grid
                container
                size={isOpen ? 10.3 : 11.4}
                alignContent={'flex-start'}
                alignItems={'center'}
                justifyContent={'center'}
                sx={{
                    transition: 'all 0.2s ease-in-out',
                    height: '100dvh',
                }}
            >
                <Grid
                    container
                    size={12}
                    alignContent={'flex-start'}
                    alignItems={'center'}
                    justifyContent={'center'}
                    sx={{
                        bgcolor: 'bgColor.2',
                        height: '100dvh',
                    }}
                >
                    <Grid
                        container
                        size={12}
                        justifyContent={'flex-start'}
                        sx={{
                            height: '100%', minWidth: 0, overflow: 'auto', p: sizeConverter(10, 'space'),
                            // Only the desktop list branch fills the viewport. Keep detail forms scrollable.
                            '& > :has(.page-grid)': { height: '100%', minWidth: 0 },

                            '& > :has(.page-grid) :has(.page-grid)': { flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', flexWrap: 'nowrap' },
                            '& > :has(.page-grid):not(.permissions-page)': { display: 'flex', flexDirection: 'column', flexWrap: 'nowrap' },
                        }}
                    >
                        {children}
                    </Grid>
                </Grid>
            </Grid>
        </Grid>
    )
}
