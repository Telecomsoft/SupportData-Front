/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import {
   Alert,
   Box,
   Button,
   Chip,
   IconButton,
   Link as MuiLink,
   ListItemIcon,
   Menu,
   MenuItem,
   Paper,
   Skeleton,
   Stack,
   Tab,
   Tabs,
   Tooltip,
   Typography,
   useMediaQuery,
   useTheme,
} from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn'
import PaymentsIcon from '@mui/icons-material/Payments'
import EditCalendarIcon from '@mui/icons-material/EditCalendar'
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined'
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import HistoryIcon from '@mui/icons-material/History'
import LockIcon from '@mui/icons-material/Lock'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import { SNACKBAR_SEVERITIES, withSnackbar } from '@components/hoc/withSnackbar'
import { snackbarOpenType } from '@type/snackbarOpen'
import GeneralDialog from '@components/general/GeneralDialog'
import GeneralConfirmDialog from '@components/general/GeneralConfirmDialog'
import BaleTaskDispatchDialog from '@components/section/bale/BaleTaskDispatchDialog'
import BaleLinkDialog from '@components/section/bale/BaleLinkDialog'
import WorkTaskStateChip from '@components/section/workTasks/WorkTaskStateChip'
import WorkTaskVisitCoordination from '@components/section/workTasks/WorkTaskVisitCoordination'
import WorkTaskInfoTab, { WorkTaskDeadline } from '@components/section/workTasks/WorkTaskInfoTab'
import WorkTaskLogTab from '@components/section/workTasks/WorkTaskLogTab'
import WorkTaskAttachmentsTab from '@components/section/workTasks/WorkTaskAttachmentsTab'
import { num } from '@components/section/statements/statementFormat'
import WorkTaskDetailsForm from '@components/section/workTasks/WorkTaskDetailsForm'
import WorkTaskPartInventory from '@components/section/workTasks/WorkTaskPartInventory'
import { buildAssignForm, buildChangeStateForm, buildCorrectDatesForm, buildPaymentForm } from '@src/data/dialogArrays/workTaskForm'
import { isTaskClosed, nameOf, TASK_STATE, TASK_TYPES } from '@src/data/type/lookups'
import { canAssignWorkTask, useWorkTaskTransitions, type TaskTransition } from '@hooks/useWorkTaskTransitions'
import { assigneePayload, taskHasAssignee, type TaskAssignee } from '@src/data/type/workTaskAssignment'
import { useWorkTaskLookups } from '@hooks/useWorkTaskLookups'
import { useGetData } from '@hooks/useGetData'
import { usePutData } from '@hooks/usePutData'
import { useUserScope } from '@hooks/useUserScope'
import { useAccessCheck } from '@utility/accessCheck'
import { WorkTaskField } from '@components/section/workTasks/WorkTaskSection'
import { buildPayload } from '@utility/buildPayload'

export const Route = createFileRoute('/(workTasks)/workTaskDetail/$workTaskId')({
   component: withSnackbar(WorkTaskDetail),
   staticData: { breadcrumb: 'مشخصات دستورکار' },
})

type TaskTab = 'info' | 'files' | 'log'

const tabAttributes = (tab: TaskTab) => ({
   value: tab,
   id: `work-task-tab-${tab}`,
   'aria-controls': `work-task-panel-${tab}`,
})
const panelAttributes = (tab: TaskTab, activeTab: TaskTab) => ({
   role: 'tabpanel',
   id: `work-task-panel-${tab}`,
   'aria-labelledby': `work-task-tab-${tab}`,
   hidden: tab !== activeTab,
   tabIndex: 0,
})

const forwardState: Record<number, number> = {
   [TASK_STATE.DRAFT]: TASK_STATE.NEW,
   [TASK_STATE.NEW]: TASK_STATE.DONE,
   [TASK_STATE.ASSIGNED]: TASK_STATE.DONE,
   [TASK_STATE.DONE]: TASK_STATE.FINISHED,
   [TASK_STATE.FINISHED]: TASK_STATE.DONE,
}

const statusActionLabel = (transition: TaskTransition) => {
   if (transition.to === TASK_STATE.DONE && transition.from !== TASK_STATE.FINISHED) return 'ثبت انجام کار'
   if (transition.to === TASK_STATE.FINISHED) return 'اتمام'
   return transition.label
}

const actionButton = { minHeight: 40, fontWeight: 700, borderRadius: 2, textTransform: 'none' } as const

type Dialog = { kind: 'assign' | 'dates' | 'payment' | 'form' | 'bale' | 'bale-invite' } | { kind: 'state'; transition: TaskTransition } | null

function WorkTaskDetail({ snackbarOpen }: { snackbarOpen: snackbarOpenType }) {
   const { workTaskId } = Route.useParams()
   const id = Number(workTaskId)
   const { accessCheck, canPerform } = useAccessCheck()
   const { isCustomer } = useUserScope()
   const lookups = useWorkTaskLookups()
   const stateRules = useWorkTaskTransitions()

   const taskQuery = useGetData<any>(`api/WorkTask/GetWorkTask/${id}`, 'worktask-detail', { ids: [String(id)] })
   const t = taskQuery.data?.value

   const [activeTab, setTab] = useState<TaskTab>('info')
   const theme = useTheme()
   const wideOverview = useMediaQuery(theme.breakpoints.up('lg')) && activeTab === 'info'
   const [actionAnchor, setActionAnchor] = useState<HTMLElement | null>(null)
   const tabBarRef = useRef<HTMLDivElement>(null)
   const panelRef = useRef<HTMLDivElement>(null)
   const [dialog, setDialog] = useState<Dialog>(null)
   const [refreshKey, setRefreshKey] = useState(0)

   const hasWrite = accessCheck({ accessInfoId: 111, KindAccessInfo: 'writeAccess' })
   const allowedStates = useGetData<{ state: number }[]>(`api/WorkTask/AllowedStates/${id}`, 'worktask-allowed-states', {
      enabled: Boolean(t && !isCustomer && !t.isLocked && hasWrite),
      ids: [String(id), String(t?.updatedAt), String(refreshKey)],
   })
   const allowedDestinations = allowedStates.data?.error ? undefined : allowedStates.data?.value

   const confirmForm = usePutData<any, any>(`api/WorkTask/ConfirmServiceForm/${id}`, 'wt-confirm-form')

   const afterAction = () => {
      setRefreshKey((k) => k + 1)
      return taskQuery.refetch()
   }
   const afterFormSave = async () => {
      const result = await afterAction()
      return result.isSuccess && !result.data?.error ? result.data?.value : undefined
   }

   if (taskQuery.isLoading || lookups.isLoading) {
      return (
         <Stack role="status" aria-label="در حال بارگذاری دستورکار" gap={2} sx={{ width: '100%', maxWidth: 1440, mx: 'auto', p: 2 }}>
            <Skeleton animation="wave" variant="rounded" height={150} />
            <Skeleton animation="wave" variant="rounded" height={52} />
            <Skeleton animation="wave" variant="rounded" height={200} />
         </Stack>
      )
   }

   if (!t) {
      const failed = taskQuery.isError || Boolean(taskQuery.data?.error)
      return (
         <Stack alignItems="flex-start" gap={2} sx={{ width: '100%', p: 2 }}>
            <Button component={Link} to="/workTasksList" startIcon={<ArrowForwardIcon />} sx={actionButton}>
               فهرست دستورکارها
            </Button>
            <Alert
               severity={failed ? 'error' : 'info'}
               sx={{ width: '100%' }}
               action={
                  failed && (
                     <Button color="inherit" onClick={() => void taskQuery.refetch()} disabled={taskQuery.isFetching}>
                        تلاش مجدد
                     </Button>
                  )
               }
            >
               {taskQuery.data?.errorMessage || (failed ? 'بارگذاری دستورکار انجام نشد.' : 'دستورکار پیدا نشد.')}
            </Alert>
         </Stack>
      )
   }

   // The server checks the workflow again when the action is submitted.
   const locked = !!t.isLocked // in an approved statement: nothing can change
   const closed = isTaskClosed(t.state)
   const cancelled = t.state === TASK_STATE.CANCELLED
   const staff = !isCustomer && !locked && !cancelled
   const canEdit = staff && canPerform(202) && (!closed || canPerform(207))
   const canAssign = staff && canAssignWorkTask(t.state, stateRules, canPerform)
   const hasAssignee = taskHasAssignee(t)
   const statusActions =
      staff && hasWrite
         ? stateRules.filter((transition) => {
              if (transition.from !== t.state || (transition.permission !== 0 && !canPerform(transition.permission))) return false
              if (transition.to === TASK_STATE.ASSIGNED && (t.state === TASK_STATE.NEW || !hasAssignee)) return false
              if (transition.to === TASK_STATE.CANCELLED) return allowedDestinations?.some((step) => step.state === transition.to)
              // The allowed-steps endpoint omits return to draft, which has its own permission and requires a reason.
              return (
                 transition.to === TASK_STATE.DRAFT ||
                 (!allowedStates.isPending && (allowedDestinations?.some((step) => step.state === transition.to) ?? true))
              )
           })
         : []
   const canCorrectDates = staff && canPerform(210)
   const canConfirmForm = staff && canPerform(208) && !t.serviceFormReceived
   const canPay = staff && hasWrite && t.state !== TASK_STATE.DRAFT
   const canSendToBale = canPerform(260)
   const canInviteToBale = !isCustomer && Boolean(t.assignedToID) && !t.isManuallyAssigned &&
      accessCheck({ accessInfoId: 101, KindAccessInfo: 'writeAccess' })

   const section = { canEdit, onSaved: afterFormSave, snackbarOpen }
   const kioskRestriction = t.isGeneratedVisit
      ? 'کیوسک بازدید دوره‌ای خودکار قابل تغییر نیست.'
      : t.hasPartActivity
        ? 'این دستورکار گردش قطعه دارد و کیوسک آن قابل تغییر نیست.'
        : t.kioskID && (closed || t.state === TASK_STATE.DONE)
          ? 'کیوسک دستورکار تکمیل‌شده قابل تغییر نیست.'
          : undefined
   const close = () => setDialog(null)
   const pick = (k: 'dates' | 'payment' | 'form') => {
      setDialog({ kind: k })
   }
   // the confirm dialog treats any reply as success, but the server refuses with HTTP 200 + error != 0,
   // so the request is made here (noApiRequest) and its `error` is checked
   const confirmServiceForm = () =>
      confirmForm.mutate(undefined, {
         onSuccess: (res: any) => {
            if (res?.error === 0) {
               snackbarOpen('دریافت فرم سرویس ثبت شد', SNACKBAR_SEVERITIES.SUCCESS)
               afterAction()
            } else snackbarOpen(`${res?.error ?? ''} ${res?.errorMessage ?? ''}`.trim(), SNACKBAR_SEVERITIES.ERROR)
         },
         onError: (err: Error) => snackbarOpen(err.message, SNACKBAR_SEVERITIES.ERROR),
      })

   const primaryTransition = statusActions.find((tr) => tr.to === forwardState[tr.from])
   const primaryAssignment = canAssign && (t.state === TASK_STATE.NEW || !hasAssignee || !primaryTransition)
   const cancelTransition = statusActions.find((tr) => tr.to === TASK_STATE.CANCELLED)
   const hasMoreActions = canConfirmForm || canPay || canCorrectDates || Boolean(cancelTransition)
   const assignmentLabel = hasAssignee ? 'ارجاع مجدد' : 'ارجاع دستورکار'
   const typeName = t.typeName || nameOf(TASK_TYPES, t.workTaskType)
   const contractorName = isCustomer ? undefined : t.contractorName
   const attachmentCount = t.attachments?.length ?? 0

   const openFromMenu = (action: () => void) => {
      setActionAnchor(null)
      action()
   }

   return (
      <Box
         sx={(theme) => ({
            width: '100%',
            minWidth: 0,
            // MobileLayout starts the content after 14 spacing units. The fixed bottom navigation is 56 px tall.
            height: { xs: `calc(100dvh - ${theme.spacing(14)} - 56px - env(safe-area-inset-bottom, 0px))`, sm: 'auto' },
            overflowY: { xs: 'auto', sm: 'visible' },
         })}
      >
         <Stack sx={{ maxWidth: 1440, mx: 'auto', px: { xs: 0.25, sm: 2, lg: 3 }, pt: 1, pb: 3, minWidth: 0 }}>
            <Paper component="header" variant="outlined" sx={{ borderRadius: '12px 12px 0 0', borderBottom: 0 }}>
               <Stack
                  direction={{ xs: 'column', md: 'row' }}
                  alignItems={{ xs: 'stretch', md: 'flex-start' }}
                  justifyContent="space-between"
                  gap={1.25}
                  sx={{ px: { xs: 1.5, md: 2 }, py: 1.5 }}
               >
                  <Stack direction="row" gap={1} alignItems="flex-start" sx={{ minWidth: 0 }}>
                     <Tooltip title="فهرست دستورکارها">
                        <IconButton
                           component={Link}
                           to="/workTasksList"
                           aria-label="بازگشت به فهرست دستورکارها"
                           sx={{ flexShrink: 0, width: 44, height: 44, borderRadius: 2, bgcolor: 'action.hover', color: 'primary.main' }}
                        >
                           <ArrowForwardIcon fontSize="small" />
                        </IconButton>
                     </Tooltip>
                     <Box sx={{ minWidth: 0 }}>
                        <Typography component="h1" sx={{ fontSize: { xs: '1.3rem', sm: '1.65rem' }, fontWeight: 700, lineHeight: 1.4 }}>
                           دستورکار <bdi dir="ltr">#{num(t.id)}</bdi>
                        </Typography>
                        <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={0.75} sx={{ mt: 1 }}>
                           <WorkTaskStateChip task={t} />
                           {typeName && <Chip size="small" variant="outlined" label={typeName} />}
                           {t.isOverdue && <Chip size="small" color="error" variant="outlined" label="دیرکرد" />}
                           {!isCustomer && t.visitCoordination && (
                              <WorkTaskVisitCoordination
                                 key={id}
                                 taskID={id}
                                 coordination={t.visitCoordination}
                                 refresh={() => void taskQuery.refetch()}
                              />
                           )}
                           {locked && <Chip size="small" icon={<LockIcon />} label="قفل در صورت‌حساب تأییدشده" sx={{ maxWidth: '100%' }} />}
                        </Stack>
                     </Box>
                  </Stack>

                  <Stack
                     direction="row"
                     useFlexGap
                     flexWrap="wrap"
                     gap={1}
                     role="group"
                     aria-label="اقدامات دستورکار"
                     sx={{ display: canAssign || statusActions.length || hasMoreActions || canSendToBale || canInviteToBale ? 'flex' : 'none' }}
                  >
                     {canAssign && (
                        <Button
                           variant={primaryAssignment ? 'contained' : 'outlined'}
                           disableElevation
                           sx={actionButton}
                           startIcon={<PersonAddIcon />}
                           onClick={() => setDialog({ kind: 'assign' })}
                        >
                           {assignmentLabel}
                        </Button>
                     )}
                     {primaryTransition && (
                        <Button
                           variant={primaryAssignment ? 'outlined' : 'contained'}
                           disableElevation
                           sx={actionButton}
                           onClick={() => setDialog({ kind: 'state', transition: primaryTransition })}
                        >
                           {statusActionLabel(primaryTransition)}
                        </Button>
                     )}
                     {statusActions
                        .filter((tr) => tr !== primaryTransition && tr !== cancelTransition)
                        .map((tr) => (
                           <Button
                              key={tr.to}
                              variant="outlined"
                              sx={actionButton}
                              onClick={() => setDialog({ kind: 'state', transition: tr })}
                           >
                              {statusActionLabel(tr)}
                           </Button>
                        ))}
                     {canInviteToBale && (
                        <Button variant="cancel" onClick={() => setDialog({ kind: 'bale-invite' })}>
                           دعوت مسئول به بله
                        </Button>
                     )}
                     {canSendToBale && (
                        <Button variant="main" startIcon={<SendOutlinedIcon />} onClick={() => setDialog({ kind: 'bale' })}>
                           ارسال به بله
                        </Button>
                     )}
                     {hasMoreActions && (
                        <>
                           <Button
                              id="work-task-action-button"
                              variant="outlined"
                              sx={actionButton}
                              startIcon={<MoreHorizIcon />}
                              aria-haspopup="menu"
                              aria-controls={actionAnchor ? 'work-task-action-menu' : undefined}
                              aria-expanded={actionAnchor ? true : undefined}
                              onClick={(event) => setActionAnchor(event.currentTarget)}
                           >
                              سایر اقدامات
                           </Button>
                           <Menu
                              anchorEl={actionAnchor}
                              open={Boolean(actionAnchor)}
                              onClose={() => setActionAnchor(null)}
                              MenuListProps={{ id: 'work-task-action-menu', 'aria-labelledby': 'work-task-action-button' }}
                           >
                              {canConfirmForm && (
                                 <MenuItem onClick={() => openFromMenu(() => pick('form'))}>
                                    <ListItemIcon>
                                       <AssignmentTurnedInIcon fontSize="small" />
                                    </ListItemIcon>
                                    تأیید دریافت فرم سرویس
                                 </MenuItem>
                              )}
                              {canPay && (
                                 <MenuItem onClick={() => openFromMenu(() => pick('payment'))}>
                                    <ListItemIcon>
                                       <PaymentsIcon fontSize="small" />
                                    </ListItemIcon>
                                    ثبت پرداخت
                                 </MenuItem>
                              )}
                              {canCorrectDates && (
                                 <MenuItem onClick={() => openFromMenu(() => pick('dates'))}>
                                    <ListItemIcon>
                                       <EditCalendarIcon fontSize="small" />
                                    </ListItemIcon>
                                    تصحیح تاریخ‌ها
                                 </MenuItem>
                              )}
                              {cancelTransition && (
                                 <MenuItem
                                    sx={{ color: 'error.main' }}
                                    onClick={() => openFromMenu(() => setDialog({ kind: 'state', transition: cancelTransition }))}
                                 >
                                    <ListItemIcon sx={{ color: 'inherit' }}>
                                       <CancelOutlinedIcon fontSize="small" />
                                    </ListItemIcon>
                                    {cancelTransition.label}
                                 </MenuItem>
                              )}
                           </Menu>
                        </>
                     )}
                  </Stack>
               </Stack>

               <Box
                  sx={{
                     display: 'grid',
                     gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: `repeat(${contractorName ? 4 : 3}, minmax(0, 1fr))` },
                     gap: { xs: 1.25, md: 2 },
                     px: { xs: 1.5, md: 2 },
                     pb: 1.5,
                  }}
               >
                  <WorkTaskField label="کیوسک">
                     {t.kioskSerial &&
                        (t.kioskID && accessCheck({ accessInfoId: 110, KindAccessInfo: 'readAccess' }) ? (
                           <MuiLink component={Link} to={`/kioskDetail/${t.kioskID}`}>
                              <bdi dir="ltr">{t.kioskSerial}</bdi>
                           </MuiLink>
                        ) : (
                           <bdi dir="ltr">{t.kioskSerial}</bdi>
                        ))}
                  </WorkTaskField>
                  <WorkTaskField label="مشتری">{t.customerName || undefined}</WorkTaskField>
                  <WorkTaskField label="مسئول انجام">{t.assignedToName || 'بدون مسئول'}</WorkTaskField>
                  {contractorName && <WorkTaskField label="پیمانکار">{contractorName}</WorkTaskField>}
               </Box>
               {!wideOverview && (
                  <Box sx={{ px: { xs: 1.5, md: 2 } }}>
                     <WorkTaskDeadline task={t} receivedAt={taskQuery.dataUpdatedAt} compact />
                  </Box>
               )}
            </Paper>

            <Paper ref={tabBarRef} variant="outlined" sx={{ position: 'sticky', top: 0, zIndex: 1, borderRadius: '0 0 12px 12px', mb: 2 }}>
               <Tabs
                  value={activeTab}
                  variant="fullWidth"
                  aria-label="بخش‌های دستورکار"
                  onChange={(_, value: TaskTab) => {
                     const panel = panelRef.current
                     const tabBar = tabBarRef.current
                     if (panel && tabBar && panel.getBoundingClientRect().top < tabBar.getBoundingClientRect().bottom) {
                        panel.scrollIntoView({ block: 'start' })
                     }
                     setTab(value)
                  }}
                  sx={{
                     minHeight: 44,
                     '& .MuiTab-root': {
                        minWidth: 0,
                        minHeight: 44,
                        px: { xs: 0.5, sm: 1.5 },
                        fontWeight: 700,
                        fontSize: { xs: '0.8rem', sm: '0.875rem' },
                        textTransform: 'none',
                     },
                     '& .MuiTab-iconWrapper': { display: { xs: 'none', sm: 'inline' }, fontSize: 20 },
                     '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
                  }}
               >
                  <Tab {...tabAttributes('info')} icon={<AssignmentOutlinedIcon />} iconPosition="start" label="نمای کلی" />
                  <Tab
                     {...tabAttributes('files')}
                     icon={<AttachFileIcon />}
                     iconPosition="start"
                     label={attachmentCount ? `پیوست‌ها (${num(attachmentCount)})` : 'پیوست‌ها'}
                  />
                  <Tab {...tabAttributes('log')} icon={<HistoryIcon />} iconPosition="start" label="تاریخچه" />
               </Tabs>
            </Paper>

            <Box ref={panelRef} sx={{ minWidth: 0, scrollMarginTop: '68px' }} key={t.id}>
               <Box {...panelAttributes('info', activeTab)}>
                  <Box
                     sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.6fr) minmax(280px, 1fr)' },
                        alignItems: 'start',
                        gap: 2,
                     }}
                  >
                     <Stack gap={2} sx={{ minWidth: 0 }}>
                        <WorkTaskDetailsForm
                           key={id}
                           {...section}
                           task={t}
                           isCustomer={isCustomer}
                           canChangeKiosk={canEdit && !kioskRestriction}
                           kioskRestriction={kioskRestriction}
                        />
                        {!isCustomer && (t.kioskID || t.hasPartActivity || t.replacedDeviceModelIDs?.length > 0) && (
                           <WorkTaskPartInventory
                              key={t.kioskID ?? 'no-kiosk'}
                              taskID={t.id}
                              kioskID={t.kioskID}
                              kioskSerial={t.kioskSerial}
                              revision={refreshKey}
                              partChanges={t.partChanges}
                              legacyModelIDs={t.replacedDeviceModelIDs}
                              onSaved={afterAction}
                              snackbarOpen={snackbarOpen}
                           />
                        )}
                     </Stack>
                     <WorkTaskInfoTab
                        task={t}
                        refreshKey={refreshKey}
                        receivedAt={taskQuery.dataUpdatedAt}
                        showDeadline={wideOverview}
                        onOpenHistory={() => {
                           panelRef.current?.scrollIntoView({ block: 'start' })
                           setTab('log')
                        }}
                     />
                  </Box>
               </Box>
               <Paper variant="outlined" {...panelAttributes('files', activeTab)} sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
                  {activeTab === 'files' && (
                     <Stack gap={2}>
                        <Typography component="h2" variant="subtitle1" fontWeight={700}>
                           فرم سرویس و پیوست‌ها
                        </Typography>
                        <WorkTaskAttachmentsTab
                           task={t}
                           canAttach={!locked && canPerform(211)}
                           canConfirmForm={canConfirmForm}
                           canPrint={canPerform(212) || accessCheck({ accessInfoId: 115, KindAccessInfo: 'readAccess' })}
                           refreshKey={refreshKey}
                           onChanged={afterAction}
                           snackbarOpen={snackbarOpen}
                        />
                     </Stack>
                  )}
               </Paper>
               <Paper variant="outlined" {...panelAttributes('log', activeTab)} sx={{ borderRadius: 3, p: { xs: 2, md: 3 } }}>
                  {activeTab === 'log' && (
                     <Stack gap={2}>
                        <Typography component="h2" variant="subtitle1" fontWeight={700}>
                           تاریخچه دستورکار
                        </Typography>
                        <WorkTaskLogTab taskID={id} refreshKey={refreshKey} partChanges={t.partChanges} />
                     </Stack>
                  )}
               </Paper>
            </Box>
         </Stack>

         {/* ---------------- dialogs ---------------- */}
         {dialog?.kind === 'bale-invite' && canInviteToBale && (
            <BaleLinkDialog
               key={id}
               open
               assignee={{ taskID: id, personnelID: t.assignedToID }}
               userName={t.assignedToName}
               close={close}
               snackbarOpen={snackbarOpen}
            />
         )}

         {dialog?.kind === 'bale' && canSendToBale && (
            <BaleTaskDispatchDialog
               key={id}
               taskID={id}
               assigneeID={t.assignedToID}
               assigneeName={t.assignedToName}
               close={close}
               snackbarOpen={snackbarOpen}
            />
         )}

         {dialog?.kind === 'assign' &&
            (() => {
               const form = buildAssignForm()
               return (
                  <GeneralDialog
                     open="add"
                     title={`${assignmentLabel} #${t.id}`}
                     close={close}
                     array={form}
                     createEndpoint="api/WorkTask/AssignWorkTask"
                     autoCompleteOption={{ assignment: lookups.options.assignedToID, contractorID: lookups.options.contractorID }}
                     conditionValue={{ provinceID: t.kioskProvinceID }}
                     addDefaultValue={{
                        assignment: t.manualAssignee
                           ? { mode: 'manual', contact: t.manualAssignee }
                           : {
                                mode: 'directory',
                                person:
                                   lookups.options.assignedToID.find((o) => o.id === t.assignedToID) ??
                                   (t.assignedToID ? { id: t.assignedToID, name: t.assignedToName ?? `#${t.assignedToID}` } : null),
                             },
                        contractorID: lookups.options.contractorID.find((o) => o.id === t.contractorID),
                     }}
                     sendFinalData
                     apiValueGetter={(data) => {
                        const { assignment, ...payload } = buildPayload(form, data, { workTaskID: t.id })
                        return { ...payload, ...assigneePayload(assignment as TaskAssignee) }
                     }}
                     wrapperFunc={afterAction}
                     snackbarOpen={snackbarOpen}
                  />
               )
            })()}

         {dialog?.kind === 'state' &&
            (() => {
               const tr = dialog.transition
               const reason = tr.to === TASK_STATE.DRAFT ? 'delay' : tr.to === TASK_STATE.CANCELLED ? 'cancel' : 'optional'
               const form = buildChangeStateForm(tr.confirm, reason)
               return (
                  <GeneralDialog
                     open="add"
                     title={`${statusActionLabel(tr)} - دستورکار #${t.id}`}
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

         {dialog?.kind === 'dates' &&
            (() => {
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

         {dialog?.kind === 'payment' &&
            (() => {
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
                     apiValueGetter={
                        ((d: any) => {
                           const body: Record<string, unknown> = buildPayload(form, d, { workTaskID: t.id })
                           if (!body.paidAt) delete body.paidAt // empty = now (the server's default)
                           return body
                        }) as any
                     }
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
      </Box>
   )
}
