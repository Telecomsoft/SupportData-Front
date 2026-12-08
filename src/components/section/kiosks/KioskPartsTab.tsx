import { useState } from 'react'
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import AddIcon from '@mui/icons-material/Add'
import { useDevice } from '@hooks/useDevice'
import { useGetData } from '@hooks/useGetData'
import { buildPayload } from '@utility/buildPayload'
import { usePutData } from '@hooks/usePutData'
import { convertToShamsi } from '@utility/dateConverter'
import { snackbarOpenType } from '@type/snackbarOpen'
import { DialogArrayType } from '@type/dialogArrayType'
import GeneralDialog from '@components/general/GeneralDialog'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import CustomCircularProgress from '@components/general/CustomCircularProgress'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import StyledTextField from '@components/general/input/StyledTextField'
import { REQUIRED_VALIDATOR } from '@src/data/validators/validators'

type Props = { kioskID: number; canWrite: boolean; snackbarOpen: snackbarOpenType }
type KioskPart = {
    id: number; deviceModelID: number; deviceModelName?: string; deviceName?: string
    serial?: string; installedAt: string; removedAt?: string
}

/**
 * The parts inside the kiosk, and the ones taken out (history). The daily swap is done on the TASK (it also moves the
 * warehouse stock); the two buttons here are for corrections only and do NOT touch the warehouse.
 */
const KioskPartsTab = ({ kioskID, canWrite, snackbarOpen }: Props) => {
    const { isMobile } = useDevice()
    const client = useQueryClient()
    const parts = useGetData<KioskPart[]>(`api/Kiosk/ListKioskParts/${kioskID}?includeRemoved=true`, 'kiosk-parts', { ids: [String(kioskID)] })
    const models = useGetData<{ id: number; name: string; isActive?: boolean }[]>('api/Device/ListDeviceModels', 'kiosk-parts-device-models', { enabled: canWrite })
    const [showRemoved, setShowRemoved] = useState(false)
    const [search, setSearch] = useState('')
    const [dialog, setDialog] = useState<'add' | 'remove' | null>(null)
    const [selected, setSelected] = useState<KioskPart | null>(null)
    const [removeError, setRemoveError] = useState('')
    const remove = usePutData<undefined, { error: number; errorMessage?: string }>(`api/Kiosk/RemoveKioskPart/${selected?.id}`)

    const allParts = parts.data?.value ?? []
    const availableRows = allParts.filter(part => showRemoved || !part.removedAt)
    const term = search.trim().toLocaleLowerCase()
    const rows = availableRows.filter(part => [part.deviceModelName, part.deviceName, part.serial, String(part.id)]
        .some(value => value?.toLocaleLowerCase().includes(term)))
    const installedCount = allParts.filter(part => !part.removedAt).length
    const formattedCount = new Intl.NumberFormat('fa-IR')
    const refresh = () => {
        void client.invalidateQueries({ queryKey: ['work-task-part-inventory'] })
        return parts.refetch()
    }
    const closeRemove = () => { setDialog(null); setSelected(null); setRemoveError('') }
    const removePart = async () => {
        if (!selected || remove.isPending) return
        setRemoveError('')
        try {
            const result = await remove.mutateAsync(undefined)
            if (result.error !== 0) {
                setRemoveError(result.errorMessage || 'ثبت خروج قطعه انجام نشد.')
                return
            }
            closeRemove()
            snackbarOpen('خروج قطعه در سابقه ثبت شد', SNACKBAR_SEVERITIES.SUCCESS)
            void refresh()
        } catch {
            setRemoveError('ثبت خروج قطعه انجام نشد. دوباره تلاش کنید.')
        }
    }

    const addForm: DialogArrayType[] = [
        { label: 'مدل قطعه', value: 'deviceModelID', kind: 'combo', type: 'choice', size: 12, component: AutoCompleteComp, validators: { ...REQUIRED_VALIDATOR } },
        { label: 'سریال (برای مدل‌های سریال‌دار الزامی است)', value: 'serial', kind: 'textField', size: 12, component: TextFieldComp, ltr: true },
        { label: 'توضیحات', value: 'description', kind: 'textField', size: 12, component: TextFieldComp },
    ]

    if (parts.isLoading) return <CustomCircularProgress thickness={2} size={40} />
    if (parts.isError || parts.data?.error) return (
        <Alert severity="error" action={
            <Button variant="main" disabled={parts.isFetching} onClick={() => void parts.refetch()}>تلاش مجدد</Button>
        }>{parts.data?.errorMessage || 'موجودی کیوسک بارگذاری نشد.'}</Alert>
    )

    return (
        <Box>
            <Stack gap={1.5} sx={{ mb: 2 }}>
                {canWrite && <Typography variant="body2" color="text.secondary">
                    برای ثبت نصب، تعویض یا خروج در جریان کار، از بخش قطعات کیوسک در دستورکار استفاده کنید تا گردش موجودی هم ثبت شود.
                </Typography>}
                <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} alignItems={{ sm: 'center' }} flexWrap="wrap">
                    <ToggleButtonGroup exclusive size="small" value={showRemoved} aria-label="نمایش قطعات"
                        onChange={(_, value: boolean | null) => { if (value !== null) setShowRemoved(value) }}>
                        <ToggleButton value={false}>نصب‌شده ({formattedCount.format(installedCount)})</ToggleButton>
                        <ToggleButton value={true}>همهٔ سوابق</ToggleButton>
                    </ToggleButtonGroup>
                    <Box sx={{ width: { xs: '100%', sm: '14rem' }, maxWidth: '100%' }}>
                        <StyledTextField id="kiosk-parts-search" size="small" label="جستجوی مدل یا سریال" value={search}
                            onChange={event => setSearch(event.target.value)} />
                    </Box>
                    {canWrite && <Button startIcon={<AddIcon />} variant="main" sx={{ marginInlineStart: { sm: 'auto' } }}
                        disabled={models.isFetching} onClick={() => setDialog('add')}>افزودن به ثبت موجودی</Button>}
                </Stack>
            </Stack>

            <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>قطعه</TableCell><TableCell>دستگاه</TableCell><TableCell>سریال</TableCell>
                            <TableCell>تاریخ نصب</TableCell>{showRemoved && <><TableCell>تاریخ خروج</TableCell><TableCell>وضعیت</TableCell></>}
                            {canWrite && <TableCell>اصلاح موجودی</TableCell>}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map((p) => (
                            <TableRow key={p.id} sx={{ opacity: p.removedAt ? 0.6 : 1 }}>
                                <TableCell>{p.deviceModelName || `مدل #${p.deviceModelID}`}</TableCell>
                                <TableCell>{p.deviceName}</TableCell>
                                <TableCell><bdi>{p.serial || '—'}</bdi></TableCell>
                                <TableCell>{p.installedAt ? convertToShamsi(p.installedAt) : '-'}</TableCell>
                                {showRemoved && <>
                                    <TableCell>{p.removedAt ? convertToShamsi(p.removedAt) : '—'}</TableCell>
                                    <TableCell>{p.removedAt ? <Chip size="small" label="خارج شده" /> : <Chip size="small" color="success" label="نصب‌شده" />}</TableCell>
                                </>}
                                {canWrite && (
                                    <TableCell>
                                        {!p.removedAt && <Button variant="cancel" onClick={() => { setSelected(p); setDialog('remove') }}>خارج کردن</Button>}
                                    </TableCell>
                                )}
                            </TableRow>
                        ))}
                        {rows.length === 0 && <TableRow><TableCell colSpan={4 + (showRemoved ? 2 : 0) + Number(canWrite)} align="center">
                            {term ? 'قطعه‌ای با این جستجو پیدا نشد.' : 'قطعه‌ای ثبت نشده است.'}
                        </TableCell></TableRow>}
                    </TableBody>
                </Table>
            </Box>

            {dialog === 'add' && (
                <GeneralDialog
                    open="add"
                    title="قطعه‌ی کیوسک"
                    close={() => setDialog(null)}
                    array={addForm}
                    createEndpoint="api/Kiosk/AddKioskPart"
                    autoCompleteOption={{ deviceModelID: (models.data?.value ?? []).filter(model => model.isActive !== false) }}
                    sendFinalData
                    apiValueGetter={data => buildPayload(addForm, data, { kioskID })}
                    wrapperFunc={refresh}
                    snackbarOpen={snackbarOpen}
                />
            )}

            {dialog === 'remove' && selected && (
                <Dialog open fullWidth maxWidth="xs" onClose={remove.isPending ? undefined : closeRemove}
                    aria-labelledby="kiosk-remove-part-title">
                    <DialogTitle id="kiosk-remove-part-title">اصلاح موجودی کیوسک</DialogTitle>
                    <DialogContent>
                        <Typography>
                            خروج {selected.deviceModelName || `قطعه #${selected.id}`}
                            {selected.serial && <> · <bdi>{selected.serial}</bdi></>} در سابقهٔ کیوسک ثبت شود؟
                        </Typography>
                        {removeError && <Alert severity="error" sx={{ mt: 2 }}>{removeError}</Alert>}
                    </DialogContent>
                    <DialogActions disableSpacing sx={{ gap: 1, flexWrap: 'wrap' }}>
                        <Button variant={isMobile ? 'cancelMobile' : 'cancel'} disabled={remove.isPending} onClick={closeRemove}>انصراف</Button>
                        <Button variant={isMobile ? 'confirmMobile' : 'main'} disabled={remove.isPending} onClick={() => void removePart()}>
                            {remove.isPending ? 'در حال ثبت…' : 'ثبت خروج'}
                        </Button>
                    </DialogActions>
                </Dialog>
            )}
        </Box>
    )
}

export default KioskPartsTab
