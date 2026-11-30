/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { Box, Button, Chip, IconButton, Paper, Stack, Tab, Tabs, Typography } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import EditIcon from '@mui/icons-material/Edit'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn'
import PaymentsIcon from '@mui/icons-material/Payments'
import EditCalendarIcon from '@mui/icons-material/EditCalendar'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import BusinessIcon from '@mui/icons-material/Business'
import AtmIcon from '@mui/icons-material/Atm'
import EngineeringIcon from '@mui/icons-material/Engineering'
import LockIcon from '@mui/icons-material/Lock'
import { SNACKBAR_SEVERITIES, withSnackbar } from '@components/hoc/withSnackbar'
import { snackbarOpenType } from '@type/snackbarOpen'
import GeneralDialog from '@components/general/GeneralDialog'
import GeneralConfirmDialog from '@components/general/GeneralConfirmDialog'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import WorkTaskStateChip from '@components/section/workTasks/WorkTaskStateChip'
import WorkTaskInfoTab from '@components/section/workTasks/WorkTaskInfoTab'
import WorkTaskCostsTab from '@components/section/workTasks/WorkTaskCostsTab'
import WorkTaskLogTab from '@components/section/workTasks/WorkTaskLogTab'
import WorkTaskAttachmentsTab from '@components/section/workTasks/WorkTaskAttachmentsTab'
import { num } from '@components/section/statements/statementFormat'
import WorkTaskDetailsDialog from '@components/section/workTasks/WorkTaskDetailsDialog'
import {
    buildAssignForm, buildChangeStateForm, buildCorrectDatesForm, buildPaymentForm, buildReplacePartForm, buildWorkTaskEditForm,
} from '@src/data/dialogArrays/workTaskForm'
import { isTaskClosed, TASK_TRANSITIONS, TASK_TYPES } from '@src/data/type/lookups'
import { useWorkTaskLookups } from '@hooks/useWorkTaskLookups'
import { useGetData } from '@hooks/useGetData'
import { usePutData } from '@hooks/usePutData'
import { useUserScope } from '@hooks/useUserScope'
import { useAccessCheck } from '@utility/accessCheck'
import { useDevice } from '@hooks/useDevice'
import { sizeConverter } from '@utility/sizeConverter'
import { buildPayload } from '@utility/buildPayload'

export const Route = createFileRoute('/(workTasks)/workTaskDetail/$workTaskId')({
    component: withSnackbar(WorkTaskDetail),
    staticData: { breadcrumb: 'مشخصات دستورکار' },
})

// ---- این سه عدد را با پروژه‌ات هماهنگ کن (فقط موبایل) ----
// فاصله‌ی بالای صفحه تا شروع محتوا (AppBar + breadcrumb + ...)؛ در اسکرین‌شات حدود ۱۲۳
const MOBILE_TOP_OFFSET = 123
// ارتفاع واقعی BottomNav؛ در اسکرین‌شات حدود ۵۷-۶۰
const BOTTOM_NAV_HEIGHT = 60
// فاصله‌ی بین انتهای محتوا و BottomNav
const BOTTOM_NAV_GAP = 16

type Dialog =
    | { kind: 'edit' | 'details' | 'assign' | 'dates' | 'payment' | 'form' | 'part' }
    | { kind: 'state'; transition: (typeof TASK_TRANSITIONS)[number] }
    | null

function WorkTaskDetail({ snackbarOpen }: { snackbarOpen: snackbarOpenType }) {
    const { workTaskId } = Route.useParams()
    const id = Number(workTaskId)
    const navigate = useNavigate()
    const { isMobile } = useDevice()
    const { accessCheck, canPerform } = useAccessCheck()
    const { isCustomer, isFieldTechnician, personnelID } = useUserScope()
    const lookups = useWorkTaskLookups()

    // انتخاب مقدار: موبایل / دسکتاپ (به‌جای breakpoint، با همان isMobile که BottomNav استفاده می‌کند)
    const r = (m: any, d: any) => (isMobile ? m : d)

    const taskQuery = useGetData<any>(`api/WorkTask/GetWorkTask/${id}`, 'worktask-detail', { ids: [String(id)] })
    const t = taskQuery.data?.value

    const [tab, setTab] = useState<'info' | 'costs' | 'files' | 'log'>('info')
    const [dialog, setDialog] = useState<Dialog>(null)
    const [refreshKey, setRefreshKey] = useState(0)

    // "replace part": the part comes from the TECHNICIAN's own stock (the logged-in technician, else the one the task is assigned to)
    const partTechID: number | null = (isFieldTechnician ? personnelID : t?.assignedToID) ?? null
    const partsOpen = dialog?.kind === 'part'
    const kioskParts = useGetData<any[]>(`api/Kiosk/ListKioskParts/${t?.kioskID}`, 'wt-replace-kiosk-parts', { ids: [String(t?.kioskID)], enabled: partsOpen && !!t?.kioskID })
    const myParts = useGetData<any[]>(`api/PartTransfer/MyParts?technicianID=${partTechID}`, 'wt-replace-my-parts', { ids: [String(partTechID)], enabled: partsOpen && !!partTechID })
    const confirmForm = usePutData<any, any>(`api/WorkTask/ConfirmServiceForm/${id}`, 'wt-confirm-form')

    const editForm = buildWorkTaskEditForm({ isMobile })
    const afterAction = () => { taskQuery.refetch(); setRefreshKey((k) => k + 1) }

    if (taskQuery.isLoading || lookups.isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
                <CustomCircularProgress thickness={2} size={52} />
            </Box>
        )
    }
    if (!t) {
        return (
            <Paper sx={{ p: 3, m: 2, textAlign: 'center', borderRadius: 2.5 }}>
                <Typography variant="body2" color="text.secondary">{taskQuery.data?.errorMessage ?? 'دستورکار پیدا نشد'}</Typography>
            </Paper>
        )
    }

    // ---- what this user may do now. The server checks everything again; this only decides which buttons show ----
    const hasWrite = accessCheck({ accessInfoId: 111, KindAccessInfo: 'writeAccess' })
    const locked = !!t.isLocked                                   // in an approved statement: nothing can change
    const closed = isTaskClosed(t.state)
    const staff = !isCustomer && !locked
    const canEdit = staff && canPerform(202) && (!closed || canPerform(207))
    const canAssign = staff && canPerform(203) && !closed
    const transitions = staff && hasWrite
        ? TASK_TRANSITIONS.filter((x) => x.from === t.state && (x.permission === 0 || canPerform(x.permission)))
        : []
    const canCorrectDates = staff && canPerform(210)
    const canConfirmForm = staff && canPerform(208) && !t.serviceFormReceived
    const canPay = staff && hasWrite && t.state !== 3
    const canReplacePart = staff && hasWrite && !!t.kioskID && (!closed || canPerform(207))

    const contractorName = lookups.options.contractorID.find((c) => c.id === t.contractorID)?.name
    const workItemNames = (t.workItemIDs ?? []).map((wid: number) => lookups.options.workItemIDs.find((o) => o.id === wid)?.name ?? `کار #${wid}`) as string[]
    const close = () => setDialog(null)
    const pick = (k: 'dates' | 'payment' | 'form' | 'part') => {
        if (k === 'part' && !partTechID) return snackbarOpen('اول دستورکار را به یک تکنسین ارجاع بده؛ قطعه از موجودی او نصب می‌شود', SNACKBAR_SEVERITIES.ERROR)
        setDialog({ kind: k })
    }
    // the confirm dialog treats any reply as success, but the server refuses with HTTP 200 + error != 0,
    // so the request is made here (noApiRequest) and its `error` is checked
    const confirmServiceForm = () =>
        confirmForm.mutate(undefined, {
            onSuccess: (res: any) => {
                if (res?.error === 0) { snackbarOpen('دریافت فرم سرویس ثبت شد', SNACKBAR_SEVERITIES.SUCCESS); afterAction() }
                else snackbarOpen(`${res?.error ?? ''} ${res?.errorMessage ?? ''}`.trim(), SNACKBAR_SEVERITIES.ERROR)
            },
            onError: (err: Error) => snackbarOpen(err.message, SNACKBAR_SEVERITIES.ERROR),
        })

    const chipH = r(21, 19)
    const chipFs = r('0.7rem', '0.66rem')
    const iconFs = r(15, 13)

    return (
        <Box
            sx={{
                width: '100%',
                maxWidth: '100vw',
                minWidth: 0,
                boxSizing: 'border-box',
                contain: 'inline-size',      
                overflowX: 'hidden',
                height: r(
                    `calc(100dvh - ${MOBILE_TOP_OFFSET}px - ${BOTTOM_NAV_HEIGHT + BOTTOM_NAV_GAP}px - env(safe-area-inset-bottom, 0px))`,
                    'calc(100vh - 112px)',
                ),
                overflowY: r('auto', 'hidden'),
                overscrollBehavior: 'contain',
                display: 'flex',
                flexDirection: 'column',
                px: r(1.25, 1.5),
            }}
        >
            {/* header */}
            <Paper
                elevation={0}
                sx={{
                    p: r(1.25, 1),
                    mb: r(1, 0.9),
                    width: '100%',
                    minWidth: 0,
                    maxWidth: '100%',
                    borderRadius: r(2.5, 2),
                    border: '1px solid',
                    borderColor: 'divider',
                    backgroundColor: 'background.paper',
                    boxShadow: '0px 2px 8px rgba(0,0,0,0.04)',
                    flexShrink: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                }}
            >
                <Stack
                    direction={r('column', 'row')}
                    alignItems={r('stretch', 'center')}
                    justifyContent="space-between"
                    gap={1}
                    sx={{ minWidth: 0, width: '100%' }}
                >
                    <Stack direction="row" alignItems="flex-start" gap={r(0.9, 1)} sx={{ minWidth: 0, flex: 1 }}>
                        <IconButton
                            size="small"
                            onClick={() => navigate({ to: '/workTasksList' })}
                            sx={{
                                bgcolor: 'action.hover',
                                '&:hover': { bgcolor: 'action.selected' },
                                borderRadius: 1.75,
                                flexShrink: 0,
                                p: r(0.6, 0.45),
                            }}
                        >
                            <ArrowForwardIcon sx={{ fontSize: r(18, 16) }} />
                        </IconButton>

                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" alignItems="center" gap={0.6} flexWrap="wrap" mb={0.35}>
                                <Typography
                                    fontWeight="bold"
                                    color="text.primary"
                                    sx={{ fontSize: r('0.9rem', '0.84rem'), lineHeight: 1.3 }}
                                >
                                    دستورکار #{t.id}
                                </Typography>
                                {t.typeName && (
                                    <Chip size="small" variant="outlined" label={t.typeName} sx={{ height: chipH, fontSize: chipFs }} />
                                )}
                                <Box sx={{ '& .MuiChip-root': { height: chipH, fontSize: chipFs } }}>
                                    <WorkTaskStateChip task={t} />
                                </Box>
                                {t.isOverdue && (
                                    <Chip size="small" color="error" label="دیرکرد" sx={{ height: chipH, fontSize: chipFs }} />
                                )}
                                {locked && (
                                    <Chip
                                        size="small"
                                        icon={<LockIcon sx={{ fontSize: '12px !important' }} />}
                                        label="قفل (در صورت‌حساب تایید‌شده)"
                                        sx={{ height: chipH, fontSize: r('0.68rem', '0.65rem'), maxWidth: '100%' }}
                                    />
                                )}
                            </Stack>

                            <Stack
                                direction="row"
                                alignItems="center"
                                gap={r(1, 1.1)}
                                flexWrap="wrap"
                                sx={{
                                    color: 'text.secondary',
                                    fontSize: r('0.74rem', '0.7rem'),
                                    lineHeight: 1.35,
                                    minWidth: 0,
                                }}
                            >
                                {t.kioskSerial && (
                                    <Stack direction="row" alignItems="center" gap={0.4}>
                                        <AtmIcon sx={{ fontSize: iconFs }} color="action" />
                                        {t.kioskID && accessCheck({ accessInfoId: 110, KindAccessInfo: 'readAccess' })
                                            ? (
                                                <Button
                                                    size="small"
                                                    sx={{ p: 0, minWidth: 0, fontSize: 'inherit', lineHeight: 1.2 }}
                                                    onClick={() => navigate({ to: `/kioskDetail/${t.kioskID}` })}
                                                    dir="ltr"
                                                >
                                                    {t.kioskSerial}
                                                </Button>
                                            )
                                            : <span dir="ltr">{t.kioskSerial}</span>}
                                    </Stack>
                                )}
                                {t.customerName && (
                                    <Stack direction="row" alignItems="center" gap={0.4}>
                                        <BusinessIcon sx={{ fontSize: iconFs }} color="action" />
                                        <span>{t.customerName}</span>
                                    </Stack>
                                )}
                                {t.assignedToName && (
                                    <Stack direction="row" alignItems="center" gap={0.4}>
                                        <EngineeringIcon sx={{ fontSize: iconFs }} color="action" />
                                        <span>{t.assignedToName}</span>
                                    </Stack>
                                )}
                            </Stack>
                        </Box>
                    </Stack>

                    {/* دکمه‌ها: موبایل = یک ردیف با اسکرول افقی (صفحه را عریض نمی‌کند)، دسکتاپ = wrap و کوچک */}
                    <Stack
                        direction="row"
                        gap={0.6}
                        alignItems="center"
                        sx={{
                            minWidth: 0,
                            width: r('100%', 'auto'),
                            maxWidth: '100%',
                            flexWrap: r('nowrap', 'wrap'),
                            justifyContent: r('flex-start', 'flex-end'),
                            overflowX: r('auto', 'visible'),
                            pb: r(0.4, 0),
                            scrollbarWidth: 'none',
                            '&::-webkit-scrollbar': { display: 'none' },
                            '& .MuiButton-root': {
                                flexShrink: 0,
                                whiteSpace: 'nowrap',
                                fontSize: r('0.74rem', '0.7rem'),
                                py: r(0.45, 0.3),
                                px: r(1.1, 0.9),
                                minHeight: r(30, 26),
                                borderRadius: 1.5,
                            },
                            '& .MuiButton-startIcon': { marginInlineEnd: 0.4, marginInlineStart: -0.2 },
                            '& .MuiButton-startIcon svg': { fontSize: iconFs },
                        }}
                    >
                        {transitions.map((tr) => (
                            <Button
                                key={`${tr.from}-${tr.to}`}
                                size="small"
                                variant={tr.to === 3 ? 'cancel' : 'main'}
                                color={tr.to === 3 ? 'error' : 'primary'}
                                onClick={() => setDialog({ kind: 'state', transition: tr })}
                            >
                                {tr.label}
                            </Button>
                        ))}
                        {canAssign && (
                            <Button size="small" startIcon={<PersonAddIcon />} variant="cancel" onClick={() => setDialog({ kind: 'assign' })}>
                                {t.assignedToID ? 'ارجاع مجدد' : 'ارجاع'}
                            </Button>
                        )}
                        {canReplacePart && (
                            <Button size="small" startIcon={<SwapHorizIcon />} variant="cancel" onClick={() => pick('part')}>تعویض قطعه</Button>
                        )}
                        {canConfirmForm && (
                            <Button size="small" startIcon={<AssignmentTurnedInIcon />} variant="cancel" onClick={() => pick('form')}>تایید دریافت فرم سرویس</Button>
                        )}
                        {canPay && (
                            <Button size="small" startIcon={<PaymentsIcon />} variant="cancel" onClick={() => pick('payment')}>ثبت پرداخت</Button>
                        )}
                        {canCorrectDates && (
                            <Button size="small" startIcon={<EditCalendarIcon />} variant="cancel" onClick={() => pick('dates')}>تصحیح تاریخ‌ها</Button>
                        )}
                        {canEdit && (
                            <Button size="small" startIcon={<ReceiptLongIcon />} variant="cancel" onClick={() => setDialog({ kind: 'details' })}>تشخیص و هزینه‌ها</Button>
                        )}
                        {canEdit && (
                            <Button size="small" startIcon={<EditIcon />} variant="cancel" onClick={() => setDialog({ kind: 'edit' })}>ویرایش</Button>
                        )}
                    </Stack>
                </Stack>
            </Paper>

            {/* tabs */}
            <Paper
                elevation={0}
                sx={{
                    mb: r(1, 0.9),
                    width: '100%',
                    minWidth: 0,
                    maxWidth: '100%',
                    borderRadius: r(2.5, 2),
                    border: '1px solid',
                    borderColor: 'divider',
                    overflow: 'hidden',
                    flexShrink: 0,
                    boxSizing: 'border-box',
                }}
            >
                <Tabs
                    value={tab}
                    onChange={(_, v) => setTab(v)}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{
                        minWidth: 0,
                        maxWidth: '100%',
                        px: r(0.5, 1),
                        minHeight: r(36, 32),
                        '& .MuiTabs-indicator': {
                            height: 2,
                            borderTopLeftRadius: 3,
                            borderTopRightRadius: 3,
                            backgroundColor: 'primary.main',
                        },
                        '& .MuiTab-root': {
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: r('0.76rem', '0.72rem'),
                            minHeight: r(36, 32),
                            minWidth: r('auto', 76),
                            px: r(1.25, 1.4),
                            py: 0.4,
                            color: 'text.secondary',
                            '&.Mui-selected': { color: 'primary.main' },
                        },
                    }}
                >
                    <Tab value="info" label="مشخصات کلی" />
                    {!isCustomer && <Tab value="costs" label="هزینه‌ها و پرداخت" />}
                    <Tab value="files" label={`پیوست‌ها${(t.attachments ?? []).length > 0 ? ` (${num((t.attachments ?? []).length)})` : ''}`} />
                    <Tab value="log" label="تاریخچه" />
                </Tabs>
            </Paper>

            {/* tab content: موبایل = با کل صفحه اسکرول می‌شود، دسکتاپ = اسکرول داخلی */}
            <Paper
                elevation={0}
                sx={{
                    flexGrow: r(0, 1),
                    flexShrink: r(0, 1),
                    minHeight: r('auto', 0),
                    width: '100%',
                    minWidth: 0,
                    maxWidth: '100%',
                    overflowX: 'auto',
                    overflowY: r('visible', 'auto'),
                    borderRadius: r(2.5, 2),
                    border: '1px solid',
                    borderColor: 'divider',
                    backgroundColor: 'background.paper',
                    p: r(1.5, 1.35),
                    boxShadow: '0px 2px 8px rgba(0,0,0,0.02)',
                    boxSizing: 'border-box',
                    fontSize: r('0.82rem', '0.76rem'),
                    // کوچک‌کردن تایپوگرافی و کنترل‌های داخلی تب‌ها
                    '& .MuiTypography-body1': { fontSize: r('0.82rem', '0.76rem'), lineHeight: 1.5 },
                    '& .MuiTypography-body2': { fontSize: r('0.76rem', '0.7rem'), lineHeight: 1.45 },
                    '& .MuiTypography-subtitle1': { fontSize: r('0.86rem', '0.8rem') },
                    '& .MuiTypography-subtitle2': { fontSize: r('0.8rem', '0.73rem') },
                    '& .MuiTypography-h6': { fontSize: r('0.9rem', '0.84rem') },
                    '& .MuiTableCell-root': {
                        fontSize: r('0.76rem', '0.7rem'),
                        py: r(0.9, 0.55),
                        px: r(1, 0.8),
                    },
                    '& .MuiChip-root': {
                        height: r(22, 20),
                        fontSize: chipFs,
                    },
                    '&::-webkit-scrollbar': { width: '5px', height: '5px' },
                    '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: '4px' },
                }}
            >
                {tab === 'info' && <WorkTaskInfoTab task={t} contractorName={contractorName} workItemNames={workItemNames} isCustomer={isCustomer} />}
                {tab === 'costs' && !isCustomer && <WorkTaskCostsTab task={t} />}
                {tab === 'files' && (
                    <WorkTaskAttachmentsTab
                        task={t}
                        canAttach={!locked && canPerform(211)}
                        canConfirmForm={canConfirmForm}
                        canPrint={accessCheck({ accessInfoId: 115, KindAccessInfo: 'readAccess' })}
                        refreshKey={refreshKey}
                        onChanged={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )}
                {tab === 'log' && <WorkTaskLogTab taskID={id} refreshKey={refreshKey} />}
            </Paper>

            {/* ---------------- dialogs ---------------- */}
            {dialog?.kind === 'edit' && (
                <GeneralDialog
                    open="edit"
                    title={`ویرایش دستورکار #${t.id}`}
                    width={sizeConverter(680, 'width')}
                    close={close}
                    array={editForm}
                    editEndpoint="api/WorkTask/UpdateWorkTask"
                    autoCompleteOption={{
                        workTaskType: TASK_TYPES,
                        customerID: lookups.options.customerID,
                        assignedToID: lookups.options.assignedToID,
                    }}
                    defaultValue={{ ...t }}
                    sendFinalData
                    apiValueGetter={((data: any) => {
                        // the whole current row is the base, so fields that are not in the dialog keep their value.
                        // `errors` is only for display (the server fills it on GET), never sent back.
                        // Locked items (kiosk, customer, report time, assignee) are not sent: the server ignores them here.
                        const { errors: _errors, ...base } = t
                        void _errors
                        return buildPayload(editForm.filter((i) => !i.editDisabled), data, base)
                    }) as any}
                    wrapperFunc={afterAction}
                    snackbarOpen={snackbarOpen}
                />
            )}

            {dialog?.kind === 'details' && (
                <WorkTaskDetailsDialog taskID={t.id} close={close} onSaved={afterAction} snackbarOpen={snackbarOpen} />
            )}

            {dialog?.kind === 'assign' && (() => {
                const form = buildAssignForm()
                return (
                    <GeneralDialog
                        open="add"
                        title={`ارجاع دستورکار #${t.id}`}
                        close={close}
                        array={form}
                        createEndpoint="api/WorkTask/AssignWorkTask"
                        autoCompleteOption={{ assignedToID: lookups.options.assignedToID, contractorID: lookups.options.contractorID }}
                        addDefaultValue={{
                            assignedToID: lookups.options.assignedToID.find((o) => o.id === t.assignedToID),
                            contractorID: lookups.options.contractorID.find((o) => o.id === t.contractorID),
                        }}
                        sendFinalData
                        apiValueGetter={((d: any) => buildPayload(form, d, { workTaskID: t.id })) as any}
                        wrapperFunc={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )
            })()}

            {dialog?.kind === 'state' && (() => {
                const tr = dialog.transition
                const form = buildChangeStateForm(tr.confirm + (tr.to === 7 && t.workMode === 1 ? ' (چون کار از راه دور بوده، تایید نهایی هم خودکار ثبت می‌شود.)' : ''))
                return (
                    <GeneralDialog
                        open="add"
                        title={`${tr.label} - دستورکار #${t.id}`}
                        close={close}
                        array={form}
                        createEndpoint="api/WorkTask/ChangeWorkTaskState"
                        sendFinalData
                        apiValueGetter={((d: any) => buildPayload(form, d, { workTaskID: t.id, newState: tr.to })) as any}
                        wrapperFunc={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )
            })()}

            {dialog?.kind === 'dates' && (() => {
                const form = buildCorrectDatesForm(!!t.finishedAt)
                return (
                    <GeneralDialog
                        open="add"
                        title={`تصحیح تاریخ‌ها - دستورکار #${t.id}`}
                        close={close}
                        array={form}
                        createEndpoint="api/WorkTask/CorrectWorkTaskDates"
                        addDefaultValue={{ reportedAt: t.reportedAt, finishedAt: t.finishedAt }}
                        sendFinalData
                        apiValueGetter={((d: any) => buildPayload(form, d, { workTaskID: t.id })) as any}
                        wrapperFunc={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )
            })()}

            {dialog?.kind === 'payment' && (() => {
                const form = buildPaymentForm()
                return (
                    <GeneralDialog
                        open="edit"
                        title={`ثبت پرداخت - دستورکار #${t.id}`}
                        close={close}
                        array={form}
                        editEndpoint="api/WorkTask/RecordWorkTaskPayment"
                        defaultValue={t.isPaid ? { paidAmount: t.paidAmount, paymentRef: t.paymentRef, paidAt: t.paidAt } : {}}
                        sendFinalData
                        apiValueGetter={((d: any) => {
                            const body: Record<string, unknown> = buildPayload(form, d, { workTaskID: t.id })
                            if (!body.paidAt) delete body.paidAt          // empty = now (the server's default)
                            return body
                        }) as any}
                        wrapperFunc={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )
            })()}

            {dialog?.kind === 'form' && (
                <GeneralConfirmDialog
                    isDialogOpen="add"
                    dialogTitle={`دستورکار #${t.id}`}
                    confirmMessage="دریافت فرم سرویس امضاشده تایید شود؟"
                    snackBarSuccessMessage="دریافت فرم سرویس ثبت شد"
                    noApiRequest
                    noApiRequestFunc={confirmServiceForm}
                    dialogCloseFun={close}
                    snackbarOpen={snackbarOpen}
                />
            )}

            {dialog?.kind === 'part' && !kioskParts.isLoading && !myParts.isLoading && (() => {
                const form = buildReplacePartForm()
                return (
                    <GeneralDialog
                        open="add"
                        title={`تعویض قطعه - دستورکار #${t.id}`}
                        close={close}
                        array={form}
                        createEndpoint="api/WorkTask/ReplaceKioskPart"
                        autoCompleteOption={{
                            removeKioskPartID: (kioskParts.data?.value ?? []).map((p) => ({ id: p.id, name: `${p.deviceModelName ?? ''}${p.serial ? ` (${p.serial})` : ''}` })),
                            fitDeviceModelID: (myParts.data?.value ?? []).map((p) => ({ id: p.deviceModelID, name: `${p.deviceModelName ?? ''} — موجودی ${p.quantity}` })),
                        }}
                        sendFinalData
                        apiValueGetter={((d: any) => buildPayload(form, d, { workTaskID: t.id, technicianID: partTechID })) as any}
                        wrapperFunc={afterAction}
                        snackbarOpen={snackbarOpen}
                    />
                )
            })()}
        </Box>
    )
}