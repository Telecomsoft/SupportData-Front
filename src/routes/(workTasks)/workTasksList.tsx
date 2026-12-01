/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute } from '@tanstack/react-router'
import Grid from '@mui/material/Grid2'
import { Box, Button, Dialog, DialogContent, Fab, IconButton, Tooltip, Typography } from '@mui/material'
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { BranchKiosksContext } from '@components/section/workTasks/KioskSearchField'
import HelpdeskDrafts, { type BankDraft } from '@components/section/workTasks/HelpdeskDrafts'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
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
import WorkTaskDetailsDialog from '@components/section/workTasks/WorkTaskDetailsDialog'
import { buildWorkTaskCreateForm, buildWorkTaskEditForm } from '@src/data/dialogArrays/workTaskForm'
import { CUSTOMER_TASK_TYPES, isTaskClosed, TASK_TYPES } from '@src/data/type/lookups'
import { useWorkTaskLookups } from '@hooks/useWorkTaskLookups'
import { usePostQuery } from '@hooks/usePostQuery'
import { useGetData } from '@hooks/useGetData'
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
import StyledTextField from '@components/general/input/StyledTextField'
import WorkTaskFilterBar, { EMPTY_WORKTASK_FILTER, WorkTaskFilterState } from '@components/section/workTasks/WorkTaskFilterBar'

export const Route = createFileRoute('/(workTasks)/workTasksList')({
    component: withSnackbar(WorkTasksList),
    staticData: { breadcrumb: 'دستورکارها' },
})

const PAGE_SIZE = 50

/** The edit dialog of one task (the same items as the add dialog). It loads the task itself, so nothing the list row lacks is lost on save. */
const EditTaskDialog = ({ taskID, close, onSaved, snackbarOpen, lookups, isMobile }: {
    taskID: number; close: () => void; onSaved: () => void; snackbarOpen: snackbarOpenType; lookups: ReturnType<typeof useWorkTaskLookups>; isMobile: boolean
}) => {
    const taskQuery = useGetData<any>(`api/WorkTask/GetWorkTask/${taskID}`, 'worktask-detail', { ids: [String(taskID)] })
    const t = taskQuery.data?.value
    const form = useMemo(() => buildWorkTaskEditForm({ isMobile }), [isMobile])

    // always edit the freshest copy: wait for the (re)fetch before the form opens
    if (!t || taskQuery.isFetching) {
        return <Dialog open onClose={close}><DialogContent sx={{ p: 4 }}><CustomCircularProgress thickness={2} size={50} /></DialogContent></Dialog>
    }
    return (
        <GeneralDialog
            open="edit"
            title={`ویرایش دستورکار #${t.id}`}
            width={sizeConverter(680, 'width')}
            close={close}
            array={form}
            editEndpoint="api/WorkTask/UpdateWorkTask"
            autoCompleteOption={{ workTaskType: TASK_TYPES, customerID: lookups.options.customerID, assignedToID: lookups.options.assignedToID }}
            defaultValue={{ ...t }}
            sendFinalData
            apiValueGetter={((data: any) => {
                // the whole current row is the base, so fields that are not in the dialog keep their value.
                // `errors` is only for display (the server fills it on GET); locked items are not sent (the server ignores them here)
                const { errors: _errors, ...base } = t
                void _errors
                return buildPayload(form.filter((i) => !i.editDisabled), data, base)
            }) as any}
            wrapperFunc={onSaved}
            snackbarOpen={snackbarOpen}
        />
    )
}

function WorkTasksList({ snackbarOpen }: { snackbarOpen: snackbarOpenType }) {
    const { isMobile } = useDevice()
    const { canPerform } = useAccessCheck()
    const { isCustomer, isContractor } = useUserScope()
    const lookups = useWorkTaskLookups()
    const canCreate = canPerform(201)                 // "Task - Create"; the server also checks the customer rules
    const canEditTask = canPerform(202)               // "Task - Edit"
    const canEditClosed = canPerform(207)             // editing a finished / cancelled / approved task
    const canPrint = canPerform(115)                  // "Reports": the printed form (GET api/Report/WorkTaskPdf) needs it

    const [filter, setFilter] = useState<WorkTaskFilterState>(EMPTY_WORKTASK_FILTER)
    const [serverCtrl, setServerCtrl] = useState<ServerCtrDataType | null>(null)   // the grid's search text and page
    const [selectedIDs, setSelectedIDs] = useState<number[]>([])         // the ticked rows (they survive a page change)
    const [clearSelectionKey, setClearSelectionKey] = useState<null | undefined>(undefined)
    const selectedID = selectedIDs.length === 1 ? selectedIDs[0] : undefined   // view / edit work on exactly one row
    const rowCache = useRef(new Map<number, any>())                            // every row seen, so a selected row from another page is still known
    const [draft, setDraft] = useState<BankDraft>()
    const [showDrafts, setShowDrafts] = useState(false)
    const [draftVersion, setDraftVersion] = useState(0)
    const [adding, setAdding] = useState(false)
    const [editingID, setEditingID] = useState<number | null>(null)   // the task whose edit dialog is open
    const [costsTaskID, setCostsTaskID] = useState<number | null>(null)   // the task whose diagnosis / costs dialog is open
    const [mobileItems, setMobileItems] = useState<any[]>([])
    const [mobileSearch, setMobileSearch] = useState('')

    const page = serverCtrl?.currentPage ?? 1
    // The server pages and filters: this is the exact body of POST api/WorkTask/ListWorkTasks (WorkTaskFilter)
    const body = useMemo(() => ({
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
    }), [serverCtrl?.globalFilter, filter, page])

    const list = usePostQuery<{ items: any[]; total: number }>('api/WorkTask/ListWorkTasks', 'list-worktasks', body)
    const items = list.data?.value?.items ?? []
    items.forEach((i) => rowCache.current.set(i.id, i))
    const total = list.data?.value?.total ?? 0

    // a new filter or search always starts from page 1
    const changeFilter = (next: WorkTaskFilterState) => {
        setFilter(next)
        setServerCtrl((prev) => ({ ...prev, currentPage: 1 }))
    }
    useEffect(() => { setServerCtrl((prev) => (prev && prev.currentPage !== 1 ? { ...prev, currentPage: 1 } : prev)) }, [serverCtrl?.globalFilter])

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

    const open = (id: number) => window.open(`/workTaskDetail/${id}`, '_blank',)


    const { print: printTask, printingID, printMany, printingMany } = useWorkTaskPdf(snackbarOpen)

    // same rule as the edit button on the task page (the server checks again)
    const selectedRow = selectedID !== undefined ? rowCache.current.get(selectedID) : undefined
    const selectedTasks = selectedIDs.map((id) => rowCache.current.get(id)).filter(Boolean)
    const clearSelection = () => { setSelectedIDs([]); setClearSelectionKey(null); setTimeout(() => setClearSelectionKey(undefined), 0) }
    const canEditSelected = !isCustomer && canEditTask && !!selectedRow && !selectedRow.isLocked && (!isTaskClosed(selectedRow.state) || canEditClosed)

    const taskTypeOptions = isCustomer ? CUSTOMER_TASK_TYPES : TASK_TYPES
    const createForm = buildWorkTaskCreateForm({ isMobile, isCustomer, canAssign: canPerform(203) })
    // two lines in one cell: the main value and a small second one
    const two = (top: ReactNode, bottom?: ReactNode, ltr = false) => (
        <Box sx={{ lineHeight: 1.25, py: 0.25, minWidth: 0 }}>
            <Typography variant="body2" noWrap dir={ltr ? 'ltr' : undefined} sx={{ textAlign: 'start' }}>{top}</Typography>
            {bottom ? <Typography variant="caption" color="text.secondary" noWrap display="block">{bottom}</Typography> : null}
        </Box>
    )
    const yes = (ok: boolean, label: string) => <Typography variant="caption" display="block" noWrap color={ok ? 'success.main' : 'text.secondary'}>{label}: {ok ? 'بله' : 'خیر'}</Typography>

    // the columns that used to be 14 are 8: related values share a cell (they are still searched and sorted as one text)
    const columns: TelecomColumnsType[] = [
        {
            field: 'id', headerName: 'دستورکار', width: sizeConverter(110, 'width'),
            valueGetter: (r) => `${r.id} ${r.typeName ?? ''}`,
            renderCell: (p) => two(`#${p.row.id}`, p.row.typeName),
        },
        {
            field: 'stateName', headerName: 'وضعیت', width: sizeConverter(150, 'width'),
            renderCell: (p) => (
                <Box sx={{ lineHeight: 1.25 }}>
                    <WorkTaskStateChip task={p.row} />
                    {p.row.isOverdue || p.row.delayDays ? (
                        <Typography variant="caption" color="error" display="block" noWrap>
                            {p.row.isOverdue ? 'دیرکرد' : ''}{p.row.delayDays ? ` ${num(p.row.delayDays)} روز تاخیر` : ''}
                        </Typography>
                    ) : null}
                </Box>
            ),
        },
        {
            field: 'kioskSerial', headerName: isCustomer ? 'کیوسک' : 'کیوسک / مشتری', width: sizeConverter(190, 'width'),
            valueGetter: (r) => `${r.kioskSerial ?? ''} ${r.customerName ?? ''} ${r.branchName ?? ''}`,
            renderCell: (p) => two(p.row.kioskSerial ?? '-', isCustomer ? p.row.branchName : p.row.customerName, true),
        },
        ...(isCustomer ? [] : [{
            field: 'assignedToName', headerName: 'ارجاع‌شده به / پیمانکار', width: sizeConverter(170, 'width'),
            valueGetter: (r) => `${r.assignedToName ?? ''} ${r.contractorName ?? ''}`,
            renderCell: (p) => two(p.row.assignedToName ?? '-', p.row.contractorName ? `پیمانکار: ${p.row.contractorName}` : ''),
        } as TelecomColumnsType]),
        {
            field: 'reportedAt', headerName: 'گزارش / مهلت', width: sizeConverter(160, 'width'),
            valueGetter: (r) => `${r.reportedAt ? dateFn(r.reportedAt) : ''} ${r.dueAt ? dateFn(r.dueAt) : ''}`,
            renderCell: (p) => two(p.row.reportedAt ? dateFn(p.row.reportedAt) : '', p.row.dueAt ? `مهلت: ${dateFn(p.row.dueAt)}` : ''),
        },
        {
            field: 'finishedAt', headerName: 'زمان اتمام', width: sizeConverter(150, 'width'),
            valueGetter: (r) => (r.finishedAt ? dateFn(r.finishedAt) : ''),
            renderCell: (p) => two(p.row.finishedAt ? dateFn(p.row.finishedAt) : ''),
        },
        {
            field: 'serviceFormReceived', headerName: 'فرم / پرداخت', width: sizeConverter(120, 'width'),
            valueGetter: (r) => `${r.serviceFormReceived ? 'فرم دریافت شده' : 'فرم نشده'} ${r.isPaid ? 'پرداخت شده' : 'پرداخت نشده'}`,
            renderCell: (p) => <Box sx={{ lineHeight: 1.25 }}>{yes(!!p.row.serviceFormReceived, 'فرم')}{yes(!!p.row.isPaid, 'پرداخت')}</Box>,
        },
        { field: 'reportedIssue', headerName: 'شرح مشکل', width: sizeConverter(240, 'width') },
        // all the row's buttons in one column, pinned to the left edge so it stays in view when the table scrolls
        {
            field: 'actions', headerName: 'عملیات', width: sizeConverter(isCustomer ? 80 : 230, 'width'), sortLock: true,
            renderCell: (p: { row: Record<string, any> }) => {
                const canCosts = !isCustomer && canEditTask && !p.row.isLocked && (!isTaskClosed(p.row.state) || canEditClosed)
                return (
                    <Grid container alignItems="center" justifyContent="center" wrap="nowrap" gap={0.25}>
                        {!isCustomer && <WorkTaskStepButton task={p.row} snackbarOpen={snackbarOpen} onDone={() => list.refetch()} />}
                        <Tooltip title="مشاهده">
                            <IconButton size="small" color="primary" onClick={(e) => { e.stopPropagation(); open(p.row.id) }}><OpenInNewIcon fontSize="small" /></IconButton>
                        </Tooltip>
                        {canCosts && (
                            <Tooltip title="تشخیص و هزینه‌ها">
                                <IconButton size="small" color="primary" onClick={(e) => { e.stopPropagation(); setCostsTaskID(p.row.id) }}><ReceiptLongIcon fontSize="small" /></IconButton>
                            </Tooltip>
                        )}
                        {canPrint && (
                            <Tooltip title="چاپ فرم">
                                <span>
                                    <IconButton size="small" color="primary" disabled={printingID !== null} onClick={(e) => { e.stopPropagation(); printTask(p.row.id) }}>
                                        {printingID === p.row.id ? <CustomCircularProgress thickness={3} size={18} /> : <PrintIcon fontSize="small" />}
                                    </IconButton>
                                </span>
                            </Tooltip>
                        )}
                    </Grid>
                )
            },
        },
    ]

    const isLoading = lookups.isLoading || (list.isLoading && !list.data)

    return (
        <Grid container size={12} sx={{ position: 'relative', height: isMobile ? '100dvh' : 'auto', overflow: isMobile ? 'hidden' : 'visible', }}>
            {canCreate && canPerform(111) && !isCustomer && !isContractor && <Grid size={12}><HelpdeskDrafts show={showDrafts} setShow={setShowDrafts} version={draftVersion} review={d => { setDraft(d); setAdding(true) }} /></Grid>}
            {isLoading ? (
                <Grid sx={{ m: 'auto', mt: isMobile ? '50%' : '20%', }}><CustomCircularProgress thickness={2} size={60} /></Grid>
            ) : isMobile ? (
                // ---------------- mobile: search + cards + "load more" ----------------
                <Box sx={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflowY: 'auto', gap: 1.5 ,pb: isMobile ? 35 : 0, }}>
                    <StyledTextField size="small" placeholder="جستجو در شرح مشکل و توضیحات" value={mobileSearch} onChange={(e) => setMobileSearch(e.target.value)} />
                    <WorkTaskFilterBar value={filter} onChange={changeFilter} customers={lookups.options.customerID} cities={lookups.options.cityID} technicians={lookups.options.assignedToID} isCustomer={isCustomer} />
                    {mobileItems.map((t) => <WorkTaskMobileCard key={t.id} task={t} onOpen={() => open(t.id)} />)}
                    {mobileItems.length < total && (
                        <Button variant="cancel" onClick={() => setServerCtrl((prev) => ({ ...prev, currentPage: page + 1 }))} disabled={list.isFetching}>بیشتر</Button>
                    )}
                    <Typography variant="caption" textAlign="center">{mobileItems.length} از {total}</Typography>
                    {canCreate && (
                        <Fab color="primary" sx={{ position: 'fixed', bottom: 70, right: 16, zIndex: 10 }} onClick={() => setAdding(true)}><AddIcon /></Fab>
                    )}
                </Box>
            ) : (
                // ---------------- desktop: filter bar + server-paged grid ----------------
                <Box sx={{ width: '100%' }}>
                    <WorkTaskFilterBar value={filter} onChange={changeFilter} customers={lookups.options.customerID} cities={lookups.options.cityID} technicians={lookups.options.assignedToID} isCustomer={isCustomer} />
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
                        height={sizeConverter(430, 'height')}
                        rowHeight={sizeConverter(46, 'height')}
                        loading={list.isFetching}
                        serverData={{ totalDataCount: total, maxRowInPage: PAGE_SIZE, currentPage: page }}
                        setServerCtrData={setServerCtrl}
                        maxRowInPage={PAGE_SIZE}
                        doubleClickFunc={() => selectedID && open(selectedID)}
                        CustomToolBar={() => (
                            <Grid container size={'auto'} spacing={sizeConverter(4, 'spaceX')}>
                                {!isCustomer && canEditTask && <DataGridIconProvider toolTipText={'ویرایش'} Icon={EditIcon} disable={!canEditSelected} clickFunc={() => selectedID && setEditingID(selectedID)} />}
                                {canCreate && <DataGridIconProvider toolTipText={'ثبت دستورکار'} Icon={AddIcon} disable={false} clickFunc={() => setAdding(true)} />}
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

            {editingID !== null && (
                <EditTaskDialog taskID={editingID} close={() => setEditingID(null)} onSaved={() => list.refetch()} snackbarOpen={snackbarOpen} lookups={lookups} isMobile={isMobile} />
            )}

            {costsTaskID !== null && (
                <WorkTaskDetailsDialog taskID={costsTaskID} close={() => setCostsTaskID(null)} onSaved={() => list.refetch()} snackbarOpen={snackbarOpen} />
            )}

            {adding && (<BranchKiosksContext.Provider value={draft?.kiosks}>
                <GeneralDialog
                    open="add"
                    title={draft ? `بررسی درخواست ${draft.ticketCode}` : "ثبت دستورکار"}
                    width={sizeConverter(680, 'width')}
                    close={() => { setAdding(false); if (draft) setShowDrafts(true); setDraft(undefined) }}
                    array={createForm}
                    createEndpoint={draft ? `api/WorkTask/AddWorkTask?helpdeskDraftId=${draft.id}` : "api/WorkTask/AddWorkTask"}
                    autoCompleteOption={{
                        workTaskType: taskTypeOptions,
                        customerID: lookups.options.customerID,
                        assignedToID: lookups.options.assignedToID,
                    }}
                    addDefaultValue={{ ...(draft ? { kiosk: draft.kiosks?.length === 1 ? draft.kiosks[0] : null, reportedIssue: draft.reportedIssue, description: draft.description, reportedAt: draft.reportedAt } : {}), workTaskType: taskTypeOptions.find((o) => o.id === 1002) }}
                    sendFinalData
                    apiValueGetter={((data: any) => {
                        const payload: Record<string, unknown> = buildPayload(createForm, data, {})
                        // the form holds the whole chosen kiosk; the server only needs its id
                        delete payload.kiosk
                        if (data?.kiosk?.id) payload.kioskID = data.kiosk.id
                        // the server's ReportedAt is not nullable: leave it out to mean "now"
                        if (!payload.reportedAt) delete payload.reportedAt
                        return payload
                    }) as any}
                    wrapperFunc={(created) => { if (draft) { setShowDrafts(false); setDraftVersion(v => v + 1) }; list.refetch(); if (created?.id) open(created.id) }}
                    snackbarOpen={snackbarOpen}
                />
            </BranchKiosksContext.Provider>
            )}
        </Grid>
    )
}
