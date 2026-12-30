/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute } from '@tanstack/react-router'
import Grid from '@mui/material/Grid2'
import { Box, Button, Fab, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material'
import { useEffect, useMemo, useRef, useState } from 'react'
import HelpdeskConnection from '@components/section/workTasks/HelpdeskConnection'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PrintIcon from '@mui/icons-material/Print'
import { withSnackbar } from '@components/hoc/withSnackbar'
import { snackbarOpenType } from '@type/snackbarOpen'
import { TelecomColumnsType, ServerCtrDataType } from '@components/general/telecomDataGrid/staticData/TelecomDataGridType'
import TelecomDataGrid from '@components/general/telecomDataGrid'
import DataGridIconProvider from '@components/general/telecomDataGrid/components/DataGridIconProvider'
import GeneralDialog from '@components/general/GeneralDialog'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import WorkTaskMobileCard from '@components/section/workTasks/WorkTaskMobileCard'
import WorkTaskStateChip from '@components/section/workTasks/WorkTaskStateChip'
import { useWorkTaskCatalog } from '@components/section/workTasks/WorkTaskDetailsForm'
import { buildWorkTaskCreateForm } from '@src/data/dialogArrays/workTaskForm'
import { CUSTOMER_TASK_TYPES, isTaskClosed, TASK_STATE, TASK_STATES, TASK_TYPES } from '@src/data/type/lookups'
import { assigneePayload, type TaskAssignee } from '@src/data/type/workTaskAssignment'
import { canAssignWorkTask, useWorkTaskTransitions } from '@hooks/useWorkTaskTransitions'
import { useWorkTaskLookups } from '@hooks/useWorkTaskLookups'
import { usePostQuery } from '@hooks/usePostQuery'
import { useUserScope } from '@hooks/useUserScope'
import { useAccessCheck } from '@utility/accessCheck'
import { useDevice } from '@hooks/useDevice'
import { sizeConverter } from '@utility/sizeConverter'
import { dateFn } from '@utility/dateConverter'
import { num } from '@components/section/statements/statementFormat'
import { buildPayload } from '@utility/buildPayload'
import { useWorkTaskPdf } from '@hooks/useWorkTaskPdf'
import WorkTaskBulkBar from '@components/section/workTasks/WorkTaskBulkBar'
import WorkTaskStepButton from '@components/section/workTasks/WorkTaskStepButton'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import WorkTaskFilterBar, { EMPTY_WORKTASK_FILTER, WorkTaskFilterState } from '@components/section/workTasks/WorkTaskFilterBar'
import Chip from '@mui/material/Chip'
import { defaultQuickFilter } from '@components/section/workTasks/WorkTaskQuickFilters'

export const Route = createFileRoute('/(workTasks)/workTasksList')({
   component: withSnackbar(WorkTasksList),
   staticData: { breadcrumb: 'دستورکارها' },
})

const PAGE_SIZE = 50
// the delay: a finished task has its delayDays; an open overdue one is counted from the deadline until now
const delayText = (r: any) => {
   if (r.delayDays) return `${num(r.delayDays)} روز`
   if (r.isOverdue && r.dueAt) {
      const hours = Math.floor((Date.now() - new Date(r.dueAt).getTime()) / 3600000)
      return hours >= 24 ? `${num(Math.floor(hours / 24))} روز` : `${num(Math.max(hours, 1))} ساعت`
   }
   return ''
}
// warranty at the time the problem was reported
const hasWarranty = (r: any) => !!r.kioskWarrantyEndDate && !!r.reportedAt && new Date(r.kioskWarrantyEndDate) >= new Date(r.reportedAt)

function WorkTasksList({ snackbarOpen }: { snackbarOpen: snackbarOpenType }) {
   const { isMobile } = useDevice()
   const { canPerform } = useAccessCheck()
   const { isCustomer, isContractor } = useUserScope()
   const lookups = useWorkTaskLookups()
   const stateRules = useWorkTaskTransitions()
   const canCreate = canPerform(201) // "Task - Create"; the server also checks the customer rules
   const canEditTask = canPerform(202) // "Task - Edit"
   const canEditClosed = canPerform(207) // editing a finished / cancelled / approved task
   const canPrint = canPerform(115) // "Reports": the printed form (GET api/Report/WorkTaskPdf) needs it

   const [filter, setFilter] = useState<WorkTaskFilterState>(() => defaultQuickFilter(EMPTY_WORKTASK_FILTER))
   const [serverCtrl, setServerCtrl] = useState<ServerCtrDataType | null>(null) // the grid's search text and page
   const [selectedIDs, setSelectedIDs] = useState<number[]>([]) // the ticked rows (they survive a page change)
   const [clearSelectionKey, setClearSelectionKey] = useState<null | undefined>(undefined)
   const selectedID = selectedIDs.length === 1 ? selectedIDs[0] : undefined // view / edit work on exactly one row
   const rowCache = useRef(new Map<number, any>()) // every row seen, so a selected row from another page is still known
   const [adding, setAdding] = useState(false)
   const catalog = useWorkTaskCatalog(adding && !isCustomer)
   const [mobileItems, setMobileItems] = useState<any[]>([])
   const [mobileSearch, setMobileSearch] = useState('')

   const page = serverCtrl?.currentPage ?? 1
   // The server pages and filters: this is the exact body of POST api/WorkTask/ListWorkTasks (WorkTaskFilter)
   const body = useMemo(
      () => ({
         states: filter.states.length ? filter.states.map((s) => s.id) : null,
         types: filter.types.length ? filter.types.map((t) => t.id) : null,
         customerID: filter.customer?.id ?? null,
         cityID: filter.city?.id ?? null,
         assignedToID: filter.assignedTo?.id ?? null,
         kioskSerial: filter.kioskSerial.trim() || null,
         branchCode: filter.branchCode.trim() || null,
         branchName: filter.branchName.trim() || null,
         reportedFrom: filter.from,
         reportedTo: filter.to,
         overdueOnly: filter.overdueOnly ? true : null,
         text: serverCtrl?.globalFilter || null,
         index: (page - 1) * PAGE_SIZE,
         number: PAGE_SIZE,
      }),
      [serverCtrl?.globalFilter, filter, page]
   )

   const countFilter = useMemo(
      () => ({
         customerID: body.customerID,
         cityID: body.cityID,
         assignedToID: body.assignedToID,
         kioskSerial: body.kioskSerial,
         branchCode: body.branchCode,
         branchName: body.branchName,
         reportedFrom: body.reportedFrom,
         reportedTo: body.reportedTo,
         overdueOnly: body.overdueOnly,
         text: body.text,
      }),
      [
         body.customerID,
         body.cityID,
         body.assignedToID,
         body.kioskSerial,
         body.branchCode,
         body.branchName,
         body.reportedFrom,
         body.reportedTo,
         body.overdueOnly,
         body.text,
      ]
   )

   const list = usePostQuery<{ items: any[]; total: number }>('api/WorkTask/ListWorkTasks', 'list-worktasks', body)
   const items = list.data?.value?.items ?? []
   items.forEach((i) => rowCache.current.set(i.id, i))
   const total = list.data?.value?.total ?? 0

   // a new filter or search always starts from page 1
   const changeFilter = (next: WorkTaskFilterState) => {
      setFilter(next)
      setServerCtrl((prev) => ({ ...prev, currentPage: 1 }))
   }
   useEffect(() => {
      setServerCtrl((prev) => (prev && prev.currentPage !== 1 ? { ...prev, currentPage: 1 } : prev))
   }, [serverCtrl?.globalFilter])

   // mobile: the pages pile up under each other ("load more"); mobile has its own search box
   useEffect(() => {
      if (!isMobile) return
      const t = setTimeout(() => setServerCtrl((prev) => ({ ...prev, globalFilter: mobileSearch, currentPage: 1 })), 400)
      return () => clearTimeout(t)
   }, [mobileSearch, isMobile])
   useEffect(() => {
      if (!isMobile || !list.data?.value) return
      setMobileItems((prev) => {
         if (page === 1) return list.data!.value.items
         const known = new Set(prev.map((k) => k.id))
         return [...prev, ...list.data!.value.items.filter((k: any) => !known.has(k.id))]
      })
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [list.data, isMobile])

   const open = (id: number) => window.open(`/workTaskDetail/${id}`, '_blank')

   const { print: printTask, printingID, printMany, printingMany } = useWorkTaskPdf(snackbarOpen)

   // same rule as the edit button on the task page (the server checks again)
   const selectedRow = selectedID !== undefined ? rowCache.current.get(selectedID) : undefined
   const selectedTasks = selectedIDs.map((id) => rowCache.current.get(id)).filter(Boolean)
   const clearSelection = () => {
      setSelectedIDs([])
      setClearSelectionKey(null)
      setTimeout(() => setClearSelectionKey(undefined), 0)
   }
   const canEditSelected =
      !isCustomer && canEditTask && !!selectedRow && !selectedRow.isLocked && (!isTaskClosed(selectedRow.state) || canEditClosed)

   const taskTypeOptions = isCustomer ? CUSTOMER_TASK_TYPES : TASK_TYPES
   const createForm = buildWorkTaskCreateForm({
      isMobile,
      isCustomer,
      canAssign: canAssignWorkTask(TASK_STATE.NEW, stateRules, canPerform),
   })

   // the columns that used to be 14 are 8: related values share a cell (they are still searched and sorted as one text)
   const columns: TelecomColumnsType[] = [
      {
         field: 'id',
         headerName: 'کد',
         width: sizeConverter(80, 'width'),
         renderCell: (p) => <Typography variant="body2">#{p.row.id}</Typography>,
      },
      {
         field: 'kioskSerial',
         headerName: 'سریال',
         width: sizeConverter(130, 'width'),
         renderCell: (p) => (
            <Typography variant="body2" noWrap dir="ltr">
               {p.row.kioskSerial ?? '-'}
            </Typography>
         ),
      },
      { field: 'typeName', headerName: 'نوع فعالیت', width: sizeConverter(130, 'width') },
      {
         field: 'stateName',
         headerName: 'وضعیت',
         width: sizeConverter(140, 'width'),
         renderCell: (p) => <WorkTaskStateChip task={p.row} />,
      },
      ...(isCustomer
         ? []
         : [
              {
                 field: 'contractorName',
                 headerName: 'نام پیمانکار',
                 width: sizeConverter(150, 'width'),
                 renderCell: (p) => (
                    <Typography variant="body2" noWrap>
                       {p.row.contractorName ?? '-'}
                    </Typography>
                 ),
              } as TelecomColumnsType,
           ]),
      {
         field: 'reportedAt',
         headerName: 'تاریخ و ساعت اعلام',
         width: sizeConverter(160, 'width'),
         valueGetter: (r) => (r.reportedAt ? dateFn(r.reportedAt) : ''),
         renderCell: (p) => (
            <Typography variant="body2" noWrap>
               {p.row.reportedAt ? dateFn(p.row.reportedAt) : ''}
            </Typography>
         ),
      },
      { field: 'reportedIssue', headerName: 'مشکل اعلامی', width: sizeConverter(240, 'width') },
      {
         field: 'dueAt',
         headerName: 'مهلت انجام',
         width: sizeConverter(160, 'width'),
         valueGetter: (r) => (r.dueAt ? dateFn(r.dueAt) : ''),
         renderCell: (p) => (
            <Typography variant="body2" noWrap>
               {p.row.dueAt ? dateFn(p.row.dueAt) : '-'}
            </Typography>
         ),
      },
      {
         field: 'delay',
         headerName: 'زمان دیرکرد',
         width: sizeConverter(110, 'width'),
         valueGetter: (r) => delayText(r),
         renderCell: (p) => {
            const t = delayText(p.row)
            return t ? (
               <Typography variant="body2" color="error" noWrap>
                  {t}
               </Typography>
            ) : (
               <Typography variant="body2" color="text.secondary">
                  -
               </Typography>
            )
         },
      },
      {
         // کد و نام شعبه دو فیلد جدا هستند و این‌جا کنار هم نمایش داده می‌شوند
         field: 'branchName',
         headerName: 'نام و کد شعبه',
         width: sizeConverter(200, 'width'),
         valueGetter: (r) => `${r.branchCode ?? ''} ${r.branchName ?? ''}`,
         renderCell: (p) => (
            <Typography variant="body2" noWrap>
               {[p.row.branchCode, p.row.branchName].filter(Boolean).join(' - ') || '-'}
            </Typography>
         ),
      },
      {
         field: 'warranty',
         headerName: 'گارانتی',
         width: sizeConverter(100, 'width'),
         valueGetter: (r) => (hasWarranty(r) ? 'دارد' : 'ندارد'),
         renderCell: (p) => (
            <Chip
               size="small"
               variant="outlined"
               color={hasWarranty(p.row) ? 'success' : 'default'}
               label={hasWarranty(p.row) ? 'دارد' : 'ندارد'}
            />
         ),
      },
      {
         field: 'numberOfVisits',
         headerName: 'تعداد مراجعه',
         width: sizeConverter(100, 'width'),
         renderCell: (p) => <Typography variant="body2">{num(p.row.numberOfVisits ?? 0)}</Typography>,
      },
      // all the row's buttons in one column, pinned to the edge so it stays in view when the table scrolls
      {
         field: 'actions',
         headerName: 'عملیات',
         width: sizeConverter(isCustomer ? 80 : 230, 'width'),
         sortLock: true,
         renderCell: (p: { row: Record<string, any> }) => (
            <Grid container alignItems="center" justifyContent="center" wrap="nowrap" gap={0.25}>
               {!isCustomer && <WorkTaskStepButton task={p.row} snackbarOpen={snackbarOpen} onDone={() => list.refetch()} />}
               <Tooltip title="مشاهده">
                  <IconButton
                     size="small"
                     color="primary"
                     onClick={(e) => {
                        e.stopPropagation()
                        open(p.row.id)
                     }}
                  >
                     <OpenInNewIcon fontSize="small" />
                  </IconButton>
               </Tooltip>
               {canPrint && (
                  <Tooltip title="چاپ فرم">
                     <span>
                        <IconButton
                           size="small"
                           color="primary"
                           disabled={printingID !== null}
                           onClick={(e) => {
                              e.stopPropagation()
                              printTask(p.row.id)
                           }}
                        >
                           {printingID === p.row.id ? <CustomCircularProgress thickness={3} size={18} /> : <PrintIcon fontSize="small" />}
                        </IconButton>
                     </span>
                  </Tooltip>
               )}
            </Grid>
         ),
      },
   ]

   const isLoading = lookups.isLoading || (list.isLoading && !list.data)

   return (
      <Grid
         container
         size={12}
         sx={{
            position: 'relative',
            alignContent: 'flex-start',
            height: isMobile ? '100dvh' : 'auto',
            overflow: isMobile ? 'hidden' : 'visible',
         }}
      >
         <Grid size={12}>
            <Stack direction={{ xs: 'column', md: 'row' }} gap={1} alignItems={{ md: 'flex-start' }} sx={{ minWidth: 0, mb: 1 }}>
               <Paper variant="outlined" sx={{ px: 1, py: 0.75, minWidth: 0, flex: 1, borderRadius: 2 }}>
                  <WorkTaskFilterBar
                     value={filter}
                     countFilter={countFilter}
                     onChange={changeFilter}
                     customers={lookups.options.customerID}
                     cities={lookups.options.cityID}
                     technicians={lookups.options.assignedToID}
                     isCustomer={isCustomer}
                  />
               </Paper>
               {canCreate && canPerform(111) && !isCustomer && !isContractor && <HelpdeskConnection />}
            </Stack>
         </Grid>
         {isLoading ? (
            <Grid sx={{ m: 'auto', mt: isMobile ? '50%' : '20%' }}>
               <CustomCircularProgress thickness={2} size={60} />
            </Grid>
         ) : isMobile ? (
            // ---------------- mobile: search + cards + "load more" ----------------
            <Box
               sx={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  overflowY: 'auto',
                  gap: 1.5,
                  pb: isMobile ? 35 : 0,
               }}
            >
               <TextFieldComp
                  placeholder="جستجو در شرح مشکل و توضیحات"
                  textFieldProps={{ size: 'small', value: mobileSearch }}
                  onChange={(e) => setMobileSearch(e.target.value)}
               />

               {mobileItems.map((t) => (
                  <WorkTaskMobileCard key={t.id} task={t} onOpen={() => open(t.id)} />
               ))}
               {mobileItems.length < total && (
                  <Button
                     variant="cancel"
                     onClick={() => setServerCtrl((prev) => ({ ...prev, currentPage: page + 1 }))}
                     disabled={list.isFetching}
                  >
                     بیشتر
                  </Button>
               )}
               <Typography variant="caption" textAlign="center">
                  {mobileItems.length} از {total}
               </Typography>
               {canCreate && (
                  <Fab color="primary" sx={{ position: 'fixed', bottom: 70, right: 16, zIndex: 10 }} onClick={() => setAdding(true)}>
                     <AddIcon />
                  </Fab>
               )}
            </Box>
         ) : (
            // ---------------- desktop: filter bar + server-paged grid ----------------
            <Box sx={{ width: '100%' }}>
               {selectedTasks.length > 1 && (
                  <WorkTaskBulkBar
                     tasks={selectedTasks}
                     technicians={lookups.options.assignedToID}
                     contractors={lookups.options.contractorID}
                     snackbarOpen={snackbarOpen}
                     onDone={() => list.refetch()}
                     clearSelection={clearSelection}
                     onPrint={canPrint ? printMany : undefined}
                     printing={printingMany}
                  />
               )}
               <TelecomDataGrid
                  data={items}
                  rowHeight={sizeConverter(46, 'height')}
                  loading={list.isFetching}
                  serverData={{ totalDataCount: total, maxRowInPage: PAGE_SIZE, currentPage: page }}
                  setServerCtrData={setServerCtrl}
                  maxRowInPage={PAGE_SIZE}
                  doubleClickFunc={(row) => open(row?.id)}
                  CustomToolBar={() => (
                     <Grid container size={'auto'} spacing={sizeConverter(4, 'spaceX')}>
                        {!isCustomer && canEditTask && (
                           <DataGridIconProvider
                              toolTipText={'ویرایش'}
                              Icon={EditIcon}
                              disable={!canEditSelected}
                              clickFunc={() => selectedID && open(selectedID)}
                           />
                        )}
                        {canCreate && (
                           <DataGridIconProvider
                              toolTipText={'ثبت دستورکار'}
                              Icon={AddIcon}
                              disable={false}
                              clickFunc={() => setAdding(true)}
                           />
                        )}
                     </Grid>
                  )}
                  setRows={(data: any) => data && setSelectedIDs([...data])}
                  defaultRowSelectionIDs={clearSelectionKey === null ? (null as any) : undefined}
                  multiSelect={!isCustomer}
                  disableRowSelection={false}
                  pinnedColumnsProps={{ right: ['actions'] }}
                  columns={columns}
               />
            </Box>
         )}

         {adding && (
            <GeneralDialog
               open="add"
               title="ثبت دستورکار"
               width={sizeConverter(680, 'width')}
               close={() => setAdding(false)}
               array={createForm}
               createEndpoint="api/WorkTask/AddWorkTask"
               autoCompleteOption={{
                  workTaskType: taskTypeOptions,
                  state: TASK_STATES.filter((o) => o.id === TASK_STATE.DRAFT || o.id === TASK_STATE.NEW),
                  errorIDs: (catalog.data?.value?.errors ?? []).map((e) => ({
                     id: e.id,
                     customerIDs: e.customerIDs,
                     name: `${e.code} — ${e.title ?? ''}`,
                  })),
                  customerID: lookups.options.customerID,
                  assignment: lookups.options.assignedToID,
               }}
               addDefaultValue={{
                  workTaskType: taskTypeOptions.find((o) => o.id === 1002),
                  state: TASK_STATES.find((o) => o.id === TASK_STATE.NEW),
               }}
               sendFinalData
               apiValueGetter={
                  ((data: any) => {
                     const payload: Record<string, unknown> = buildPayload(createForm, data, {})
                     // the form holds the whole chosen kiosk; the server only needs its id
                     delete payload.kiosk
                     if (data?.kiosk?.id) payload.kioskID = data.kiosk.id
                     // the server's ReportedAt is not nullable: leave it out to mean "now"
                     if (!payload.reportedAt) delete payload.reportedAt
                     const { assignment, ...fields } = payload
                     return { ...fields, ...assigneePayload(fields.state === TASK_STATE.DRAFT ? null : (assignment as TaskAssignee)) }
                  }) as any
               }
               wrapperFunc={(created) => {
                  list.refetch()
                  if (created?.id) open(created.id)
               }}
               snackbarOpen={snackbarOpen}
            />
         )}
      </Grid>
   )
}
