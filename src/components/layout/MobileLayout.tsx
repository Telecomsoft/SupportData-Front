import { ReactNode, useState } from 'react';
import { Box, Typography, IconButton, Stack } from '@mui/material';
import Grid from '@mui/material/Grid2';
import Logo from '../general/Logo';
import MobileBottomNav from '@components/mobile/MobileBottomNav';
import MobileBreadcrumbs from '@components/mobile/MobileBreadcrumbs';
import { useTheme } from '@mui/system';
import LogoutIcon from '@mui/icons-material/Logout'; // آیکون خروج
import AccountCircleIcon from '@mui/icons-material/AccountCircle'; // آیکون کاربر (اختیاری)
import Cookies from 'js-cookie';
import { logout } from '@utility/session';
import LockResetIcon from '@mui/icons-material/LockReset';
import ChangePasswordDialog from './ChangePasswordDialog';
import BaleLinkDialog from '@components/section/bale/BaleLinkDialog';
import SmartToyIcon from '@mui/icons-material/SmartToyOutlined';
import { withSnackbar } from '@components/hoc/withSnackbar';

type Props = { children: ReactNode };

// اندازه‌ها بر اساس عرض صفحه (vw) تغییر می‌کنند تا روی همه‌ی رزولیشن‌های موبایل در یک ردیف جا شوند
const APPBAR_ICON_SIZE = 'clamp(1.1rem, 5.6vw, 1.5rem)'
const APPBAR_BTN_PADDING = 'clamp(3px, 1.2vw, 8px)'

function MobileLayoutBase({ children, snackbarOpen }: Props & { snackbarOpen: any }) {
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [baleOpen, setBaleOpen] = useState(false);
    const theme = useTheme();
    const userName: string | undefined = Cookies.get('userName')
    // این مقادیر رو معمولاً از Context یا Redux می‌گیری

    const handleLogout = logout
    const iconBtnSx = { color: theme.palette.white[0], p: APPBAR_BTN_PADDING, flexShrink: 0 }

    return (
        <Grid container sx={{
            height: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            bgcolor: theme.palette.bgColor[1],
            overflow: 'hidden',
        }}>
            {/* AppBar ثابت: همیشه یک ردیف، با اندازه‌های fluid */}
            <Grid
                size={12}
                container
                alignItems="center"
                justifyContent="space-between"
                sx={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    width: '100%',
                    boxSizing: 'border-box',
                    flexWrap: 'nowrap',                       // آیکون‌ها هرگز ردیف دوم نمی‌سازند
                    gap: 'clamp(4px, 1.5vw, 12px)',
                    zIndex: 12000,
                    bgcolor: theme.palette.dataGrid.main,
                    px: 'clamp(8px, 3vw, 16px)',
                    height: '56px',                           // ارتفاع ثابت برای هماهنگی با محاسبات پایین
                    overflow: 'hidden',
                }}
            >
                {/* کاربر */}
                <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0, minWidth: 0 }}>
                    <AccountCircleIcon sx={{ color: theme.palette.white[0], fontSize: 'clamp(1.5rem, 7vw, 1.9rem)' }} />
                    <Typography
                        noWrap
                        sx={{
                            color: theme.palette.white[0],
                            fontWeight: 500,
                            fontSize: 'clamp(0.75rem, 3.6vw, 1rem)',
                            maxWidth: 'clamp(44px, 18vw, 120px)',
                            // روی عرض‌های خیلی باریک فقط آیکون کاربر دیده می‌شود
                            '@media (max-width: 340px)': { display: 'none' },
                        }}
                    >
                        {userName}
                    </Typography>
                </Stack>

                {/* عنوان: فضای باقی‌مانده را می‌گیرد و در صورت کمبود جا کوتاه می‌شود */}
                <Typography
                    noWrap
                    sx={{
                        flex: '1 1 0',
                        minWidth: 0,
                        textAlign: 'center',
                        fontWeight: 'bold',
                        color: theme.palette.white[0],
                        fontSize: 'clamp(0.66rem, 3.5vw, 1rem)',
                    }}
                >
                    <Stack component="span" direction="row" alignItems="center" justifyContent="center" spacing={1}>
                        <Logo size={30} tile />
                        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>KIOSK SUPPORT INFO</Box>
                    </Stack>
                </Typography>

                {/* آیکون‌ها */}
                <Stack direction="row" alignItems="center" sx={{ flexShrink: 0 }}>
                    <IconButton onClick={() => setBaleOpen(true)} aria-label="ارتباط با بله" sx={iconBtnSx}>
                        <SmartToyIcon sx={{ fontSize: APPBAR_ICON_SIZE }} />
                    </IconButton>
                    <IconButton onClick={() => setPasswordOpen(true)} aria-label="تغییر رمز عبور" sx={iconBtnSx}>
                        <LockResetIcon sx={{ fontSize: APPBAR_ICON_SIZE }} />
                    </IconButton>
                    <IconButton onClick={handleLogout} aria-label="خروج" sx={iconBtnSx}>
                        <LogoutIcon sx={{ transform: 'rotate(180deg)', fontSize: APPBAR_ICON_SIZE }} />
                    </IconButton>
                </Stack>
            </Grid>

            <Box sx={{
                position: 'fixed',
                top: '56px',
                left: 0,
                right: 0,
                zIndex: 12000,
                bgcolor: 'primary.main',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
                <MobileBreadcrumbs />
            </Box>

            {/* Main Content */}
            <Box sx={{
                flex: 1,
                px: 2,
                pt: 14,
                pb: 20,
                minHeight: 0,
            }}>
                {children}
            </Box>

            {/* Bottom Navigation */}
            <MobileBottomNav />
            <ChangePasswordDialog open={passwordOpen} close={() => setPasswordOpen(false)} snackbarOpen={snackbarOpen} />
            <BaleLinkDialog open={baleOpen} close={() => setBaleOpen(false)} snackbarOpen={snackbarOpen} />
        </Grid>
    );
}

export const MobileLayout = withSnackbar(MobileLayoutBase as any) as any;