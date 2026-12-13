import { useState, type FormEvent, type ReactNode } from 'react'
import axios from 'axios'
import { useQuery } from '@tanstack/react-query'
import type { SxProps, Theme } from '@mui/material'
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, Paper, Stack, Typography } from '@mui/material'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import Close from '@mui/icons-material/Close'
import Refresh from '@mui/icons-material/Refresh'
import { useDevice } from '@hooks/useDevice'
import getEndPoint from '@utility/getEndPoint'
import { useGetAuthorizationConfig } from '@hooks/useGetAuthorizationConfig'
import { HELPDESK_TEXT } from '@src/data/type/helpdeskConnection'

type Status = { allowHttp: boolean; configured: boolean; state: string; lastPoll?: string }
type Challenge = { attemptId: string; captcha: string }
const api = () => getEndPoint() + 'api/helpdesk/'

/**
 * Space taken by the app shell on phones (top bar + page title, bottom navigation).
 * On phones the dialogs are bottom sheets kept BETWEEN these two, so no part of
 * the dialog can hide behind the header or the bottom navigation.
 * Either set the CSS variables on :root from your layout, or tweak the fallbacks here.
 */
const SHELL_TOP = 'var(--app-top-offset, 96px)'
const SHELL_BOTTOM = 'var(--app-bottom-offset, 57px)'

const radius = { sheet: '24px', card: '16px', field: '14px', tile: '12px', pill: '999px' }

const fieldSx = { '& .MuiOutlinedInput-root': { borderRadius: radius.field } } as const
const alertSx = { borderRadius: radius.field } as const

const SheetHandle = () => (
    <Box
        aria-hidden
        sx={{ display: { xs: 'block', sm: 'none' }, width: 40, height: 4, borderRadius: 2, bgcolor: 'grey.400', mx: 'auto', mt: 1, mb: 0.25, flexShrink: 0 }}
    />
)

const SheetHeader = ({ id, title, icon, closeLabel, onClose, closeDisabled }: {
    id: string
    title: ReactNode
    icon: ReactNode
    closeLabel: string
    onClose: () => void
    closeDisabled?: boolean
}) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 1.5, sm: 3 }, py: { xs: 1, sm: 2 }, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
        <Box
            aria-hidden
            sx={{ width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: radius.tile, bgcolor: 'primary.main', color: 'primary.contrastText' }}
        >{icon}</Box>
        <Typography id={id} component="h2" variant="h6" sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: { xs: '1rem', sm: '1.2rem' }, textAlign: { xs: 'center', sm: 'start' } }}>
            {title}
        </Typography>
        <IconButton
            aria-label={closeLabel}
            disabled={closeDisabled}
            onClick={onClose}
            sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: radius.tile, bgcolor: 'action.hover' }}
        ><Close /></IconButton>
    </Box>
)

export default function HelpdeskConnection({ compact = false }: { compact?: boolean }) {
    const auth = useGetAuthorizationConfig()
    const { isMobile } = useDevice()
    const [login, setLogin] = useState(false)
    const [challenge, setChallenge] = useState<Challenge>()
    const [answer, setAnswer] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const status = useQuery({
        queryKey: ['bank-status'], queryFn: async () =>
            (await axios.get<Status>(api() + 'status', auth)).data, refetchInterval: 10000, retry: false
    })
    async function refresh() {
        setAnswer('')
        setChallenge(undefined)
        try { setChallenge((await axios.post<Challenge>(api() + 'login/start', {}, auth)).data) }
        catch (e) { setError(axios.isAxiosError(e) && e.response?.status === 429 ? HELPDESK_TEXT.retryCaptcha : HELPDESK_TEXT.captchaError) }
    }
    async function start() {
        setLogin(true); setBusy(true); setError('')
        try { await refresh() } finally { setBusy(false) }
    }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!challenge || busy) return
        const form = event.currentTarget
        const values = Object.fromEntries(new FormData(form))
            ; (form.elements.namedItem('password') as HTMLInputElement).value = ''
        setAnswer('')
        setBusy(true); setError('')
        try {
            await axios.post(api() + 'login/complete', { ...values, attemptId: challenge.attemptId }, auth)
            setLogin(false); setChallenge(undefined); await status.refetch()
        } catch { setError(HELPDESK_TEXT.loginError); await refresh() }
        finally { setBusy(false) }
    }
    const active = status.data?.state === 'Active'
    const statusLabel = status.isLoading ? HELPDESK_TEXT.checkingConnection : status.isError ? HELPDESK_TEXT.unknownConnection
        : active ? HELPDESK_TEXT.connected : HELPDESK_TEXT.loginRequired
    const responseCode = axios.isAxiosError(status.error) ? status.error.response?.status : undefined
    const statusError = responseCode === 401 ? HELPDESK_TEXT.sessionError
        : responseCode === 403 ? HELPDESK_TEXT.accessError
            : responseCode ? HELPDESK_TEXT.serverError(responseCode)
                : HELPDESK_TEXT.connectionError
    const problem = status.isError ? statusError
        : status.data && !status.data.configured ? HELPDESK_TEXT.configurationError
            : !active && status.data && !window.isSecureContext && !status.data.allowHttp ? HELPDESK_TEXT.httpsError : ''
    const lastPoll = status.data?.lastPoll
    // Phones: the dialog is a rounded bottom sheet that sits between the app header and the bottom nav.
    // Desktop: a normal centered dialog with rounded corners.
    const sheetRootSx: SxProps<Theme> = isMobile ? {
        '& .MuiDialog-container': {
            alignItems: 'flex-end',
            boxSizing: 'border-box',
            paddingTop: SHELL_TOP,
            paddingBottom: SHELL_BOTTOM,
        },
    } : {}
    const sheetPaperSx: SxProps<Theme> = {
        overflow: 'hidden',
        borderRadius: isMobile ? `${radius.sheet} ${radius.sheet} 0 0` : radius.sheet,
        ...(isMobile ? { m: 0, width: '100%', maxWidth: '100%', maxHeight: '100%' } : {}),
    }

    return <>
        {/* ───────── Status header ───────── */}
        <Paper variant="outlined" dir="rtl" sx={{ p: compact ? 1 : { xs: 1.25, sm: 1.5 }, mb: compact ? 0 : 1, borderRadius: radius.card, minWidth: 0 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={1}>
                <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
                    <AccountBalanceOutlined color="primary" aria-hidden />
                    <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                            <Typography fontWeight={700} sx={{ fontSize: { xs: '0.95rem', sm: '1rem' } }}>{HELPDESK_TEXT.serviceTitle}</Typography>
                            <Chip size="small" label={statusLabel} variant="outlined"
                                color={status.isError || status.isLoading ? 'default' : active ? 'success' : 'warning'} />
                        </Stack>
                        {lastPoll && !compact && <Typography variant="caption" color="text.secondary">{HELPDESK_TEXT.lastPoll}: {new Date(lastPoll).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' })}</Typography>}
                    </Box>
                </Stack>
                <Stack
                    direction="row" gap={1} alignItems="center" flexWrap="wrap"
                    sx={{
                        width: { xs: '100%', sm: 'auto' },
                        '& > button': { flex: { xs: '1 1 140px', sm: '0 0 auto' }, minHeight: { xs: 44, sm: 'auto' }, borderRadius: { xs: radius.pill, sm: radius.tile } },
                    }}
                >
                    {!active && !problem && status.data && <Button variant="contained" sx={{ fontSize: { xs: '0.8rem', sm: '1rem' } }} onClick={start}>{HELPDESK_TEXT.login}</Button>}
                </Stack>
            </Stack>
            {problem && <Alert sx={{ mt: 1, ...alertSx }} severity="warning" action={status.isError && <Button color="inherit" onClick={() => void status.refetch()}>{HELPDESK_TEXT.retry}</Button>}>{problem}</Alert>}
        </Paper>

        {/* ───────── Login dialog / sheet ───────── */}
        <Dialog
            open={login}
            onClose={() => { if (!busy) setLogin(false) }}
            fullWidth
            maxWidth="xs"
            dir="rtl"
            aria-labelledby="bank-login-title"
            sx={sheetRootSx}
            PaperProps={{ sx: sheetPaperSx }}
        >
            <SheetHandle />
            <SheetHeader
                id="bank-login-title"
                icon={<LockOutlined />}
                title={HELPDESK_TEXT.loginTitle}
                closeLabel={HELPDESK_TEXT.cancel}
                closeDisabled={busy}
                onClose={() => setLogin(false)}
            />
            <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
                <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, pt: { xs: 2, sm: 2.5 }, overscrollBehavior: 'contain' }}>
                    <Stack gap={2}>
                        <TextFieldComp autoFocus label={HELPDESK_TEXT.username} textFieldSx={fieldSx}
                            textFieldProps={{ required: true, name: 'username', autoComplete: 'username',
                                inputProps: { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }} />
                        <TextFieldComp type="password" label={HELPDESK_TEXT.password} textFieldSx={fieldSx}
                            textFieldProps={{ required: true, name: 'password', autoComplete: 'off' }} />
                        <Paper variant="outlined" sx={{ p: 1.25, borderRadius: radius.field }}>
                            <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center" minHeight={50}>
                                {challenge
                                    ? <Box component="img" src={challenge.captcha} alt={HELPDESK_TEXT.captchaImage} sx={{ width: { xs: 'min(200px, 62vw)', sm: 180 }, maxWidth: '70%', height: 'auto', objectFit: 'contain' }} />
                                    : busy ? <CircularProgress size={22} aria-label={HELPDESK_TEXT.captchaLoading} /> : <Typography variant="body2">{HELPDESK_TEXT.captchaUnavailable}</Typography>}
                                <IconButton disabled={busy} aria-label={HELPDESK_TEXT.newCaptcha} title={HELPDESK_TEXT.newCaptcha} onClick={start}><Refresh /></IconButton>
                            </Stack>
                        </Paper>
                        <TextFieldComp label={HELPDESK_TEXT.captchaInput} textFieldSx={fieldSx}
                            textFieldProps={{ required: true, name: 'captcha', autoComplete: 'off', value: answer,
                                inputProps: { dir: 'ltr', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }}
                            onChange={e => setAnswer(e.target.value)} />
                        {error && <Alert severity="error" sx={alertSx}>{error}</Alert>}
                    </Stack>
                </DialogContent>
                {/* Phones: two equal pill buttons side by side (cancel grey, submit primary) */}
                <DialogActions
                    sx={{
                        flexDirection: { xs: 'row-reverse', sm: 'row' },
                        gap: 1,
                        px: { xs: 1.5, sm: 2 },
                        py: 1.25,
                        borderTop: 1,
                        borderColor: 'divider',
                        '& > :not(:first-of-type)': { m: 0 },
                        '& .MuiButton-root': { flex: { xs: 1, sm: 'none' }, minHeight: { xs: 48, sm: 36 }, borderRadius: radius.pill },
                    }}
                >
                    <Button variant="contained" disableElevation type="submit" disabled={busy || !challenge}>{HELPDESK_TEXT.login}</Button>
                    <Button
                        variant={isMobile ? 'contained' : 'text'}
                        color={isMobile ? 'inherit' : 'primary'}
                        disableElevation
                        disabled={busy}
                        onClick={() => setLogin(false)}
                    >{HELPDESK_TEXT.cancel}</Button>
                </DialogActions>
            </Box>
        </Dialog>
    </>
}