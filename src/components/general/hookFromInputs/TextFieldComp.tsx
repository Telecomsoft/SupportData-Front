/* eslint-disable */
//@ts-nocheck

import StyledTextField from '@components/general/input/StyledTextField'
import Grid, { type Grid2Props } from '@mui/material/Grid2'
import { TextFieldProps } from '@mui/material/TextField'
import type { Theme } from '@mui/material/styles'
import type { SystemStyleObject } from '@mui/system'
import { RegisterOptions } from 'react-hook-form'
import { formTypes } from '@type/reactHookFormType.ts'
import {
    ChangeEventHandler,
    FocusEventHandler,
    FormEventHandler,
    KeyboardEventHandler,
    MouseEventHandler,
    ReactNode,
    Ref,
    useId,
} from 'react'

export type TextFieldCompProps = {
    onKeyDown?: KeyboardEventHandler<HTMLDivElement>
    textFieldSx?: TextFieldProps['sx']
    textFieldProps?: Pick<TextFieldProps, 'value' | 'size' | 'minRows' | 'inputProps' | 'required' |
        'name' | 'autoComplete' | 'select' | 'SelectProps'>
    children?: ReactNode
    value?: string
    onClick?: MouseEventHandler<HTMLDivElement>
    onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>
    onBlur?: FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>
    onFocus?: FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>
    autoFocus?: boolean
    defaultValue?: string
    inputRef?: Ref<HTMLInputElement | HTMLTextAreaElement>
    onInput?: FormEventHandler<HTMLDivElement>
    type?: string
    rows?: number
    disabled?: boolean
    multiline?: boolean
    maxRows?: number
    InputProps?: TextFieldProps['InputProps']
    error?: boolean
    disableArrows?: boolean
    helperText?: ReactNode
    placeholder?: string
    sx?: SystemStyleObject<Theme>
    validators?: RegisterOptions
    size?: Grid2Props['size']
    label?: string
    secondLabel?: ReactNode
    dir?: string
    id?: string
} & formTypes

// چند ref را همزمان ست می‌کند (ref مربوط به register + inputRef بیرونی)
const mergeRefs =
    (...refs: any[]) =>
    (node: any) => {
        refs.forEach((r) => {
            if (!r) return
            if (typeof r === 'function') r(node)
            else r.current = node
        })
    }

const TextFieldComp = ({
    onKeyDown,
    textFieldSx,
    textFieldProps,
    children,
    value,
    onClick,
    onChange,
    onBlur,
    onFocus,
    autoFocus,
    defaultValue,
    inputRef,
    onInput,
    type,
    rows,
    disabled,
    multiline,
    maxRows,
    InputProps,
    error,
    disableArrows,
    helperText,
    placeholder,
    sx = {},
    size = 12,
    register,
    ltr,
    label,
    secondLabel,
    validators,
    dir = 'rtl',
    id: idProp,
}: TextFieldCompProps) => {
    const autoId = useId()
    const id = idProp ?? autoId

    // value در این پروژه «نام فیلد» در react-hook-form است
    const registered = value && register ? register(value, { ...validators }) : null

    return (
        <Grid
            container
            justifyContent={'flex-start'}
            alignItems={'flex-start'}
            alignContent={'flex-start'}
            size={size}
            sx={{
                direction: ltr ? 'rtl' : 'auto',
                ...(sx && sx),
            }}
        >
            <StyledTextField
                id={id}
                dir={dir}
                label={label}
                secondLabel={secondLabel}
                required={!!validators?.required}
                fullWidth
                onWheel={(event: any) => {
                    event.preventDefault()
                }}
                {...(onKeyDown && { onKeyDown })}
                sx={textFieldSx}
                {...(onClick && { onClick })}
                {...(onFocus && { onFocus })}
                {...(autoFocus && { autoFocus })}
                defaultValue={defaultValue}
                {...(onInput && { onInput })}
                {...(type && { type })}
                {...(rows && { rows })}
                {...(disabled && { disabled })}
                {...(multiline && { multiline })}
                {...(maxRows && { maxRows })}
                {...(InputProps && { InputProps })}
                {...(error && { error })}
                {...(disableArrows && { disableArrows })}
                {...(helperText && { helperText })}
                placeholder={placeholder}
                // اتصال register به خود input (نه div بیرونی) + صدا زدن onChange/onBlur سفارشی
                {...(registered && { name: registered.name })}
                inputRef={mergeRefs(registered?.ref, inputRef)}
                onChange={(e: any) => {
                    registered?.onChange(e)
                    onChange?.(e)
                }}
                onBlur={(e: any) => {
                    registered?.onBlur(e)
                    onBlur?.(e)
                }}
                {...(type === 'float' && {
                    type: 'number',
                    inputProps: { step: 'any', inputMode: 'numeric', pattern: '[0-9]*' },
                })}
                {...(type === 'natural' && {
                    type: 'number',
                    inputProps: {
                        min: 0,
                        step: 1,
                        inputMode: 'numeric',
                        pattern: '[0-9]*',
                    },
                })}
                {...textFieldProps}
            >
                {children}
            </StyledTextField>
        </Grid>
    )
}

export default TextFieldComp
