/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react'
import { Alert, Box, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link, Stack, Typography } from '@mui/material'
import Button from '@mui/material/Button'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import { QRCodeSVG } from 'qrcode.react'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import { useGetData } from '@hooks/useGetData'
import { usePostData } from '@hooks/usePostData'
import { snackbarOpenType } from '@type/snackbarOpen'
import { ResType } from '@type/resType'
import { num } from '@components/section/statements/statementFormat'
import { nameOf, PERSONNEL_TYPES } from '@src/data/type/lookups'

type Props = {
    open: boolean
    close: () => void
    snackbarOpen: snackbarOpenType
    /** empty = the signed-in user; a number = a user an administrator is linking */
    userID?: number
    userName?: string
    assignee?: { taskID: number; personnelID: number }
    invitePersonnel?: boolean
}

const btnSx = { height: 'auto', minHeight: 38, px: 2.5, py: 1, fontSize: 14, whiteSpace: 'nowrap', gap: 0.5 } as const

type LinkInfo = { code: string; link: string; expiresAt: string }
type PersonnelOption = { id: number; name: string; personnelType: number }

/**
 * Links a Bale chat to a login. The user presses "make QR code", scans it with Bale, Bale opens the bot, and the bot ties that chat to the login.
 * The server sets the expiry. While the QR is on screen the dialog checks every 3 seconds and says when the link is made.
 */
const BaleLinkDialog = ({ open, close, snackbarOpen, userID, userName, assignee, invitePersonnel = false }: Props) => {
    const [person, setPerson] = useState<PersonnelOption | null>(null)
    const personnelMode = invitePersonnel || Boolean(assignee)
    const personnelID = assignee?.personnelID ?? person?.id
    const self = userID === undefined && !personnelMode
    const status = useGetData<any>('api/Bale/Status', 'bale-status', { enabled: open && (self || personnelMode) })
    const directory = useGetData<PersonnelOption[]>('api/Bale/InvitationPersonnel', 'bale-invitation-personnel', { enabled: open && invitePersonnel })
    const personnelStatus = useGetData<{ personnelID?: number; status: string }>(
        assignee ? `api/Bale/TaskAssignee/${assignee.taskID}` : `api/Bale/PersonnelLinkStatus/${personnelID}`,
        assignee ? 'bale-task-assignee' : 'bale-personnel-link-status',
        { enabled: open && personnelID !== undefined, ids: [String(assignee?.taskID ?? personnelID)] },
    )
    const accounts = useGetData<any[]>('api/Bale/Accounts', 'bale-accounts', { enabled: open && userID !== undefined })
    const create = usePostData<{ userID?: number }, ResType & { value?: LinkInfo }>(
        assignee ? `api/Bale/CreateAssigneeLinkCode/${assignee.taskID}/${assignee.personnelID}`
            : invitePersonnel ? `api/Bale/CreatePersonnelLinkCode/${personnelID}` : 'api/Bale/CreateLinkCode',
        'bale-create-code',
    )
    const unlink = usePostData<{ userID?: number }, ResType>('api/Bale/Unlink', 'bale-unlink')
    const [info, setInfo] = useState<LinkInfo | null>(null)
    const [now, setNow] = useState(Date.now())

    const enabled = (!self && !personnelMode) || status.data?.value?.enabled !== false
    const actualPerson = personnelStatus.data?.value
    const personConfirmed = personnelID !== undefined && actualPerson?.personnelID === personnelID
    const linked: boolean = personnelMode
        ? personConfirmed && (actualPerson?.status === 'ready' || actualPerson?.status === 'notifications_off')
        : self ? !!status.data?.value?.linked : !!accounts.data?.value?.find((a) => a.userID === userID)?.linked
    const linkedName: string | undefined = personnelMode ? undefined
        : self ? status.data?.value?.displayName : accounts.data?.value?.find((a) => a.userID === userID)?.displayName
    const refetch = () => (personnelMode ? personnelStatus.refetch() : self ? status.refetch() : accounts.refetch())

    // while a QR code is shown: a clock for the countdown, and a check for the link every 3 seconds
    useEffect(() => {
        if (!open || !info) return
        const tick = setInterval(() => setNow(Date.now()), 1000)
        const poll = setInterval(() => { refetch() }, 3000)
        return () => { clearInterval(tick); clearInterval(poll) }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, info])

    useEffect(() => {
        if (info && linked) {
            setInfo(null)
            snackbarOpen('ارتباط با بله برقرار شد', SNACKBAR_SEVERITIES.SUCCESS)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [linked])

    const closeAll = () => { setInfo(null); close() }

    const make = () =>
        create.mutateAsync({ userID }).then((res) => {
            if (res.error === 0 && res.value) { setInfo(res.value); setNow(Date.now()) }
            else snackbarOpen(res.errorMessage || 'ساخت کد انجام نشد', SNACKBAR_SEVERITIES.ERROR)
        }).catch((e: Error) => snackbarOpen(e.message, SNACKBAR_SEVERITIES.ERROR))

    // the link can be sent to the person (message, e-mail). The clipboard API needs a secure page and may be refused, so the older
    // "select and copy" way (inside the dialog, which keeps the focus) is the second try, and a failure says so instead of staying silent
    const copy = (e: React.MouseEvent<HTMLElement>) => {
        if (!info) return
        const ok = () => snackbarOpen('لینک کپی شد', SNACKBAR_SEVERITIES.SUCCESS)
        const fail = () => snackbarOpen('کپی انجام نشد. لینک را از «باز کردن در بله» با کلیک راست کپی کنید.', SNACKBAR_SEVERITIES.ERROR)
        // the event's target is gone once the handler returns, so the dialog element is taken now
        const host = (e.currentTarget.closest('[role="dialog"]') as HTMLElement | null) ?? document.body
        const old = () => {
            const t = document.createElement('textarea')
            t.value = info.link
            t.style.position = 'fixed'
            t.style.opacity = '0'
            host.appendChild(t)
            t.focus()
            t.select()
            let done = false
            try { done = document.execCommand('copy') } catch { done = false }
            host.removeChild(t)
            if (done) ok(); else fail()
        }
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(info.link).then(ok, old)
        else old()
    }

    const cut = () =>
        unlink.mutateAsync({ userID }).then((res) => {
            if (res.error === 0) { snackbarOpen('ارتباط قطع شد', SNACKBAR_SEVERITIES.SUCCESS); setInfo(null); refetch() }
            else snackbarOpen(res.errorMessage || 'قطع ارتباط انجام نشد', SNACKBAR_SEVERITIES.ERROR)
        }).catch((e: Error) => snackbarOpen(e.message, SNACKBAR_SEVERITIES.ERROR))

    const secondsLeft = info ? Math.max(0, Math.ceil((new Date(info.expiresAt).getTime() - now) / 1000)) : 0
    const loading = personnelMode ? status.isLoading || personnelStatus.isLoading : self ? status.isLoading : accounts.isLoading
    const hoursLeft = Math.floor(secondsLeft / 3600)
    const timeLeft = [hoursLeft, Math.floor(secondsLeft / 60) % 60, secondsLeft % 60]
        .slice(hoursLeft > 0 ? 0 : 1)
        .map((part) => part.toLocaleString('fa-IR', { minimumIntegerDigits: 2, useGrouping: false }))
        .join(':')

    return (
        <Dialog open={open} onClose={closeAll} fullWidth maxWidth="sm">
            <DialogTitle>{assignee ? 'دعوت مسئول به بله' : invitePersonnel ? 'دعوت پرسنل به بله' : 'ارتباط با بله'}{userName ? ` - ${userName}` : ''}</DialogTitle>
            <DialogContent>
                {invitePersonnel && (
                    <Stack gap={1} sx={{ pt: 1, mb: person ? 2 : 0 }}>
                        <AutoCompleteComp
                            label="انتخاب تکنسین یا پیمانکار"
                            options={(directory.data?.value ?? []).map((option) => ({
                                ...option,
                                name: `${option.name} · ${nameOf(PERSONNEL_TYPES, option.personnelType)} · #${num(option.id)}`,
                            }))}
                            selectedValue={person}
                            onSelectionChange={(selected) => { setPerson(selected); setInfo(null) }}
                            disabled={create.isPending || directory.isLoading}
                            helperText={directory.isLoading ? 'در حال بارگذاری پرسنل…' : undefined}
                            noOptionsText="فردی پیدا نشد"
                        />
                        {(directory.isError || Boolean(directory.data?.error)) && (
                            <Alert severity="error" action={<Button variant="cancel" sx={btnSx} onClick={() => void directory.refetch()}>تلاش مجدد</Button>}>
                                فهرست پرسنل بارگذاری نشد.
                            </Alert>
                        )}
                    </Stack>
                )}
                {loading ? (
                    <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}><CustomCircularProgress thickness={2} size={36} /></Box>
                ) : !enabled ? (
                    <Alert severity="info">ربات بله هنوز روی سرور راه‌اندازی نشده است. از مدیر سیستم بخواهید توکن ربات را تنظیم کند.</Alert>
                ) : invitePersonnel && !person ? null
                : personnelMode && !personConfirmed ? (
                    <Alert severity="warning">{assignee ? 'مسئول دستورکار تأیید نشد. صفحهٔ دستورکار را دوباره بارگذاری کنید.' : 'وضعیت اتصال این فرد بررسی نشد.'}</Alert>
                ) : (
                    <Stack gap={2} alignItems="center" sx={{ pt: 1 }}>
                        <Stack direction="row" gap={1} alignItems="center">
                            <Typography variant="body2">وضعیت:</Typography>
                            {linked ? <Chip color="success" size="small" label={linkedName ? `متصل (${linkedName})` : 'متصل'} /> : <Chip size="small" label="متصل نیست" />}
                        </Stack>

                        {info ? (
                            <>
                                <Box sx={{ p: 1.5, bgcolor: '#fff', borderRadius: 2, border: '1px solid', borderColor: 'divider', lineHeight: 0 }}>
                                    <QRCodeSVG value={info.link} size={200} level="M" />
                                </Box>
                                <Typography variant="body2" align="center">
                                    کد QR را با برنامه‌ی بله اسکن کنید و در گفتگوی ربات «شروع» را بزنید.
                                </Typography>
                                <Typography variant="body2" color={secondsLeft > 0 ? 'text.secondary' : 'error'}>
                                    {secondsLeft > 0 ? <>اعتبار کد: <bdi dir="ltr">{timeLeft}</bdi></> : 'کد منقضی شد. دوباره بسازید.'}
                                </Typography>
                                <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap" justifyContent="center">
                                    <Link href={info.link} target="_blank" rel="noopener" variant="body2">باز کردن در بله (روی همین دستگاه)</Link>
                                    <Button variant="cancel" size="small" onClick={copy} startIcon={<ContentCopyIcon fontSize="small" />} sx={btnSx} disabled={secondsLeft === 0}>کپی لینک</Button>
                                </Stack>
                                <Typography variant="caption" color="text.secondary" align="center">
                                    لینک را فقط برای خودِ این کاربر بفرستید؛ هر کس اول باز کند به همین حساب وصل می‌شود.
                                </Typography>
                            </>
                        ) : (
                            <Typography variant="body2" color="text.secondary" align="center">
                                {personnelMode
                                    ? linked ? 'این فرد به بله متصل است.' : 'کد QR یا لینک دعوت را در اختیار فرد انتخاب‌شده قرار دهید.'
                                    : linked
                                    ? 'اعلان‌ها و فعالیت‌ها از طریق ربات بله ارسال می‌شود. برای وصل کردن به گفتگوی دیگر یک کد QR تازه بسازید.'
                                    : 'با اتصال به ربات بله، اعلان‌های فعالیت‌ها را می‌گیرید و می‌توانید وضعیت فعالیت را تغییر دهید، فرم PDF بگیرید و فایل پیوست کنید.'}
                            </Typography>
                        )}
                    </Stack>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
                <Button variant="cancel" onClick={closeAll} sx={btnSx}>بستن</Button>
                {enabled && linked && !personnelMode && <Button variant="cancel" onClick={cut} disabled={unlink.isPending} sx={btnSx}>قطع ارتباط</Button>}
                {enabled && (!personnelMode || !linked) && (
                    <Button variant="main" onClick={make} disabled={create.isPending || loading || (personnelMode && !personConfirmed)} sx={btnSx}>
                        {create.isPending ? <CustomCircularProgress size={18} color="white.0" /> : info ? 'ساخت کد تازه' : linked ? 'اتصال به گفتگوی دیگر' : 'ساخت کد QR'}
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    )
}

export default BaleLinkDialog
