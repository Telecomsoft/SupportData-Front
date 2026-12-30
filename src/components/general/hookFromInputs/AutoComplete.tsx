//@ts-nocheck

import { Controller } from 'react-hook-form'
import Grid from '@mui/material/Grid2'
import StyledTextField from '@components/general/input/StyledTextField'
import { StyledAutoComplete } from '../input/StyledAutoComplete'
import { TextFieldCompProps } from './TextFieldComp'
import { useState } from 'react'
import { AutoCompleteOption, AutoCompleteT, AutoCompleteObjectT } from '@src/data/type/AutoCompletes'
import { usePostData } from '@src/hooks/usePostData'
import { handleRequestWithDelay } from '@src/utility/handleRequestWithDelay'
import Box from '@mui/material/Box'
import CheckRounded from '@mui/icons-material/CheckRounded'
import type { SxProps, Theme } from '@mui/material/styles'

// Keep the typed search separate from the selected values in both forms and filters.
const useSelectionSummary = (onSearch?: (text: string) => void) => {
    const [search, setSearch] = useState('')
    return {
        disableCloseOnSelect: true,
        onInputChange: (_event: unknown, text: string) => {
            setSearch(text)
            onSearch?.(text)
        },
        renderTags: (selected: (AutoCompleteOption | string)[]) => {
            if (search) return null
            const text = selected.length > 3
                ? selected.length.toLocaleString('fa-IR') + ' مورد انتخاب شده'
                : selected.map(item => typeof item === 'string' ? item : item.name).join('، ')
            return (
                <Box component="span" dir="auto" sx={{
                    minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
                    color: 'text.primary', pointerEvents: 'none', typography: 'body2',
                }}>
                    {text}
                </Box>
            )
        },
        renderOption: ({ key, ...li }, option: AutoCompleteOption | string, { selected }) => (
            <li key={key} {...li}>
                <Box component="span" sx={{ flex: 1, fontWeight: selected ? 700 : 400 }}>{typeof option === 'string' ? option : option.name}</Box>
                <CheckRounded fontSize="small" color="primary" aria-hidden sx={{ visibility: selected ? 'visible' : 'hidden' }} />
            </li>
        ),
        sx: {
            '&& .MuiOutlinedInput-root.MuiAutocomplete-inputRoot': {
                flexWrap: 'nowrap',
                '& .MuiAutocomplete-input': { minWidth: 4, paddingInline: 0 },
            },
        },
    }
}

export type AutoCompleteCompProps = {
    autoCompleteOption?: AutoCompleteOption[]
    label: string
    autocompleteType: 'single' | 'multiple' | 'searchable' | 'freeSolo' | 'singleFreeSolo'
    searchEndPoint?: string
    searchBy?: string
    disabled?: boolean
} & TextFieldCompProps

const RegisteredAutoComplete = ({
    autoCompleteOption,
    label,
    value,
    autocompleteType = 'single',
    searchEndPoint,
    searchBy = 'Name',
    size = 12,
    control,
    validators,
    sx,
    helperText,
    placeholder,
    disabled,
}: AutoCompleteCompProps) => {
    const [isSelectAll, setIsSelectAll] = useState<boolean>(false)
    const [searchResult, setSearchResult] = useState([])

    const searchPorts = usePostData(searchEndPoint!)
    const safeOptions = autoCompleteOption ?? []

    const handleOnChangeTextField = (newValue: string) => {
        handleRequestWithDelay(() => {
            if (newValue === '') {
                setSearchResult([])
            } else {
                searchPorts?.mutate(
                    {
                        searchBy: searchBy,
                        searchTxt: newValue,
                        number: 15,
                    },
                    {
                        onSuccess: (res: any) => {
                            if (res?.data?.error === 0) {
                                setSearchResult(res.data.value)
                            }
                        },
                    }
                )
            }
        })
    }

    const autoCompleteTypes: AutoCompleteObjectT = {
        single: {
            options: safeOptions,
            getOptionLabel: (option: AutoCompleteOption) => option?.name,
            handleOnChange: 'basic',
        },
        multiple: {
            isMultiple: true,
            getOptionLabel: (option: AutoCompleteOption) => option?.name,
            options: [{ id: -1, name: 'انتخاب/حذف همه' }, ...safeOptions],
            isOptionEqualToValue: (option: AutoCompleteOption, value: AutoCompleteOption) => option?.id === value?.id,
            handleOnChange: 'custom',
        },
        freeSolo: {
            isMultiple: true,
            isFreeSolo: true,
            options: [],
            handleOnChange: 'basic',
        },
        singleFreeSolo: {
            isFreeSolo: true,
            options: [],
            handleOnChange: 'restrictSingle',
        },
        searchable: {
            options: searchResult,
            isOptionEqualToValue: (option, value) => option.id === value.id,
            isMultiple: true,
            getOptionLabel: (option: AutoCompleteOption) => option?.name,
            handleOnChange: 'basic',
            onInputChange: (newValue: string) => handleOnChangeTextField(newValue),
        },
    }

    const config: AutoCompleteT = autoCompleteTypes[!!autocompleteType ? autocompleteType : 'single']

    const handleOnChange = (
        _event: React.ChangeEvent<{}>,
        newValues: AutoCompleteOption[] | AutoCompleteOption | null,
        onChange: (value: AutoCompleteOption[] | AutoCompleteOption | null) => void,
        value: AutoCompleteOption[] | null
    ) => {
        if (Array.isArray(newValues) && newValues?.map((i) => i?.id)?.includes(-1)) {
            if (isSelectAll || (!!value && value?.length === safeOptions?.length)) {
                onChange([])
                setIsSelectAll(false)
            } else {
                onChange(safeOptions)
                setIsSelectAll(true)
            }
        } else {
            onChange(newValues)
            setIsSelectAll(false)
        }
    }

    const handleRestrictSingleChange = (
        _event: React.ChangeEvent<{}>,
        newValue: AutoCompleteOption | null,
        onChange: (value: AutoCompleteOption | null) => void
    ) => {
        onChange(newValue ? [newValue] : null)
    }

    const summary = useSelectionSummary(config.onInputChange)

    return (
        <Grid container size={size} sx={sx && sx}>
            <Controller
                name={value}
                control={control}
                rules={validators}
                render={({ field: { onChange, value: controllerValue }, fieldState: { error } }) => {
                    // Keep selected values available for deselection after a remote search or free-text entry.
                    const selected = Array.isArray(controllerValue) ? controllerValue : []
                    const options = autocompleteType === 'freeSolo' ? selected
                        : autocompleteType === 'searchable'
                            ? [...selected, ...config.options.filter(o => !selected.some(v => v.id === o.id))]
                            : config.options
                    return (
                        <StyledAutoComplete
                            disabled={disabled}
                            autocompleteType={autocompleteType}
                            options={options}
                            {...(!!config.isMultiple && { multiple: config?.isMultiple })}
                            {...(!!config.isFreeSolo && { freeSolo: config?.isFreeSolo })}
                            {...(!!config.getOptionLabel &&
                                autocompleteType !== 'freeSolo' && {
                                getOptionLabel: (option: AutoCompleteOption) => config?.getOptionLabel?.(option),
                            })}
                            {...(!!config?.isOptionEqualToValue &&
                                autocompleteType !== 'freeSolo' && {
                                isOptionEqualToValue: (opt, val) => config?.isOptionEqualToValue?.(opt, val),
                            })}
                            value={controllerValue ?? (config.isMultiple ? [] : null)}
                            onChange={(event, newValue) => {
                                if (autocompleteType === 'freeSolo') {
                                    const cleanValues = (newValue || [])?.map((v: any) =>
                                        typeof v === 'string' ? v : v?.name ?? v?.inputValue ?? String(v)
                                    )
                                    onChange(cleanValues)
                                    return
                                }

                                if (config?.handleOnChange === 'restrictSingle') {
                                    handleRestrictSingleChange(event, newValue as AutoCompleteOption, onChange)
                                } else {
                                    config?.handleOnChange === 'custom'
                                        ? handleOnChange(event, newValue as AutoCompleteOption[], onChange, controllerValue)
                                        : onChange(newValue)
                                }
                            }}
                            {...(config.isMultiple && summary)}
                            renderInput={(params) => (
                                <StyledTextField
                                    {...params}
                                    label={label}
                                    required={!!validators?.required}
                                    error={!!error}
                                    helperText={error ? error.message : helperText}
                                    placeholder={placeholder}
                                />
                            )}
                        />
                    )
                }}
            />
        </Grid>
    )
}

type ControlledAutoCompleteProps<TOption extends AutoCompleteOption> = {
    label: string
    options: TOption[]
    disabled?: boolean
    required?: boolean
    openOnFocus?: boolean
    autoHighlight?: boolean
    groupBy?: (option: TOption) => string
    helperText?: TextFieldCompProps['helperText']
    noOptionsText?: string
    size?: TextFieldCompProps['size']
    sx?: SxProps<Theme>
} & (
        | { multiple?: false; selectedValue: TOption | null; onSelectionChange: (selection: TOption | null) => void }
        | { multiple: true; selectedValue: TOption[]; onSelectionChange: (selection: TOption[]) => void }
    )

const ControlledAutoComplete = <TOption extends AutoCompleteOption>(props: ControlledAutoCompleteProps<TOption>) => {
    const summary = useSelectionSummary()
    const field = <StyledAutoComplete
        size="small"
        fullWidth
        options={props.options}
        value={props.selectedValue}
        multiple={props.multiple}
        disabled={props.disabled}
        disableClearable={props.required}
        openOnFocus={props.openOnFocus}
        autoHighlight={props.autoHighlight}
        groupBy={props.groupBy}
        noOptionsText={props.noOptionsText}
        {...(props.multiple && summary)}
        sx={props.multiple ? [summary.sx, ...(Array.isArray(props.sx) ? props.sx : [props.sx ?? {}])] : props.sx}
        getOptionLabel={option => option.name}
        getOptionKey={option => option.id}
        isOptionEqualToValue={(option, selected) => option.id === selected.id}
        onChange={(_, selected) => {
            if (props.multiple) props.onSelectionChange(selected as TOption[])
            else props.onSelectionChange(selected as TOption | null)
        }}
        renderInput={params => <StyledTextField {...params} label={props.label}
            required={props.required} helperText={props.helperText} />}
    />
    return props.size === undefined ? field : <Grid size={props.size}>{field}</Grid>
}

const AutoCompleteComp = <TOption extends AutoCompleteOption>(
    props: AutoCompleteCompProps | ControlledAutoCompleteProps<TOption>,
) => 'selectedValue' in props ? <ControlledAutoComplete {...props} /> : <RegisteredAutoComplete {...props} />

export default AutoCompleteComp
