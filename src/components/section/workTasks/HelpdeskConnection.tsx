import { useId, useState, type FormEvent } from 'react'
import axios from 'axios'
import { useQuery } from '@tanstack/react-query'
import SimpleInfoDialog from '@components/general/SimpleInfoDialog'
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined'
import Refresh from '@mui/icons-material/Refresh'
import { useDevice } from '@hooks/useDevice'
import getEndPoint from '@utility/getEndPoint'
import { useGetAuthorizationConfig } from '@hooks/useGetAuthorizationConfig'
import { HELPDESK_TEXT } from '@src/data/type/helpdeskConnection'

type Status = { allowHttp: boolean; configured: boolean; state: string; lastPoll?: string }
type Challenge = { attemptId: string; captcha: string }
const api = () => getEndPoint() + 'api/helpdesk/'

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
    const formID = useId()
    const primary = isMobile ? 'confirmMobile' : 'main'
    const secondary = isMobile ? 'cancelMobile' : 'cancel'
    const close = () => { if (!busy) setLogin(false) }

    return <>
        {/* ───────── Status header ───────── */}
        <Paper variant="outlined" dir="rtl" sx={{ p: compact ? 1 : { xs: 1.25, sm: 1.5 }, mb: compact ? 0 : 1, minWidth: 0 }}>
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
                {!active && !problem && status.data && <Button variant={primary} onClick={start}>{HELPDESK_TEXT.login}</Button>}
            </Stack>
            {problem && <Alert sx={{ mt: 1 }} severity="warning" action={status.isError && <Button variant={secondary} onClick={() => void status.refetch()}>{HELPDESK_TEXT.retry}</Button>}>{problem}</Alert>}
        </Paper>

        <SimpleInfoDialog open={login} onClose={close} title={HELPDESK_TEXT.loginTitle} dialogWidth={440}
            customContent={
                <Box component="form" id={formID} onSubmit={submit}>
                    <Stack gap={2}>
                        <TextFieldComp autoFocus label={HELPDESK_TEXT.username}
                            textFieldProps={{ required: true, name: 'username', autoComplete: 'username',
                                inputProps: { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }} />
                        <TextFieldComp type="password" label={HELPDESK_TEXT.password}
                            textFieldProps={{ required: true, name: 'password', autoComplete: 'off' }} />
                        <Paper variant="outlined" sx={{ p: 1.25 }}>
                            <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center" minHeight={50}>
                                {challenge
                                    ? <Box component="img" src={challenge.captcha} alt={HELPDESK_TEXT.captchaImage} sx={{ width: { xs: 'min(200px, 62vw)', sm: 180 }, maxWidth: '70%', height: 'auto', objectFit: 'contain' }} />
                                    : busy ? <CircularProgress size={22} aria-label={HELPDESK_TEXT.captchaLoading} /> : <Typography variant="body2">{HELPDESK_TEXT.captchaUnavailable}</Typography>}
                                <Button type="button" variant={secondary} disabled={busy} aria-label={HELPDESK_TEXT.newCaptcha} title={HELPDESK_TEXT.newCaptcha} onClick={start}><Refresh /></Button>
                            </Stack>
                        </Paper>
                        <TextFieldComp label={HELPDESK_TEXT.captchaInput}
                            textFieldProps={{ required: true, name: 'captcha', autoComplete: 'off', value: answer,
                                inputProps: { dir: 'ltr', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } }}
                            onChange={e => setAnswer(e.target.value)} />
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </Box>
            }
            actions={
                <Stack direction="row" gap={1} justifyContent="flex-end">
                    <Button variant={secondary} disabled={busy} onClick={close}>{HELPDESK_TEXT.cancel}</Button>
                    <Button variant={primary} type="submit" form={formID} disabled={busy || !challenge}>{HELPDESK_TEXT.login}</Button>
                </Stack>
            }
        />
    </>
}
