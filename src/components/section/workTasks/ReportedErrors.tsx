import { useId, useState } from 'react'
import { alpha, Autocomplete, Box, Button, ButtonBase, IconButton, Link, Popover, Stack, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import StyledTextField from '@components/general/input/StyledTextField'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import CloseIcon from '@mui/icons-material/Close'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import { fileUrl } from '@utility/uploadFile'

export type CatalogError = {
    id: number
    code: number
    title?: string | null
    solution?: string | null
    customerIDs?: number[] | null
    attachedDocuments?: string[] | null
}

const errorLabel = (error: CatalogError) => [error.code, error.title].filter(Boolean).join(' — ')

const documents = (error: CatalogError) => error.attachedDocuments?.filter(path => path?.trim()) ?? []

export function ReportedErrorPicker({ options, errors, disabled, onChange }: {
    options: CatalogError[]
    errors: CatalogError[]
    disabled: boolean
    onChange: (ids: number[]) => void
}) {
    const [adding, setAdding] = useState(false)
    const ids = errors.map(error => error.id)
    const available = options.filter(error => !ids.includes(error.id))
    const searching = !errors.length || adding
    return (
        <Box role="group" aria-label="خطاهای گزارش‌شده">
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: '6px' }}>
                <Typography sx={{ fontSize: { xs: '0.9rem', md: '0.8125rem' }, lineHeight: 1.5, fontWeight: 500 }}>
                    خطاهای گزارش‌شده
                </Typography>
                {!searching && available.length > 0 && (
                    <Button type="button" size="small" startIcon={<AddIcon />} disabled={disabled}
                        sx={{ minWidth: 0, py: 0, px: 0.75, my: '-4px', lineHeight: '28px' }}
                        onClick={() => setAdding(true)}>افزودن خطا</Button>
                )}
            </Stack>
            {searching && (
                <Autocomplete<CatalogError> sx={{ mb: errors.length ? 1 : 0 }} options={available} value={null} size="small" disabled={disabled}
                    getOptionLabel={errorLabel} getOptionKey={error => error.id}
                    openOnFocus autoHighlight noOptionsText="خطایی پیدا نشد"
                    onBlur={() => setAdding(false)}
                    onClose={(_, reason) => { if (reason === 'escape') setAdding(false) }}
                    onChange={(_, error) => {
                        if (error) onChange([...ids, error.id])
                        setAdding(false)
                    }}
                    renderInput={params => <StyledTextField {...params} autoFocus={adding}
                        inputProps={{ ...params.inputProps, 'aria-label': 'جستجوی خطا' }}
                        placeholder="جستجو با کد یا عنوان خطا" />} />
            )}
            <ReportedErrors errors={errors} disabled={disabled} onRemove={id => onChange(ids.filter(value => value !== id))} />
        </Box>
    )
}

export default function ReportedErrors({ errors, onRemove, disabled }: {
    errors: CatalogError[]
    onRemove?: (id: number) => void
    disabled?: boolean
}) {
    const [active, setActive] = useState<{ id: number; anchor: HTMLElement }>()
    const selected = errors.find(error => error.id === active?.id)
    const titleId = useId()
    const close = () => setActive(undefined)
    if (!errors.length) return null

    return (
        <Stack sx={{
            minWidth: 0, border: '1px solid', borderColor: theme => alpha(theme.palette.text.primary, 0.32),
            borderRadius: '10px', px: 1, bgcolor: 'background.paper',
            '& > .MuiStack-root + .MuiStack-root': { borderTop: '1px solid', borderColor: 'divider' },
        }}>
            {errors.map(error => {
                const files = documents(error)
                const hasDetails = !!error.solution?.trim() || files.length > 0
                const label = errorLabel(error)
                const content = (
                    <>
                        <Typography component="span" dir="ltr" variant="caption" sx={{
                            bgcolor: 'action.hover', color: 'text.secondary', fontVariantNumeric: 'tabular-nums', fontSize: '0.75rem',
                            px: 0.75, borderRadius: 1, lineHeight: '21px', flexShrink: 0,
                        }}>{error.code}</Typography>
                        <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{error.title}</Box>
                        {hasDetails && (files.length
                            ? <AttachFileIcon sx={{ fontSize: 16, color: 'primary.main' }} />
                            : <InfoOutlinedIcon sx={{ fontSize: 16, color: 'primary.main' }} />)}
                    </>
                )
                const row = {
                    display: 'flex', alignItems: 'center', justifyContent: 'flex-start', textAlign: 'start',
                    gap: 1, minWidth: 0, flex: 1, py: 0.5, minHeight: 32, typography: 'body2', color: 'text.primary',
                }
                return (
                    <Stack key={error.id} direction="row" alignItems="center" gap={0.5}>
                        {hasDetails ? (
                            <ButtonBase type="button" aria-haspopup="dialog" aria-expanded={selected?.id === error.id}
                                aria-label={`جزئیات خطای ${label}`}
                                onClick={event => setActive({ id: error.id, anchor: event.currentTarget })}
                                sx={{ ...row, borderRadius: 1, '&:hover, &.Mui-focusVisible': { bgcolor: 'action.hover' } }}>
                                {content}
                            </ButtonBase>
                        ) : <Box sx={row}>{content}</Box>}
                        {onRemove && <IconButton type="button" size="small" disabled={disabled}
                            aria-label={`حذف خطای ${label}`} onClick={() => onRemove(error.id)}>
                            <CloseIcon sx={{ fontSize: 16 }} />
                        </IconButton>}
                    </Stack>
                )
            })}
            <Popover open={!!selected} anchorEl={active?.anchor} onClose={close}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{ paper: { role: 'dialog', 'aria-labelledby': titleId,
                    sx: { width: 380, maxWidth: 'calc(100vw - 32px)', maxHeight: '65vh', borderRadius: 2 } } }}>
                {selected && <Stack dir="rtl" gap={1.5} sx={{ p: 2, overflowWrap: 'anywhere' }}>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                        <Typography id={titleId} variant="subtitle2" fontWeight={700}>{errorLabel(selected)}</Typography>
                        <IconButton size="small" aria-label="بستن" onClick={close}><CloseIcon fontSize="small" /></IconButton>
                    </Stack>
                    {selected.solution?.trim() && <Box>
                        <Typography variant="caption" color="text.secondary">راه‌حل</Typography>
                        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.9 }}>{selected.solution}</Typography>
                    </Box>}
                    {documents(selected).map((path, index) => (
                        <Link key={index} href={fileUrl('/' + path.replace(/^\/+/, ''))} target="_blank" rel="noopener noreferrer"
                            variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <AttachFileIcon fontSize="small" />
                            <bdi>{path.split('/').pop() || `پیوست ${index + 1}`}</bdi>
                        </Link>
                    ))}
                </Stack>}
            </Popover>
        </Stack>
    )
}
