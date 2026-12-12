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
type PartChange = { id: number; deviceModelID: number; name?: string; serial?: string; installed: boolean; removed: boolean }
type Transfer = {
    id: number; deviceModelID: number; deviceModelName?: string; kind: number; state: number;
    quantity: number; serials?: string[] | null; date: string; description?: string
}
type Inventory = {
    installed: InstalledPart[]; canChange: boolean; transfers: Transfer[]; updatedAt?: string | null
}
type Operation = 'install' | 'replace' | 'remove'
type ChangeRequest = {
    workTaskID: number; updatedAt: string | null; recordWithoutInventory: true;
    removeKioskPartID?: number; fitDeviceModelID?: number; fitSerial?: string; note: string
}
type Props = {
    taskID: number; kioskID?: number; kioskSerial?: string; revision: number; partChanges?: PartChange[] | null;
    legacyModelIDs?: number[] | null; onSaved: () => void; snackbarOpen: snackbarOpenType
}

const labels = { install: 'نصب قطعه', replace: 'تعویض قطعه', remove: 'خارج کردن قطعه' }
const modelName = (part: InstalledPart | Transfer) => part.deviceModelName || `مدل #${part.deviceModelID}`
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
    const [version] = useState(inventory.updatedAt ?? null)
    const changed = version !== (inventory.updatedAt ?? null)
    const request = usePostData<ChangeRequest, { error: number; errorMessage?: string }>('api/WorkTask/ReplaceKioskPart')
    const needsOut = operation !== 'install'
    const needsIn = operation !== 'remove'
    const outPart = inventory.installed.find(part => part.id === outID)
    const catalog = useWorkTaskCatalog(needsIn)
    const activeModels = catalog.data?.error ? [] : catalog.data?.value?.parts.filter(part => part.isActive) ?? []
    const inPart = activeModels.find(part => part.id === inID)
    const needsSerial = inPart?.isSerialTracked
    const installedOptions = inventory.installed.map(part => ({ id: part.id, name: installedLabel(part) }))
    const modelOptions = activeModels.map(part => ({
        id: part.id, name: [part.code, part.name].filter(Boolean).join(' · ') || `مدل #${part.id}`,
    }))
    const valid = inventory.canChange && !changed && (!needsOut || outPart)
        && (!needsIn || (inPart && (!needsSerial || serial.trim())))

    const submit = async (event: FormEvent) => {
        event.preventDefault()
        if (!valid || request.isPending) return
        setError('')
        try {
            const result = await request.mutateAsync({
                workTaskID: taskID, updatedAt: version, recordWithoutInventory: true,
                removeKioskPartID: outPart?.id, fitDeviceModelID: inPart?.id,
                fitSerial: needsSerial ? serial.trim() : undefined, note: note.trim(),
            })
            if (result.error === 0) onSaved()
            else {
                setError(result.errorMessage || 'ثبت تغییر قطعه انجام نشد.')
                if (result.error === 409) onConflict()
            }
        } catch {
            setError('نتیجهٔ ثبت دریافت نشد. فهرست قطعات کیوسک را بررسی کنید و در صورت نیاز دوباره تلاش کنید.')
            onConflict()
        }
    }

    return (
        <Dialog open fullWidth maxWidth="sm" onClose={request.isPending ? undefined : onClose} aria-labelledby="part-change-title">
            <Box component="form" onSubmit={submit}>
                <DialogTitle id="part-change-title">{labels[operation]}</DialogTitle>
                <DialogContent dividers>
                    <Stack gap={2}>
                        {needsOut && <AutoCompleteComp label="قطعهٔ نصب‌شده برای خروج" options={installedOptions}
                            selectedValue={installedOptions.find(option => option.id === outID) ?? null}
                            onSelectionChange={option => setOutID(option?.id ?? null)}
                            disabled={request.isPending} required autoHighlight noOptionsText="قطعه‌ای در موجودی کیوسک پیدا نشد" />}
                        {needsIn && (catalog.isError || catalog.data?.error) ? (
                            <Alert severity="error" action={<Button color="inherit" disabled={catalog.isFetching}
                                onClick={() => void catalog.refetch()}>تلاش مجدد</Button>}>فهرست مدل قطعات در دسترس نیست.</Alert>
                        ) : needsIn && (
                            <AutoCompleteComp label="مدل قطعهٔ جدید" options={modelOptions}
                                selectedValue={modelOptions.find(option => option.id === inID) ?? null}
                                onSelectionChange={option => { setInID(option?.id ?? null); setSerial('') }}
                                disabled={request.isPending || catalog.isLoading} required autoHighlight
                                noOptionsText="مدل فعالی پیدا نشد" />
                        )}
                        {needsSerial && <TextFieldComp id="work-task-fit-part-serial" label="سریال قطعهٔ جدید" dir="ltr"
                            textFieldProps={{ value: serial, size: 'small', required: true }}
                            onChange={event => setSerial(event.target.value)} disabled={request.isPending} />}
                        <TextFieldComp label="یادداشت (اختیاری)" textFieldProps={{ value: note, size: 'small', minRows: 2 }}
                            onChange={event => setNote(event.target.value)} multiline disabled={request.isPending} />
                        {(changed || error) && (
                            <Alert severity="error">
                                {changed ? 'فهرست قطعات تغییر کرده است. این پنجره را ببندید و قطعات را دوباره بررسی کنید.' : error}
                            </Alert>
                        )}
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
    const movementKey = (kind: number, modelID: number, serial?: string) => JSON.stringify([kind, modelID, serial ?? null])
    const matchedTransfers = new Map<string, number>()
    for (const transfer of transfers) {
        if (transfer.state !== PART_STATE.DONE || (transfer.kind !== fitInKiosk && transfer.kind !== takeFromKiosk)) continue
        for (const serial of transfer.serials?.length ? transfer.serials : [undefined]) {
            const key = movementKey(transfer.kind, transfer.deviceModelID, serial)
            matchedTransfers.set(key, (matchedTransfers.get(key) ?? 0) + (serial ? 1 : transfer.quantity))
        }
    }
    const installedOrRemoved = partChanges.flatMap(part => [
        ...(part.installed ? [{ part, kind: fitInKiosk }] : []),
        ...(part.removed ? [{ part, kind: takeFromKiosk }] : []),
    ]).filter(({ part, kind }) => {
        const key = movementKey(kind, part.deviceModelID, part.serial)
        const remaining = matchedTransfers.get(key) ?? 0
        if (!remaining) return true
        matchedTransfers.set(key, remaining - 1)
        return false
    })
    const legacy = legacyModelIDs.filter(id => !partChanges.some(part => part.deviceModelID === id)
        && !transfers.some(transfer => transfer.deviceModelID === id && transfer.state === PART_STATE.DONE
            && (transfer.kind === fitInKiosk || transfer.kind === takeFromKiosk)))

    return (
        <Stack gap={0.75}>
            <Typography component="h3" variant="subtitle2">سوابق قطعات این دستورکار</Typography>
            {!transfers.length && !installedOrRemoved.length && !legacy.length ? (
                <Typography variant="body2" color="text.secondary">تغییر قطعه‌ای ثبت نشده است.</Typography>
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
    const query = useGetData<Inventory>(`api/WorkTask/PartInventory/${taskID}?includeTechnicianStock=false`, 'work-task-part-inventory',
        { ids: [String(taskID), String(kioskID), String(revision)] })
    const inventory = query.isError || query.data?.error ? undefined : query.data?.value
    const hasInstalled = Boolean(inventory?.installed.length)
    const canChange = inventory?.canChange && !query.isFetching

    const saved = () => {
        setOperation(null)
        snackbarOpen('تغییر قطعه ثبت شد', SNACKBAR_SEVERITIES.SUCCESS)
        void client.invalidateQueries({ queryKey: ['work-task-part-inventory'] })
        void client.invalidateQueries({ queryKey: ['kiosk-parts', String(kioskID)] })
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
                        <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
                            <Button variant="main" startIcon={<AddIcon />} disabled={!canChange}
                                onClick={() => setOperation('install')}>{labels.install}</Button>
                            <Button variant="main" startIcon={<SwapHorizIcon />} disabled={!canChange || !hasInstalled}
                                onClick={() => setOperation('replace')}>{labels.replace}</Button>
                            <Button variant="cancel" startIcon={<RemoveCircleOutlineIcon />} disabled={!canChange || !hasInstalled}
                                onClick={() => setOperation('remove')}>{labels.remove}</Button>
                        </Stack>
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
