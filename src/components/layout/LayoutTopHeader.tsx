import { useState } from 'react'
import { Avatar, Box, ButtonBase, Divider, Menu, MenuItem, Typography } from '@mui/material'
import Cookies from 'js-cookie'
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp'
import { snackbarOpenType } from '@type/snackbarOpen'
import LayoutBreadcrumbs from './LayoutBreadcrumbs '

import LogoutIcon from '@mui/icons-material/Logout'



import { withSnackbar } from '@components/hoc/withSnackbar.tsx'
import { logout } from '@utility/session'
import SmartToyIcon from '@mui/icons-material/SmartToyOutlined'
import LockResetIcon from '@mui/icons-material/LockReset'
import ChangePasswordDialog from './ChangePasswordDialog'
import BaleLinkDialog from '@components/section/bale/BaleLinkDialog'

function AccountMenu({ expanded, snackbarOpen }: { expanded: boolean; snackbarOpen?: snackbarOpenType }) {
   const [anchor, setAnchor] = useState<HTMLElement | null>(null)
   const [dialog, setDialog] = useState<'password' | 'bale' | null>(null)
   const name = Cookies.get('userName') || 'کاربر'
   const close = () => setAnchor(null)
   return <>
      <ButtonBase aria-label="حساب کاربری" aria-haspopup="menu" aria-expanded={!!anchor}
         onClick={event => setAnchor(event.currentTarget)}
         sx={{
            alignSelf: 'center', width: expanded ? '92%' : '100%', flexShrink: 0,
            my: 1.5, gap: 1.25, px: expanded ? 1.25 : 0, minHeight: 66,
            color: '#FFFFFF', bgcolor: '#24465B', border: '1px solid #426176', borderRadius: '13px',
            transition: 'background-color .15s, border-color .15s',
            '&:hover, &.Mui-focusVisible, &[aria-expanded=true]': { bgcolor: '#30566A', borderColor: '#74D7C6' },
         }}>
         <Avatar sx={{ bgcolor: '#BDEBE1', color: '#124C4D', width: expanded ? 40 : 32, height: expanded ? 40 : 32,
            fontSize: 17, fontFamily: 'yekanBold', border: '2px solid #E1FFF8' }}>
            {name.charAt(0).toUpperCase()}
         </Avatar>
         {expanded && <>
            <Box component="span" sx={{ flex: 1, minWidth: 0, textAlign: 'start' }}>
               <Typography component="span" noWrap sx={{ display: 'block', color: '#FFFFFF', fontFamily: 'yekanBold', fontSize: 15 }}>
                  <bdi>{name}</bdi>
               </Typography>
               <Typography component="span" noWrap sx={{ display: 'block', color: '#C4DFE9', fontSize: 12 }}>حساب کاربری</Typography>
            </Box>
            <KeyboardArrowUp sx={{ color: '#C4DFE9', transition: 'transform .2s', transform: anchor ? 'rotate(180deg)' : 'none' }} />
         </>}
      </ButtonBase>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}
         anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
         transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
         slotProps={{ paper: { sx: { borderRadius: 3, boxShadow: '0 10px 40px #142F4230', '& .MuiMenuItem-root': { gap: 1.5, py: 1.25 } } } }}>
         <LayoutBreadcrumbs />
         <Divider />
         <MenuItem onClick={() => { close(); setDialog('bale') }}><SmartToyIcon fontSize="small" />ارتباط با بله</MenuItem>
         <MenuItem onClick={() => { close(); setDialog('password') }}><LockResetIcon fontSize="small" />تغییر رمز عبور</MenuItem>
         <MenuItem sx={{ color: 'error.main' }} onClick={logout}><LogoutIcon fontSize="small" />خروج</MenuItem>
      </Menu>
      <ChangePasswordDialog open={dialog === 'password'} close={() => setDialog(null)} snackbarOpen={snackbarOpen} />
      <BaleLinkDialog open={dialog === 'bale'} close={() => setDialog(null)} snackbarOpen={snackbarOpen} />
   </>
}

export default withSnackbar(AccountMenu)
