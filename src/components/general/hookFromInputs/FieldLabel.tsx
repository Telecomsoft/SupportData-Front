import Typography from '@mui/material/Typography'
import { ReactNode } from 'react'

type FieldLabelProps = {
    label?: ReactNode
    required?: boolean
    error?: boolean
    htmlFor?: string
    secondLabel?: ReactNode
}

const FieldLabel = ({ label, required, error, htmlFor, secondLabel }: FieldLabelProps) => {
    if (!label) return null

    return (
        <Typography
            component="label"
            htmlFor={htmlFor}
            sx={{
                display: 'block',
                width: '100%',
                m: 0,
                mb: '6px',
                fontSize: { xs: '0.9rem', md: '0.8125rem' },
                fontWeight: 500,
                lineHeight: 1.5,
                textAlign: 'start',
                color: error ? 'error.main' : 'text.primary',
            }}
        >
            {label}
            {!!required && (
                <Typography component="span" sx={{ color: 'error.main', marginInlineStart: '4px', fontSize: 'inherit' }}>
                    *
                </Typography>
            )}
            {!!secondLabel && (
                <Typography
                    component="span"
                    sx={{
                        display: 'block',
                        fontSize: { xs: '0.75rem', md: '0.7rem' },
                        fontWeight: 400,
                        color: 'text.secondary',
                    }}
                >
                    {secondLabel}
                </Typography>
            )}
        </Typography>
    )
}

export default FieldLabel