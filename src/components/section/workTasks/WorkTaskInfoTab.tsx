import { useEffect, useState } from 'react'
import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import { useGetData } from '@hooks/useGetData'
import { nameOf, TASK_HISTORY_STATES, TASK_STATE, TASK_STATES } from '@src/data/type/lookups'
import { historyDate, type TaskLog } from './workTaskLogFormat'
import { dateFn } from '@utility/dateConverter'
import { num } from '@components/section/statements/statementFormat'
import { WorkTaskField, WorkTaskSection } from './WorkTaskSection'

type KioskInfo = {
   modelName?: string
   branchCode?: string
   branchName?: string
   city?: string
   address?: string
   distanceKm: number
   isUnderWarranty: boolean
   warrantyEndDate?: string
   warrantyByCall: boolean
   warrantyByVisit: boolean
   warrantyByPart: boolean
   periodicVisitActive: boolean
   periodicVisitDays?: number
   lastVisitAt?: string
   nextVisitAt?: string
}

type TaskInfo = {
   id: number
   state: number
   kioskInfo?: KioskInfo
   reportedAt?: string
   stateChangedAt?: string
   finishedAt?: string
   approvedAt?: string
   serviceFormReceived: boolean
   dueAt?: string
   dueBeforeParts?: string
   partChangeHoursApplied?: number
   deadlineOffsetSeconds?: number | null
   isLocked?: boolean
}

const date = (value?: string) => (value ? dateFn(value) : undefined)

const infoGrid = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }

type TimelineEvent = { key: string | number; title: string; at?: string; note?: string; upcoming?: 'next' | 'optional' | 'later' }
type DeadlineTone = 'error' | 'warning' | 'success' | 'default'

const nextStates: Record<number, number[]> = {
   [TASK_STATE.DRAFT]: [TASK_STATE.NEW, TASK_STATE.ASSIGNED, TASK_STATE.DONE, TASK_STATE.FINISHED],
   [TASK_STATE.NEW]: [TASK_STATE.ASSIGNED, TASK_STATE.DONE, TASK_STATE.FINISHED],
   [TASK_STATE.ASSIGNED]: [TASK_STATE.DONE, TASK_STATE.FINISHED],
   [TASK_STATE.DONE]: [TASK_STATE.FINISHED],
}

const stageNames: Record<number, string> = {
   [TASK_STATE.NEW]: 'ثبت دستورکار',
   [TASK_STATE.ASSIGNED]: 'ارجاع به مسئول',
   [TASK_STATE.DONE]: ' انجام شده',
   [TASK_STATE.FINISHED]: 'اتمام شده',
}

const upcomingEvents = (task: TaskInfo): TimelineEvent[] => {
   if (task.isLocked) return []
   let firstRequired = true
   return (nextStates[task.state] ?? []).map((state) => {
      if (state === TASK_STATE.ASSIGNED) return { key: `upcoming-${state}`, title: stageNames[state], upcoming: 'optional' }
      const upcoming = firstRequired ? 'next' : 'later'
      firstRequired = false
      return { key: `upcoming-${state}`, title: stageNames[state], upcoming }
   })
}

const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000

const RelativeDay = ({ value }: { value?: string }) => {
   const [today, setToday] = useState(() => calendarDay(new Date()))
   useEffect(() => {
      const now = new Date()
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      const timer = window.setTimeout(() => setToday(calendarDay(new Date())), midnight.getTime() - now.getTime() + 100)
      return () => window.clearTimeout(timer)
   }, [today])
   if (!value) return null
   const days = calendarDay(new Date(value)) - today
   if (!Number.isFinite(days)) return null
   const text = days === 0 ? 'امروز' : days > 0 ? `${num(days)} روز دیگر` : `${num(-days)} روز پیش`
   return <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}> ({text})</Box>
}

const durationLabel = (seconds: number) => {
   const minutes = Math.floor(Math.abs(seconds) / 60)
   if (minutes === 0) return 'کمتر از ۱ دقیقه'
   const hours = Math.floor(minutes / 60)
   const days = Math.floor(hours / 24)
   const units =
      days > 0
         ? ([
              [days, 'روز'],
              [hours % 24, 'ساعت'],
           ] as const)
         : ([
              [hours, 'ساعت'],
              [minutes % 60, 'دقیقه'],
           ] as const)
   return units
      .filter(([value]) => value > 0)
      .map(([value, unit]) => `${num(value)} ${unit}`)
      .join(' و ')
}

const deadlineStatus = (task: TaskInfo, offset: number | null): { label: string; tone: DeadlineTone } | undefined => {
   if (task.state === TASK_STATE.CANCELLED || task.state === TASK_STATE.DRAFT || offset === null) return
   if (task.state === TASK_STATE.DONE || task.state === TASK_STATE.FINISHED) {
      return offset < 0 ? { label: `انجام با ${durationLabel(offset)} تأخیر`, tone: 'error' } : { label: 'انجام در مهلت', tone: 'success' }
   }
   if (offset < 0) return { label: `${durationLabel(offset)} گذشته از مهلت`, tone: 'error' }
   return { label: `${durationLabel(offset)} تا مهلت پاسخ`, tone: offset < 3600 ? 'warning' : 'default' }
}

export const WorkTaskDeadline = ({ task, receivedAt, compact = false }: { task: TaskInfo; receivedAt: number; compact?: boolean }) => {
   const active = task.state === TASK_STATE.NEW || task.state === TASK_STATE.ASSIGNED
   const [clock, setClock] = useState(Date.now)
   useEffect(() => {
      if (!active || !task.dueAt) return
      setClock(Date.now())
      const timer = window.setInterval(() => setClock(Date.now()), 30_000)
      return () => window.clearInterval(timer)
   }, [active, task.dueAt, receivedAt])

   if (task.state === TASK_STATE.DRAFT || task.state === TASK_STATE.CANCELLED) return null

   const due = historyDate(task.dueAt)
   const now = Math.max(clock, receivedAt)
   const reference = active ? now : Date.parse(task.finishedAt ?? '')
   const secondsFromDates = (Date.parse(task.dueAt ?? '') - reference) / 1000
   const offset =
      task.deadlineOffsetSeconds == null
         ? Number.isFinite(secondsFromDates)
            ? secondsFromDates
            : null
         : task.deadlineOffsetSeconds - (active ? (now - receivedAt) / 1000 : 0)
   const status = due ? deadlineStatus(task, offset) : undefined

   return (
      <Stack
         direction="row"
         gap={1.25}
         alignItems="flex-start"
         sx={{
            p: 1.25,
            mb: compact ? 1.5 : 2,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'action.hover',
         }}
      >
         <AccessTimeOutlinedIcon
            aria-hidden="true"
            fontSize="small"
            sx={{ mt: 0.25, flexShrink: 0, color: status && status.tone !== 'default' ? `${status.tone}.main` : 'text.secondary' }}
         />
         <Box sx={{ minWidth: 0, flex: 1 }}>
            {!!task.partChangeHoursApplied && task.dueBeforeParts && (
               <Typography variant="caption" display="block" color="info.main">
                  مهلت اولیه {historyDate(task.dueBeforeParts)} · {task.partChangeHoursApplied} ساعت کاری تمدید بابت تعویض قطعه
               </Typography>
            )}
            {status ? (
               <>
                  <Typography variant="body2" fontWeight={700} color={status.tone === 'default' ? 'text.primary' : `${status.tone}.main`}>
                     {status.label}
                  </Typography>
                  <Typography component="time" dateTime={task.dueAt} variant="caption" color="text.secondary" sx={{ fontSize: '12px' }}>
                     مهلت پاسخ · {due}<RelativeDay value={task.dueAt} />
                  </Typography>
               </>
            ) : (
               <Typography variant="body2" color="text.secondary">
                  {due ? (
                     <>
                        مهلت پاسخ · <time dateTime={task.dueAt}>{due}<RelativeDay value={task.dueAt} /></time>
                     </>
                  ) : (
                     'مهلت پاسخ تعیین نشده است'
                  )}
               </Typography>
            )}
         </Box>
      </Stack>
   )
}

const eventTitle = (log: TaskLog) => {
   if (log.newState === TASK_STATE.DRAFT) return 'بازگشت به پیش‌نویس'
   if (log.newState === TASK_STATE.DONE && log.oldState === TASK_STATE.FINISHED) return 'بازگشایی دستورکار'
   if (log.newState === TASK_STATE.ASSIGNED && log.oldState === log.newState) return 'ارجاع مجدد'
   if (log.newState === TASK_STATE.NEW && log.oldState === TASK_STATE.DRAFT) return 'ثبت دستورکار'
   return nameOf(TASK_HISTORY_STATES, log.newState)
}

const workflowEvents = (task: TaskInfo, logs: TaskLog[]): TimelineEvent[] => {
   const transitions = logs.filter(
      (log) =>
         log.newState != null &&
         log.oldState != null &&
         (log.kind === 2 || (log.kind === 1 && log.newState !== log.oldState)) &&
         eventTitle(log)
   )
   const newestFirst = transitions.slice().reverse()
   const completed = newestFirst.find((log) => log.newState === TASK_STATE.DONE && log.oldState !== TASK_STATE.FINISHED)
   const approved = newestFirst.find((log) => log.newState === TASK_STATE.FINISHED)
   const recent: TimelineEvent[] = transitions.slice(-4).map((log) => ({
      key: log.id,
      title: eventTitle(log),
      at: (log === completed ? task.finishedAt : log === approved ? task.approvedAt : undefined) ?? log.effectiveAt ?? log.changedAt,
      note: log.newState === TASK_STATE.CANCELLED || log.newState === TASK_STATE.DRAFT ? log.note : undefined,
   }))

   // Older tasks may have a current state and completion dates without matching history rows.
   if (!completed && task.finishedAt && task.state === TASK_STATE.FINISHED) {
      const approvalIndex = recent.findIndex((event) => event.key === approved?.id)
      recent.splice(approvalIndex < 0 ? recent.length : approvalIndex, 0, { key: 'finished', title: 'انجام شده', at: task.finishedAt })
   }
   const last = transitions[transitions.length - 1]
   if (last?.newState !== task.state) {
      recent.push({
         key: 'current',
         title: nameOf(TASK_HISTORY_STATES, task.state) || 'وضعیت فعلی',
         at:
            (task.state === TASK_STATE.DONE ? task.finishedAt : task.state === TASK_STATE.FINISHED ? task.approvedAt : undefined) ??
            task.stateChangedAt,
      })
   }

   return [{ key: 'reported', title: 'گزارش دستورکار', at: task.reportedAt }, ...recent]
}

type TimelineProps = {
   task: TaskInfo
   refreshKey: number
   receivedAt: number
   showDeadline: boolean
   onOpenHistory: () => void
}

const WorkTaskTimeline = ({ task, refreshKey, receivedAt, showDeadline, onOpenHistory }: TimelineProps) => {
   const logs = useGetData<TaskLog[]>(`api/WorkTask/ListWorkTaskLogs/${task.id}`, 'worktask-logs', {
      ids: [String(task.id), String(refreshKey)],
   })
   const recorded = workflowEvents(task, logs.data?.error ? [] : (logs.data?.value ?? []))
   const events = [...recorded, ...upcomingEvents(task)]
   const stateName = nameOf(TASK_STATES, task.state)
   return (
      <WorkTaskSection
         title="خط زمانی دستورکار"
         action={
            <Button size="small" onClick={onOpenHistory}>
               تاریخچه کامل
            </Button>
         }
      >
         {showDeadline && <WorkTaskDeadline task={task} receivedAt={receivedAt} />}
         <Stack component="ol" gap={0} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {events.map((event, index) => {
               const current = index === recorded.length - 1
               const color = current ? (task.state === TASK_STATE.CANCELLED ? 'error.main' : 'primary.main') : 'text.secondary'
               const timestamp = historyDate(event.at)
               const badge =
                  event.upcoming === 'optional'
                     ? 'در صورت نیاز'
                     : event.upcoming === 'next'
                       ? 'مرحله بعد'
                       : event.upcoming
                         ? 'در پیش'
                         : current && event.title !== stateName
                           ? stateName
                           : undefined
               return (
                  <Box
                     component="li"
                     key={event.key}
                     aria-current={current ? 'step' : undefined}
                     sx={{
                        position: 'relative',
                        paddingInlineStart: 3,
                        pb: index === events.length - 1 ? 0 : 1.25,
                        minWidth: 0,
                        '&:not(:last-of-type)::before': {
                           content: '""',
                           position: 'absolute',
                           insetInlineStart: 5,
                           top: 13,
                           bottom: -7,
                           borderInlineStart: events[index + 1]?.upcoming ? '1px dashed' : '1px solid',
                           borderColor: 'divider',
                        },
                     }}
                  >
                     <Box
                        aria-hidden="true"
                        sx={{
                           position: 'absolute',
                           insetInlineStart: 0,
                           top: 6,
                           width: 11,
                           height: 11,
                           borderRadius: '50%',
                           border: event.upcoming ? '1px dashed' : '2px solid',
                           borderColor: color,
                           bgcolor: current ? color : 'background.paper',
                        }}
                     />
                     <Stack direction="row" alignItems="baseline" flexWrap="wrap" columnGap={1} justifyContent="space-between">
                        <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="baseline" columnGap={0.75}>
                           <Typography
                              variant="body2"
                              color={current || event.upcoming ? color : 'text.primary'}
                              fontWeight={current || event.upcoming === 'next' ? 700 : 500}
                           >
                              {event.title}
                           </Typography>
                           {badge && (
                              <Typography variant="caption" color={current ? color : 'text.secondary'}>
                                 {badge}
                              </Typography>
                           )}
                        </Stack>
                        {timestamp && (
                           <Typography
                              component="time"
                              dateTime={event.at}
                              variant="caption"
                              color="text.secondary"
                              sx={{ fontSize: '12px' }}
                           >
                              {timestamp}
                           </Typography>
                        )}
                     </Stack>
                     {event.note && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
                           {event.note}
                        </Typography>
                     )}
                  </Box>
               )
            })}
         </Stack>
         <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            gap={1}
            sx={{ mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}
         >
            <Typography variant="body2">فرم سرویس</Typography>
            <Chip
               size="small"
               variant="outlined"
               color={task.serviceFormReceived ? 'success' : 'default'}
               label={task.serviceFormReceived ? 'دریافت شده' : 'دریافت نشده'}
            />
         </Stack>
      </WorkTaskSection>
   )
}

const WorkTaskInfoTab = (props: TimelineProps) => {
   const { task } = props
   const kiosk = task.kioskInfo
   const location = [kiosk?.city, kiosk?.branchName, kiosk?.branchCode, kiosk?.address].filter(Boolean).join('، ')
   const coverage =
      kiosk &&
      [kiosk.warrantyByCall && 'تلفنی', kiosk.warrantyByVisit && 'مراجعه', kiosk.warrantyByPart && 'قطعه'].filter(Boolean).join('، ')

   return (
      <Stack gap={2}>
         <WorkTaskTimeline {...props} />

         <WorkTaskSection title="کیوسک و محل نصب">
            {kiosk ? (
               <Box sx={infoGrid}>
                  <Box sx={{ gridColumn: '1 / -1' }}>
                     <WorkTaskField label="محل نصب">{location}</WorkTaskField>
                  </Box>
                  <WorkTaskField label="مدل کیوسک">{kiosk.modelName}</WorkTaskField>
                  <WorkTaskField label="فاصله تا مرکز">{`${num(kiosk.distanceKm)} کیلومتر`}</WorkTaskField>
                  <WorkTaskField label="وضعیت گارانتی">{kiosk.isUnderWarranty ? 'دارد' : 'ندارد'}</WorkTaskField>
                  <WorkTaskField label="نوع گارانتی">{coverage}</WorkTaskField>
                  <WorkTaskField label="انقضای گارانتی">{date(kiosk.warrantyEndDate)}</WorkTaskField>
                  <WorkTaskField label="بازدید دوره‌ای">{kiosk.periodicVisitActive ? 'دارد' : 'ندارد'}</WorkTaskField>
                  <WorkTaskField label="بازه بازدید">
                     {kiosk.periodicVisitDays ? `${num(kiosk.periodicVisitDays)} روز` : undefined}
                  </WorkTaskField>
                  <WorkTaskField label="بازدید قبلی">{date(kiosk.lastVisitAt)}</WorkTaskField>
                  <WorkTaskField label="بازدید بعدی">{kiosk.nextVisitAt && <>{date(kiosk.nextVisitAt)}<RelativeDay value={kiosk.nextVisitAt} /></>}</WorkTaskField>
               </Box>
            ) : (
               <WorkTaskField label="مشخصات کیوسک">اطلاعات کیوسک در دسترس نیست.</WorkTaskField>
            )}
         </WorkTaskSection>
      </Stack>
   )
}

export default WorkTaskInfoTab
