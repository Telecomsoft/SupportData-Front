import { useState } from 'react'
import { InputAdornment, IconButton } from '@mui/material'
import Logo from '../general/Logo'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { SubmitHandler, useForm } from 'react-hook-form'
import useSignIn from '@src/hooks/useSignIn'
import { useNavigate } from '@tanstack/react-router'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import { SNACKBAR_SEVERITIES, SnackbarSeverity, withSnackbar } from '@components/hoc/withSnackbar'
import Cookies from 'js-cookie'
import { getLandingRoute } from '@utility/landingRoute'
import { clearSession } from '@utility/session'
import StyledTextField from '@components/general/input/StyledTextField'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import { convertToPersianNumber } from '@utility/convertToPersianNumber'

export type LoginFormData = {
   userName: string
   password: string
}

interface LoginProps {
   snackbarOpen: (message: string, severity: SnackbarSeverity) => void
}

const Login = (props: Partial<LoginProps>) => {
   const [visible, setVisible] = useState(false)
   const { snackbarOpen } = props


   const {
      register,
      handleSubmit,
      formState: { errors },
   } = useForm<LoginFormData>()

   const signIn = useSignIn()
   const navigate = useNavigate()

   const submitButton: SubmitHandler<LoginFormData> = (data) => {

      signIn.mutate(data, {
         onSuccess: (res) => {

            if (res?.data?.value) {

               // ذخیره اطلاعات حجیم دسترسی‌ها در localStorage به جای کوکی (بدون محدودیت حجمی)
               localStorage.setItem('accessInfo', JSON.stringify(res.data.value.accessInfo))

               // ذخیره توکن و اطلاعات سبک در کوکی
               Cookies.set('auth_token', res.data.value.token, { expires: 15, path: '/' })
               Cookies.set('userName', res.data.value.userName, { expires: 15, path: '/' })
               Cookies.set('userId', String(res.data.value.userID), { expires: 15, path: '/' })
               Cookies.set('userType', String(res.data.value.userType ?? 1), { expires: 15, path: '/' })
               
               if (res.data.value.customerID != null) 
                  Cookies.set('customerID', String(res.data.value.customerID), { expires: 15, path: '/' })
               else 
                  Cookies.remove('customerID', { path: '/' })

               if (res.data.value.personnelID != null) 
                  Cookies.set('personnelID', String(res.data.value.personnelID), { expires: 15, path: '/' })
               else 
                  Cookies.remove('personnelID', { path: '/' })

               const landing = getLandingRoute(res.data.value.accessInfo)
               if (landing) navigate({ to: landing as any })
               else {
                  clearSession()
                  snackbarOpen?.('این کاربر به هیچ بخشی دسترسی ندارد. با مدیر سیستم تماس بگیرید.', SNACKBAR_SEVERITIES.ERROR)
               }

            } else {
               snackbarOpen?.(res.data.error + ' ' + res.data.errorMessage, SNACKBAR_SEVERITIES.ERROR)
            }
         },

         onError: (err) => {
            snackbarOpen?.(err.message, SNACKBAR_SEVERITIES.ERROR)
         },
      })
   }


   return (
      <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 2,
         background: 'radial-gradient(ellipse at 85% 0%, #CBEAE6, transparent 53%), radial-gradient(ellipse at 0% 100%, #D6E4F0, transparent 55%), #F4F8FA' }}>
         <Box component="form" onSubmit={handleSubmit(submitButton)}
            sx={{ width: '100%', maxWidth: 420, boxSizing: 'border-box', p: { xs: 3, sm: 5 }, display: 'grid', gap: 2.5,
               bgcolor: 'white.0', border: '1px solid #DCE7EC', borderRadius: '22px', boxShadow: '0 20px 60px #142F4214' }}>
            <Box sx={{ textAlign: 'center' }}>
               <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: 'primary.main', fontWeight: 700, letterSpacing: 1.4, fontSize: 13 }}>
                  <Logo size={48} /> KIOSK SUPPORT
               </Box>
               <Typography component="h1" sx={{ fontFamily: 'yekanBold', fontSize: 24, mt: 2, color: '#142F42' }}>ورود به حساب کاربری</Typography>
            </Box>
            <StyledTextField id="userName" label="نام کاربری" autoComplete="username"
               {...register('userName', { required: 'نام کاربری را وارد کنید.' })}
               error={!!errors.userName} helperText={errors.userName?.message} />
            <StyledTextField id="password" label="رمز عبور" autoComplete="current-password" type={visible ? 'text' : 'password'}
               {...register('password', { required: 'رمز عبور را وارد کنید.' })}
               error={!!errors.password} helperText={errors.password?.message}
               slotProps={{ input: { endAdornment: <InputAdornment position="end">
                  <IconButton aria-label={visible ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'} onClick={() => setVisible(v => !v)} edge="end">
                     {visible ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
               </InputAdornment> } }} />
            <Button fullWidth type="submit" variant="main" disabled={signIn.isPending} sx={{ height: 46, fontSize: 16 }}>
               {signIn.isPending ? <CustomCircularProgress size={20} color="white.0" /> : 'ورود'}
            </Button>
            {process.env.PACKAGE_VERSION && <Typography variant="caption" sx={{ textAlign: 'center', color: 'text.secondary' }}>
               نسخه نرم افزار {convertToPersianNumber(process.env.PACKAGE_VERSION)}
            </Typography>}
         </Box>
      </Box>
   )
}

export default withSnackbar(Login)
