import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Skeleton, Stack, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import PartTransferStateChip from '@components/section/partTransfers/PartTransferStateChip'
import { useDevice } from '@hooks/useDevice'
import { useGetData } from '@hooks/useGetData'
import { usePostData } from '@hooks/usePostData'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import type { snackbarOpenType } from '@type/snackbarOpen'
import { nameOf, PART_KINDS, PART_STATE, PART_STATES } from '@src/data/type/lookups'
import { dateFn } from '@utility/dateConverter'
import { useWorkTaskCatalog } from './WorkTaskDetailsForm'
import { WorkTaskSection } from './WorkTaskSection'

type InstalledPart = { id: number; deviceModelID: number; deviceModelName?: string; serial?: string }
type StockPart = { deviceModelID: number; deviceModelName?: string; quantity: number; serials: string[]; isSerialTracked: boolean }
type PartChange = { id: number; deviceModelID: number; name?: string; serial?: string; installed: boolean; removed: boolean }
type Transfer = {
    id: number; deviceModelID: number; deviceModelName?: string; kind: number; state: number;
    quantity: number; serials?: string[] | null; date: string; description?: string
}
type Inventory = {
    installed: InstalledPart[]; available: StockPart[]; technicianID?: number; technicianName?: string;
    canChange: boolean; transfers: Transfer[]
}
type Operation = 'install' | 'replace' | 'remove'
type ChangeRequest = { workTaskID: number; technicianID: number; removeKioskPartID?: number; fitDeviceModelID?: number; fitSerial?: string; note: string }
type Props = {
    taskID: number; kioskID?: number; kioskSerial?: string; revision: number; partChanges?: PartChange[] | null;
    legacyModelIDs?: number[] | null; onSaved: () => void; snackbarOpen: snackbarOpenType
}

const labels = { install: 'نصب قطعه', replace: 'تعویض قطعه', remove: 'خارج کردن قطعه' }
const modelName = (part: InstalledPart | StockPart) => part.deviceModelName || `مدل #${part.deviceModelID}`
const installedLabel = (part: InstalledPart) =>
    `${modelName(part)} · ${part.serial ? `سریال ${part.serial}` : `شناسه #${part.id}`}`
const quantity = new Intl.NumberFormat('fa-IR')

function PartChangeDialog({ operation, inventory, taskID, onClose, onSaved, onConflict }: {
    operation: Operation; inventory: Inventory; taskID: number; onClose: () => void; onSaved: () => void; onConflict: () => void
}) {
    const { isMobile } = useDevice()
    const [outID, setOutID] = useState<number | null>(null)
    const [inID, setInID] = useState<number | null>(null)
    const [serial, setSerial] = useState('')
    const [note, setNote] = useState('')
    const [error, setError] = useState('')
    const request = usePostData<ChangeRequest, { error: number; errorMessage?: string }>('api/WorkTask/ReplaceKioskPart')
    const needsOut = operation !== 'install'
    const needsIn = operation !== 'remove'
    const outPart = inventory.installed.find(part => part.id === outID)
    const available = inventory.available.filter(part => !part.isSerialTracked || part.serials.length > 0)
    const inPart = available.find(part => part.deviceModelID === inID)
    const needsSerial = inPart?.isSerialTracked
    const installedOptions = inventory.installed.map(part => ({ id: part.id, name: installedLabel(part) }))
    const stockOptions = available.map(part => ({
        id: part.deviceModelID, name: `${modelName(part)} · موجودی ${quantity.format(part.quantity)}`,
    }))
    const serialOptions = inPart?.serials.map(value => ({ id: value, name: value })) ?? []
    const valid = inventory.canChange && inventory.technicianID && (!needsOut || outPart)
        && (!needsIn || (inPart && (!needsSerial || inPart.serials.includes(serial))))

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!valid || !inventory.technicianID || request.isPending) return
        setError('')
        try {
            const result = await request.mutateAsync({
                workTaskID: taskID, technicianID: inventory.technicianID,
                removeKioskPartID: outPart?.id, fitDeviceModelID: inPart?.deviceModelID,
                fitSerial: needsSerial ? serial : undefined, note: note.trim(),
            })
            if (result.error === 0) onSaved()
            else {
                setError(result.errorMessage || 'ثبت تغییر قطعه انجام نشد.')
                if (result.error === 409) onConflict()
            }
        } catch {
            setError('نتیجهٔ ثبت دریافت نشد. موجودی را بررسی کنید و در صورت نیاز دوباره تلاش کنید.')
            onConflict()
        }
    }

    return (
        <Dialog open fullWidth maxWidth="sm" onClose={request.isPending ? undefined : onClose} aria-labelledby="part-change-title">
            <Box component="form" onSubmit={submit}>
                <DialogTitle id="part-change-title">{labels[operation]}</DialogTitle>
                <DialogContent dividers>
                    <Stack gap={2}>
                        <Typography variant="body2" color="text.secondary">
                            {needsIn ? 'موجودی تکنسین' : 'تحویل قطعه به تکنسین'} · {inventory.technicianName || '—'}
                        </Typography>
                        {needsOut && <AutoCompleteComp label="قطعهٔ نصب‌شده برای خروج" options={installedOptions}
                            selectedValue={installedOptions.find(option => option.id === outID) ?? null}
                            onSelectionChange={option => setOutID(option?.id ?? null)}
                            disabled={request.isPending} required autoHighlight noOptionsText="قطعه‌ای در موجودی کیوسک پیدا نشد" />}
                        {needsIn && <AutoCompleteComp label="قطعهٔ جدید از موجودی تکنسین" options={stockOptions}
                            selectedValue={stockOptions.find(option => option.id === inID) ?? null}
                            onSelectionChange={option => { setInID(option?.id ?? null); setSerial('') }}
                            disabled={request.isPending} required autoHighlight noOptionsText="قطعهٔ قابل نصب پیدا نشد" />}
                        {needsSerial && <AutoCompleteComp label="سریال قطعهٔ جدید" options={serialOptions}
                            selectedValue={serialOptions.find(option => option.id === serial) ?? null}
                            onSelectionChange={option => setSerial(option?.id ?? '')}
                            disabled={request.isPending} required autoHighlight noOptionsText="سریال پیدا نشد" />}
                        <TextFieldComp label="یادداشت (اختیاری)" textFieldProps={{ value: note, size: 'small', minRows: 2 }}
                            onChange={event => setNote(event.target.value)} multiline disabled={request.isPending} />
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions disableSpacing sx={{ px: 3, py: 1.5, gap: 1, flexWrap: 'wrap' }}>
                    <Button variant={isMobile ? 'cancelMobile' : 'cancel'} disabled={request.isPending} onClick={onClose}>انصراف</Button>
                    <Button type="submit" variant={isMobile ? 'confirmMobile' : 'main'}
                        disabled={!valid || request.isPending}>
                        {request.isPending ? 'در حال ثبت…' : `ثبت ${labels[operation]}`}
                    </Button>
                </DialogActions>
            </Box>
        </Dialog>
    )
}

const fitInKiosk = 4
const takeFromKiosk = 5

function TaskTransfers({ transfers, partChanges, legacyModelIDs }: {
    transfers: Transfer[]; partChanges: PartChange[]; legacyModelIDs: number[]
}) {
    const catalog = useWorkTaskCatalog(legacyModelIDs.length > 0)
    const installedOrRemoved = partChanges.flatMap(part => [
        ...(part.installed ? [{ part, kind: fitInKiosk }] : []),
        ...(part.removed ? [{ part, kind: takeFromKiosk }] : []),
    ]).filter(({ part, kind }) => !transfers.some(transfer =>
        transfer.state === PART_STATE.DONE && transfer.kind === kind && transfer.deviceModelID === part.deviceModelID
        && (part.serial ? transfer.serials?.includes(part.serial) : !transfer.serials?.length)
    ))
    const legacy = legacyModelIDs.filter(id => !partChanges.some(part => part.deviceModelID === id)
        && !transfers.some(transfer => transfer.deviceModelID === id && transfer.state === PART_STATE.DONE
            && (transfer.kind === fitInKiosk || transfer.kind === takeFromKiosk)))

    return (
        <Stack gap={0.75}>
            <Typography component="h3" variant="subtitle2">گردش قطعات این دستورکار</Typography>
            {!transfers.length && !installedOrRemoved.length && !legacy.length ? (
                <Typography variant="body2" color="text.secondary">گردش قطعه‌ای ثبت نشده است.</Typography>
            ) : (
                <Stack component="ul" divider={<Divider component="li" />} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {transfers.map(transfer => (
                        <Stack component="li" key={transfer.id} gap={0.5} sx={{ py: 1 }}>
                            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1}>
                                <Typography variant="body2" fontWeight={600}>{nameOf(PART_KINDS, transfer.kind)}</Typography>
                                <PartTransferStateChip transfer={{ state: transfer.state, stateName: nameOf(PART_STATES, transfer.state) }} />
                                <Typography variant="caption" color="text.secondary" sx={{ marginInlineStart: 'auto' }}>
                                    {dateFn(transfer.date)}
                                </Typography>
                            </Stack>
                            <Typography variant="body2">
                                {modelName(transfer)} · {quantity.format(transfer.quantity)} عدد
                                {Boolean(transfer.serials?.length) && <> · <bdi>{transfer.serials?.join(', ')}</bdi></>}
                            </Typography>
                            {transfer.description && <Typography variant="caption" color="text.secondary">{transfer.description}</Typography>}
                        </Stack>
                    ))}
                    {installedOrRemoved.map(({ part, kind }) => (
                        <Typography component="li" variant="body2" key={`${part.id}-${kind}`} sx={{ py: 1 }}>
                            {nameOf(PART_KINDS, kind)} · {part.name || `مدل #${part.deviceModelID}`}
                            {part.serial && <> · <bdi>{part.serial}</bdi></>}
                        </Typography>
                    ))}
                    {legacy.map(id => (
                        <Typography component="li" variant="body2" key={`legacy-${id}`} sx={{ py: 1 }}>
                            تعویض ثبت‌شده · {catalog.data?.value?.parts.find(part => part.id === id)?.name || `مدل #${id}`}
                        </Typography>
                    ))}
                </Stack>
            )}
        </Stack>
    )
}

export default function WorkTaskPartInventory({ taskID, kioskID, kioskSerial, revision, partChanges, legacyModelIDs, onSaved, snackbarOpen }: Props) {
    const client = useQueryClient()
    const [operation, setOperation] = useState<Operation | null>(null)
    const query = useGetData<Inventory>(`api/WorkTask/PartInventory/${taskID}`, 'work-task-part-inventory',
        { ids: [String(taskID), String(kioskID), String(revision)] })
    const inventory = query.isError || query.data?.error ? undefined : query.data?.value
    const hasInstalled = Boolean(inventory?.installed.length)
    const hasStock = inventory?.available.some(part => !part.isSerialTracked || part.serials.length > 0)
    const canChange = inventory?.canChange && Boolean(inventory.technicianID) && !query.isFetching

    const saved = () => {
        setOperation(null)
        snackbarOpen('تغییر قطعه ثبت شد', SNACKBAR_SEVERITIES.SUCCESS)
        void client.invalidateQueries({ queryKey: ['work-task-part-inventory'] })
        void client.invalidateQueries({ queryKey: ['kiosk-parts', String(kioskID)] })
        void client.invalidateQueries({ queryKey: ['pt-my-parts'] })
        onSaved()
    }

    return (
        <WorkTaskSection title="قطعات کیوسک" action={kioskSerial && <Chip size="small" variant="outlined" label={<bdi>{kioskSerial}</bdi>} />}>
            {query.isLoading && <Skeleton variant="rounded" height={72} />}
            {!query.isLoading && !inventory && <Alert severity="error" action={
                <Button variant="main" disabled={query.isFetching} onClick={() => void query.refetch()}>تلاش مجدد</Button>
            }>{query.data?.errorMessage || 'موجودی کیوسک بارگذاری نشد.'}</Alert>}
            {inventory && (
                <Stack gap={1.5}>
                    {kioskID && <Typography variant="body2" color="text.secondary">
                        {quantity.format(inventory.installed.length)} قطعه نصب‌شده
                    </Typography>}
                    {kioskID && (hasInstalled ? (
                        <Stack component="ul" divider={<Divider component="li" />} sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 224, overflowY: 'auto' }}>
                            {inventory.installed.map(part => (
                                <Stack component="li" key={part.id} direction="row" useFlexGap flexWrap="wrap"
                                    alignItems="baseline" justifyContent="space-between" gap={1} sx={{ py: 0.75 }}>
                                    <Typography variant="body2" fontWeight={600}>{modelName(part)}</Typography>
                                    <Typography variant="caption" color="text.secondary"><bdi>{part.serial || `#${part.id}`}</bdi></Typography>
                                </Stack>
                            ))}
                        </Stack>
                    ) : <Typography variant="body2">قطعهٔ نصب‌شده‌ای برای این کیوسک ثبت نشده است.</Typography>)}
                    {inventory.canChange && (
                        <>
                            {!inventory.technicianID && <Alert severity="info">برای ثبت تغییر قطعه، دستورکار را به یک تکنسین ثبت‌شده ارجاع دهید.</Alert>}
                            {inventory.technicianID && !hasStock && <Typography variant="body2" color="text.secondary">
                                قطعهٔ قابل نصب در موجودی تکنسین نیست.
                            </Typography>}
                            <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
                                <Button variant="main" startIcon={<AddIcon />} disabled={!canChange || !hasStock}
                                    onClick={() => setOperation('install')}>{labels.install}</Button>
                                <Button variant="main" startIcon={<SwapHorizIcon />} disabled={!canChange || !hasInstalled || !hasStock}
                                    onClick={() => setOperation('replace')}>{labels.replace}</Button>
                                <Button variant="cancel" startIcon={<RemoveCircleOutlineIcon />} disabled={!canChange || !hasInstalled}
                                    onClick={() => setOperation('remove')}>{labels.remove}</Button>
                            </Stack>
                        </>
                    )}
                    {kioskID && <Divider />}
                    <TaskTransfers transfers={inventory.transfers ?? []} partChanges={partChanges ?? []}
                        legacyModelIDs={legacyModelIDs ?? []} />
                </Stack>
            )}
            {operation && inventory && <PartChangeDialog operation={operation} inventory={inventory} taskID={taskID}
                onClose={() => setOperation(null)} onSaved={saved} onConflict={() => void query.refetch()} />}
        </WorkTaskSection>
    )
}
