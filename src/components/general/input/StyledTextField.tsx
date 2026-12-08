import TextField, { TextFieldProps } from '@mui/material/TextField'
import Box from '@mui/material/Box'
import { alpha, styled } from '@mui/material/styles'
import { forwardRef, ReactNode } from 'react'
import FieldLabel from '../hookFromInputs/FieldLabel'


const BaseTextField = styled(TextField)(({ theme }) => ({
    width: '100%',
    minWidth: 0,
    margin: 0,
    '--field-height': 'max(2.75rem, 44px)',
    '&:has(.MuiInputBase-sizeSmall)': { '--field-height': 'max(2.25rem, 36px)' },

    '& .MuiOutlinedInput-root': {
        minHeight: 'var(--field-height)',
        borderRadius: '10px',
        fontSize: '0.9375rem',
        lineHeight: '1.5rem',
        backgroundColor: theme.palette.background.paper,

        '& .MuiOutlinedInput-notchedOutline': {
            top: 0,
            borderColor: alpha(theme.palette.text.primary, 0.32),
            borderRadius: 'inherit',
            transition: theme.transitions.create('border-color', { duration: 120 }),
            '& legend': { display: 'none' },
        },
        '&:hover:not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.text.secondary,
        },
        '&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.primary.main,
        },
        '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.error.main },
        '&.Mui-disabled': { backgroundColor: theme.palette.action.disabledBackground },
        '&.Mui-disabled .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.divider },
    },

    '& .MuiOutlinedInput-input:not(.MuiAutocomplete-input)': {
        paddingBlock: 'calc((var(--field-height) - 1.5rem) / 2)',
        paddingInline: '14px',
        '&:not(textarea)': { height: '1.5rem' },
        '&[type=number]': {
            MozAppearance: 'textfield',
            '&::-webkit-inner-spin-button, &::-webkit-outer-spin-button': { WebkitAppearance: 'none' },
        },
    },
    '& .MuiInputBase-adornedStart .MuiOutlinedInput-input': { paddingInlineStart: 0 },
    '& .MuiInputBase-adornedEnd .MuiOutlinedInput-input': { paddingInlineEnd: 0 },
    '& .MuiInputBase-multiline': {
        paddingBlock: '10px',
        paddingInline: '14px',
        '& textarea.MuiOutlinedInput-input': { padding: 0 },
    },
    '& .MuiFormHelperText-root': { marginInline: '14px', marginTop: '4px', fontSize: '0.75rem' },

    [theme.breakpoints.down('md')]: {
        '& .MuiOutlinedInput-input:not(.MuiAutocomplete-input)': { fontSize: '1rem' },
    },
}))

type StyledTextFieldProps = Omit<TextFieldProps, 'label'> & {
    label?: ReactNode
    secondLabel?: ReactNode
}

const StyledTextField = forwardRef<HTMLDivElement, StyledTextFieldProps>(
    ({ label, secondLabel, required, fullWidth = true, ...rest }, ref) => (
        <Box sx={{ width: fullWidth ? '100%' : 'auto', minWidth: 0 }}>
            <FieldLabel
                label={label}
                secondLabel={secondLabel}
                required={required}
                error={rest.error}
                htmlFor={rest.id}
            />
            {/* label عمداً به MUI داده نمی‌شود تا لیبل شناور ساخته نشود */}
            <BaseTextField {...rest} ref={ref} required={false} fullWidth />
        </Box>
    )
)

StyledTextField.displayName = 'StyledTextField'

export default StyledTextField