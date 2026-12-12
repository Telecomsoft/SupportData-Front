//@ts-nocheck

import { Controller } from 'react-hook-form'
import Grid from '@mui/material/Grid2'
import StyledTextField from '@components/general/input/StyledTextField'
import { StyledAutoComplete } from '../input/StyledAutoComplete'
import { TextFieldCompProps } from './TextFieldComp'
import { useState } from 'react'
import { sizeConverter } from '@src/utility/sizeConverter'
import { AutoCompleteOption, AutoCompleteT, AutoCompleteObjectT } from '@src/data/type/AutoCompletes'
import { usePostData } from '@src/hooks/usePostData'
import { handleRequestWithDelay } from '@src/utility/handleRequestWithDelay'
import Chip from '@mui/material/Chip'
import type { SxProps, Theme } from '@mui/material/styles'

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
            renderTags: (value: AutoCompleteOption[]) => (
                <Grid sx={{ mx: sizeConverter(5, 'space') }} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {renderTags(value)}
                </Grid>
            ),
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

    const renderTags = (selected: AutoCompleteOption[]) => {
        const selectedOptions = selected as AutoCompleteOption[]
        if (selectedOptions?.length > 2) return `${selectedOptions?.length} مورد انتخاب شده است`
        return selectedOptions?.map((option) => option?.name).join(', ')
    }

    return (
        <Grid container size={size} sx={sx && sx}>
            <Controller
                name={value}
                control={control}
                rules={validators}
                render={({ field: { onChange, value: controllerValue }, fieldState: { error } }) => {
                    return (
                        <StyledAutoComplete
                            disabled={disabled}
                            autocompleteType={autocompleteType}
                            options={autocompleteType === 'freeSolo' ? [] : config.options}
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
                            {...(autocompleteType === 'freeSolo' && {
                                renderTags: (tagValue: any[], getTagProps) =>
                                    tagValue?.map((option, index) => (
                                        <Chip
                                            label={typeof option === 'string' ? option : option?.name}
                                            {...getTagProps({ index })}
                                            key={index}
                                        />
                                    )),
                            })}
                            {...(!!config?.onInputChange && {
                                onInputChange: (_event, newValue) => config?.onInputChange?.(newValue),
                            })}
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
                            filterSelectedOptions={autocompleteType === 'searchable'}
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
    limitTags?: number
    size?: TextFieldCompProps['size']
    sx?: SxProps<Theme>
} & (
        | { multiple?: false; selectedValue: TOption | null; onSelectionChange: (selection: TOption | null) => void }
        | { multiple: true; selectedValue: TOption[]; onSelectionChange: (selection: TOption[]) => void }
    )

const ControlledAutoComplete = <TOption extends AutoCompleteOption>(props: ControlledAutoCompleteProps<TOption>) => {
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
        disableCloseOnSelect={props.multiple}
        limitTags={props.limitTags}
        getLimitTagsText={(more) => `+${more}`}
        sx={props.sx}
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
