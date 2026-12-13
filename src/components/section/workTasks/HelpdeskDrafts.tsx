import { useEffect, useMemo, useState, FormEvent, ReactNode } from 'react'
import axios from 'axios'
import { useQuery } from '@tanstack/react-query'
import type { SxProps, Theme } from '@mui/material'
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, InputAdornment, MenuItem, Paper, Skeleton, Stack, Typography } from '@mui/material'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import Close from '@mui/icons-material/Close'
import Refresh from '@mui/icons-material/Refresh'
import InboxOutlined from '@mui/icons-material/InboxOutlined'
import SearchIcon from '@mui/icons-material/Search'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import { useDevice } from '@hooks/useDevice'
import type { KioskSearchItem } from './KioskSearchField'
import getEndPoint from '@utility/getEndPoint'
import { useGetAuthorizationConfig } from '@hooks/useGetAuthorizationConfig'
import { DRAFT_TEXT } from '@src/data/type/helpdeskDraft'

export type BankDraft = {
    id: number; ticketCode: string; subject: string; plaqueNo: string; state: string
    departmentInfo?: { name: string; branchCode: number }; reportedAt?: string; pvCreateDate?: string
    kiosks?: KioskSearchItem[]; reportedIssue: string; description: string
}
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
const selectProps = { MenuProps: { PaperProps: { sx: { borderRadius: radius.field, maxHeight: '50dvh' } } } }
const alertSx = { borderRadius: radius.field } as const

// Chips wrap their text on narrow screens instead of overflowing the card
const chipSx = {
    height: 'auto',
    maxWidth: '100%',
    '& .MuiChip-label': { whiteSpace: 'normal', overflowWrap: 'anywhere', py: 0.375 },
} as const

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

const DraftDescription = ({ id, value }: { id: number; value: string }) => {
    const [expanded, setExpanded] = useState(false)
    const canExpand = value.length > 220 || value.split('\n').length > 3
    return (
        <Box>
            <Typography
                id={`bank-draft-description-${id}`}
                sx={{
                    whiteSpace: 'pre-line',
                    overflowWrap: 'anywhere',
                    fontSize: { xs: '0.875rem', sm: '1rem' },
                    ...(canExpand && !expanded ? {
                        display: '-webkit-box',
                        overflow: 'hidden',
                        WebkitBoxOrient: 'vertical',
                        WebkitLineClamp: 3,
                    } : {}),
                }}
            >
                {value}
            </Typography>
            {canExpand && (
                <Button
                    size="small"
                    aria-expanded={expanded}
                    aria-controls={`bank-draft-description-${id}`}
                    onClick={() => setExpanded((open) => !open)}
                    sx={{ mt: 0.25, minWidth: 0, p: 0, fontSize: '0.75rem' }}
                >
                    {expanded ? DRAFT_TEXT.showLess : DRAFT_TEXT.showMore}
                </Button>
            )}
        </Box>
    )
}

export default function HelpdeskDrafts({ review, version, show, setShow, loadOnMount = false, compact = false, extra }: {
    review: (draft: BankDraft) => void
    version: number
    show: boolean
    setShow: (open: boolean) => void
    loadOnMount?: boolean
    compact?: boolean
    extra?: ReactNode
}) {
    const auth = useGetAuthorizationConfig()
    const { isMobile } = useDevice()
    const [login, setLogin] = useState(false)
    const [page, setPage] = useState(0)
    const [challenge, setChallenge] = useState<Challenge>()
    const [answer, setAnswer] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [draftSearch, setDraftSearch] = useState('')
    const [draftState, setDraftState] = useState('')
    const [draftBranch, setDraftBranch] = useState('')
    useEffect(() => {
        setDraftState('')
        setDraftBranch('')
    }, [page])
    const status = useQuery({
        queryKey: ['bank-status'], queryFn: async () =>
            (await axios.get<Status>(api() + 'status', auth)).data, refetchInterval: 10000, retry: false
    })
    const drafts = useQuery({
        queryKey: ['bank-drafts', page, version], enabled: show || loadOnMount,
        queryFn: async () => (await axios.get<{ items: BankDraft[]; hasMore: boolean }>(api() + 'drafts?page=' + page, auth)).data,
        refetchInterval: 15000
    })
    async function refresh() {
        setAnswer('')
        setChallenge(undefined)
        try { setChallenge((await axios.post<Challenge>(api() + 'login/start', {}, auth)).data) }
        catch (e) { setError(axios.isAxiosError(e) && e.response?.status === 429 ? DRAFT_TEXT.retryCaptcha : DRAFT_TEXT.captchaError) }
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
        } catch { setError(DRAFT_TEXT.loginError); await refresh() }
        finally { setBusy(false) }
    }
    const active = status.data?.state === 'Active'
    const statusLabel = status.isLoading ? DRAFT_TEXT.checkingConnection : status.isError ? DRAFT_TEXT.unknownConnection
        : active ? DRAFT_TEXT.connected : DRAFT_TEXT.loginRequired
    const responseCode = axios.isAxiosError(status.error) ? status.error.response?.status : undefined
    const statusError = responseCode === 401 ? DRAFT_TEXT.sessionError
        : responseCode === 403 ? DRAFT_TEXT.accessError
            : responseCode ? DRAFT_TEXT.serverError(responseCode)
                : DRAFT_TEXT.connectionError
    const problem = status.isError ? statusError
        : status.data && !status.data.configured ? DRAFT_TEXT.configurationError
            : !active && status.data && !window.isSecureContext && !status.data.allowHttp ? DRAFT_TEXT.httpsError : ''
    const lastPoll = status.data?.lastPoll
    const pageDrafts = useMemo(() => drafts.data?.items ?? [], [drafts.data?.items])
    const states = useMemo(() => [...new Set(pageDrafts.map((draft) => draft.state).filter(Boolean))], [pageDrafts])
    const branches = useMemo(() => {
        const byCode = new Map<string, string>()
        pageDrafts.forEach((draft) => {
            const code = draft.departmentInfo?.branchCode
            if (code !== undefined && code !== null) {
                byCode.set(String(code), `${draft.departmentInfo?.name ?? ''} (${code})`)
            }
        })
        return [...byCode.entries()]
    }, [pageDrafts])
    const visibleDrafts = useMemo(() => {
        const query = draftSearch.trim().toLocaleLowerCase()
        return pageDrafts.filter((draft) => {
            if (draftState && draft.state !== draftState) return false
            if (draftBranch && String(draft.departmentInfo?.branchCode ?? '') !== draftBranch) return false
            if (!query) return true
            return [
                draft.ticketCode, draft.subject, draft.reportedIssue, draft.plaqueNo,
                draft.departmentInfo?.name, draft.departmentInfo?.branchCode,
            ].some((value) => String(value ?? '').toLocaleLowerCase().includes(query))
        })
    }, [draftBranch, draftSearch, draftState, pageDrafts])
    const retry = <Button size="small" color="inherit" onClick={() => void drafts.refetch()}>{DRAFT_TEXT.retry}</Button>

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
    const pillBtn = { borderRadius: radius.pill, minHeight: { xs: 44, sm: 36 }, px: 2.5 } as const

    return <>
        {/* ───────── Status header ───────── */}
      
        <>
              {/* ───────── Status header: دو کادر جدا ───────── */}
        <Stack
            dir="rtl"
            direction={{ xs: 'column', md: 'row' }}
            alignItems="stretch"
            gap={1}
            sx={{ mb: compact ? 0 : 1, minWidth: 0 }}
        >
            {/* کادر ۱ (سمت راست): دکمه‌های جدید */}
            {extra && (
                <Paper
                    variant="outlined"
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        p: compact ? 1 : { xs: 1.25, sm: 1.5 },
                        borderRadius: radius.card,
                    }}
                >
                    {extra}
                </Paper>
            )}

            {/* کادر ۲ (سمت چپ): میز خدمت + پیش‌نویس‌ها + ورود به بانک */}
            <Paper
                variant="outlined"
                sx={{
                    minWidth: 0,
                    flexShrink: 0,
                    p: compact ? 1 : { xs: 1.25, sm: 1.5 },
                    borderRadius: radius.card,
                }}
            >
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ xs: 'stretch', sm: 'center' }}
                    gap={{ xs: 1, sm: 2 }}
                    sx={{ height: '100%' }}
                >
                    <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
                        <AccountBalanceOutlined color="primary" aria-hidden />
                        <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
                                <Typography fontWeight={700} sx={{ fontSize: { xs: '0.95rem', sm: '1rem' } }}>{DRAFT_TEXT.serviceTitle}</Typography>
                                <Chip size="small" label={statusLabel} variant="outlined"
                                    color={status.isError || status.isLoading ? 'default' : active ? 'success' : 'warning'} />
                            </Stack>
                            {lastPoll && !compact && <Typography variant="caption" color="text.secondary">{DRAFT_TEXT.lastPoll}: {new Date(lastPoll).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' })}</Typography>}
                        </Box>
                    </Stack>
                    <Stack
                        direction="row" gap={1} alignItems="center" flexWrap="wrap"
                        sx={{
                            width: { xs: '100%', sm: 'auto' },
                            '& > button': { flex: { xs: '1 1 140px', sm: '0 0 auto' }, minHeight: { xs: 44, sm: 'auto' }, borderRadius: { xs: radius.pill, sm: radius.tile } },
                        }}
                    >
                        <Button variant={active ? 'contained' : 'outlined'} sx={{ fontSize: { xs: '0.8rem', sm: '1rem' } }} onClick={() => { setPage(0); setShow(true) }}>
                            {DRAFT_TEXT.bankDrafts}{loadOnMount && drafts.data ? ` (${drafts.data.items.length.toLocaleString('fa-IR')}${drafts.data.hasMore ? '+' : ''})` : ''}
                        </Button>
                        {!active && !problem && status.data && <Button variant="contained" sx={{ fontSize: { xs: '0.8rem', sm: '1rem' } }} onClick={start}>{DRAFT_TEXT.login}</Button>}
                    </Stack>
                </Stack>
            </Paper>
        </Stack>

        {/* پیام خطا زیر هر دو کادر، تمام عرض */}
        {problem && (
            <Alert sx={{ mb: 1, ...alertSx }} severity="warning" action={status.isError && <Button color="inherit" onClick={() => void status.refetch()}>{DRAFT_TEXT.retry}</Button>}>
                {problem}
            </Alert>
        )}
        </>

        {/* ───────── Drafts dialog / sheet ───────── */}
        <Dialog
            open={show}
            onClose={() => setShow(false)}
            fullWidth
            maxWidth="md"
            dir="rtl"
            aria-labelledby="bank-drafts-title"
            sx={sheetRootSx}
            PaperProps={{ sx: sheetPaperSx }}
        >
            <SheetHandle />
            <SheetHeader
                id="bank-drafts-title"
                icon={<AccountBalanceOutlined />}
                closeLabel={DRAFT_TEXT.closeDrafts}
                onClose={() => setShow(false)}
                title={<>
                    {DRAFT_TEXT.draftsTitle}
                    {drafts.data && <Typography component="span" variant="body2" color="text.secondary"> · {pageDrafts.length.toLocaleString('fa-IR')}{drafts.data.hasMore ? '+' : ''}</Typography>}
                </>}
            />
            <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, pt: { xs: 0, sm: 2 }, pb: { xs: 1.5, sm: 2 }, overscrollBehavior: 'contain' }}>
                <Stack gap={1.5}>
                    {/* Filters stay pinned to the top while the list scrolls on phones */}
                    <Box
                        sx={{
                            position: { xs: 'sticky', sm: 'static' },
                            top: 0,
                            zIndex: 2,
                            bgcolor: 'background.paper',
                            pt: { xs: 1.25, sm: 0 },
                            pb: { xs: 0.75, sm: 0 },
                            mx: { xs: -1.5, sm: 0 },
                            px: { xs: 1.5, sm: 0 },
                        }}
                    >
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                    xs: 'repeat(2, minmax(0, 1fr))',
                                    sm: 'minmax(240px, 1.5fr) repeat(2, minmax(150px, 1fr))',
                                },
                                gap: 1,
                                '& .MuiFormControl-root': { minWidth: 0 },
                            }}
                        >
                            <TextFieldComp
                                label={DRAFT_TEXT.search}
                                textFieldProps={{ size: 'small', value: draftSearch, inputProps: { enterKeyHint: 'search' } }}
                                onChange={event => setDraftSearch(event.target.value)}
                                sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
                                textFieldSx={fieldSx}
                                InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
                            />
                            <TextFieldComp
                                label={DRAFT_TEXT.stateFilter}
                                textFieldProps={{ select: true, size: 'small', value: draftState, SelectProps: selectProps }}
                                onChange={event => setDraftState(event.target.value)}
                                textFieldSx={fieldSx}
                            >
                                <MenuItem value="">{DRAFT_TEXT.allStates}</MenuItem>
                                {states.map((state) => <MenuItem key={state} value={state}>{state}</MenuItem>)}
                            </TextFieldComp>
                            <TextFieldComp
                                label={DRAFT_TEXT.branchFilter}
                                textFieldProps={{ select: true, size: 'small', value: draftBranch, SelectProps: selectProps }}
                                onChange={event => setDraftBranch(event.target.value)}
                                textFieldSx={fieldSx}
                            >
                                <MenuItem value="">{DRAFT_TEXT.allBranches}</MenuItem>
                                {branches.map(([code, label]) => <MenuItem key={code} value={code}>{label}</MenuItem>)}
                            </TextFieldComp>
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{DRAFT_TEXT.pageFilterNote}</Typography>
                    </Box>

                    {drafts.isLoading && <Stack gap={1.25} role="status" aria-label={DRAFT_TEXT.loading} py={1}>
                        {Array.from({ length: 3 }).map((_, index) => <Skeleton key={index} variant="rounded" height={isMobile ? 132 : 118} sx={{ borderRadius: radius.card }} />)}
                    </Stack>}
                    {drafts.isError && <Alert severity="error" sx={alertSx} action={retry}>{DRAFT_TEXT.draftsError}</Alert>}
                    {!drafts.isError && drafts.data?.items.length === 0 && <Stack alignItems="center" gap={1} py={{ xs: 4, sm: 5 }}>
                        <InboxOutlined color="action" fontSize="large" />
                        <Typography textAlign="center">{page ? DRAFT_TEXT.emptyPage : DRAFT_TEXT.emptyAll}</Typography>
                        <Button size="small" sx={{ borderRadius: radius.pill }} disabled={drafts.isFetching} onClick={() => void drafts.refetch()}>{DRAFT_TEXT.refreshDrafts}</Button>
                    </Stack>}
                    {!drafts.isError && pageDrafts.length > 0 && visibleDrafts.length === 0 && (
                        <Stack alignItems="center" gap={1} py={4}>
                            <InboxOutlined color="action" fontSize="large" />
                            <Typography textAlign="center">{DRAFT_TEXT.noMatches}</Typography>
                        </Stack>
                    )}

                    {visibleDrafts.map(d => <Paper component="article" variant="outlined" key={d.id} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: radius.card, minWidth: 0 }}>
                        <Stack gap={1}>
                            {/* Title + ticket code: stacked on phones so a long subject can use the full width */}
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                justifyContent="space-between"
                                alignItems={{ xs: 'flex-start', sm: 'baseline' }}
                                gap={{ xs: 0.25, sm: 1 }}
                            >
                                <Typography component="h3" fontWeight={700} sx={{ fontSize: { xs: '0.95rem', sm: '1rem' }, overflowWrap: 'anywhere', minWidth: 0 }}>
                                    {d.subject || DRAFT_TEXT.bankRequest}
                                </Typography>
                                <Typography variant="body2" dir="ltr" color="text.secondary" sx={{ flexShrink: 0 }}>{d.ticketCode || d.id}</Typography>
                            </Stack>
                            {d.reportedIssue && <DraftDescription id={d.id} value={d.reportedIssue} />}
                            <Stack direction="row" flexWrap="wrap" gap={0.75}>
                                {d.departmentInfo && <Chip size="small" variant="outlined" sx={chipSx} icon={<PlaceOutlinedIcon />} label={<>{DRAFT_TEXT.branch}: {d.departmentInfo.name} (<bdi dir="ltr">{d.departmentInfo.branchCode}</bdi>)</>} />}
                                {d.plaqueNo && <Chip size="small" variant="outlined" sx={chipSx} label={<>{DRAFT_TEXT.plate}: <bdi dir="ltr">{d.plaqueNo}</bdi></>} />}
                                {d.pvCreateDate && <Chip size="small" variant="outlined" sx={chipSx} icon={<AccessTimeOutlinedIcon />} label={<>{DRAFT_TEXT.reportedAt}: <bdi dir="ltr">{d.pvCreateDate}</bdi></>} />}
                            </Stack>
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                alignItems={{ xs: 'stretch', sm: 'center' }}
                                justifyContent="space-between"
                                gap={1}
                            >
                                {d.state && <Chip size="small" color="info" sx={{ ...chipSx, alignSelf: { xs: 'flex-start', sm: 'center' } }} label={`${DRAFT_TEXT.bankStatus}: ${d.state}`} />}
                                <Button
                                    size={isMobile ? 'medium' : 'small'}
                                    variant="outlined"
                                    sx={{ ...pillBtn, minHeight: { xs: 44, sm: 30 }, ml: { sm: 'auto' } }}
                                    onClick={() => { setShow(false); review(d) }}
                                >{DRAFT_TEXT.review}</Button>
                            </Stack>
                        </Stack>
                    </Paper>)}
                </Stack>
            </DialogContent>
            {(page > 0 || drafts.data?.hasMore) && <DialogActions
                sx={{
                    justifyContent: 'space-between',
                    gap: 1,
                    px: { xs: 1.5, sm: 2 },
                    py: 1,
                    borderTop: 1,
                    borderColor: 'divider',
                    '& .MuiButton-root': { minWidth: 0, borderRadius: radius.pill, minHeight: { xs: 44, sm: 36 } },
                }}
            >
                <Button disabled={!page} onClick={() => setPage(page - 1)}>{DRAFT_TEXT.previousPage}</Button>
                <Typography variant="body2" noWrap>{DRAFT_TEXT.page} {(page + 1).toLocaleString('fa-IR')}</Typography>
                <Button disabled={!drafts.data?.hasMore} onClick={() => setPage(page + 1)}>{DRAFT_TEXT.nextPage}</Button>
            </DialogActions>}
        </Dialog>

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
                title={DRAFT_TEXT.loginTitle}
                closeLabel={DRAFT_TEXT.cancel}
                closeDisabled={busy}
                onClose={() => setLogin(false)}
            />
            <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
                <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, pt: { xs: 2, sm: 2.5 }, overscrollBehavior: 'contain' }}>
                    <Stack gap={2}>
                        <TextFieldComp autoFocus label={DRAFT_TEXT.username} textFieldSx={fieldSx}
                            textFieldProps={{
                                required: true, name: 'username', autoComplete: 'username',
                                inputProps: { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
                            }} />
                        <TextFieldComp type="password" label={DRAFT_TEXT.password} textFieldSx={fieldSx}
                            textFieldProps={{ required: true, name: 'password', autoComplete: 'off' }} />
                        <Paper variant="outlined" sx={{ p: 1.25, borderRadius: radius.field }}>
                            <Stack direction="row" gap={1} justifyContent="space-between" alignItems="center" minHeight={50}>
                                {challenge
                                    ? <Box component="img" src={challenge.captcha} alt={DRAFT_TEXT.captchaImage} sx={{ width: { xs: 'min(200px, 62vw)', sm: 180 }, maxWidth: '70%', height: 'auto', objectFit: 'contain' }} />
                                    : busy ? <CircularProgress size={22} aria-label={DRAFT_TEXT.captchaLoading} /> : <Typography variant="body2">{DRAFT_TEXT.captchaUnavailable}</Typography>}
                                <IconButton disabled={busy} aria-label={DRAFT_TEXT.newCaptcha} title={DRAFT_TEXT.newCaptcha} onClick={start}><Refresh /></IconButton>
                            </Stack>
                        </Paper>
                        <TextFieldComp label={DRAFT_TEXT.captchaInput} textFieldSx={fieldSx}
                            textFieldProps={{
                                required: true, name: 'captcha', autoComplete: 'off', value: answer,
                                inputProps: { dir: 'ltr', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
                            }}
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
                    <Button variant="contained" disableElevation type="submit" disabled={busy || !challenge}>{DRAFT_TEXT.login}</Button>
                    <Button
                        variant={isMobile ? 'contained' : 'text'}
                        color={isMobile ? 'inherit' : 'primary'}
                        disableElevation
                        disabled={busy}
                        onClick={() => setLogin(false)}
                    >{DRAFT_TEXT.cancel}</Button>
                </DialogActions>
            </Box>
        </Dialog>
    </>
}