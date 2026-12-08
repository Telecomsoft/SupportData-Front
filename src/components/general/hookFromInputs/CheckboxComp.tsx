import Grid, { type Grid2Props } from '@mui/material/Grid2'
import Checkbox from '@mui/material/Checkbox'
import CircleIcon from '@mui/icons-material/Circle'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import FormControlLabel from '@mui/material/FormControlLabel'
import { Controller } from 'react-hook-form'
import { Typography } from '@mui/material'
import { sizeConverter } from '@src/utility/sizeConverter'
import { formTypes } from '@src/data/type/reactHookFormType'
import { useDevice } from '@src/hooks/useDevice'

type CheckProps = {
    item: {
        title: string
        size?: Grid2Props['size']
        disabled?: boolean
        value?: string
        kind?: string
        fontSize?: number
        component?: React.ReactNode | React.ReactNode[]
    }
    checked?: boolean
    onCheckedChange?: (checked: boolean) => void
} & formTypes

const CheckboxComponent = ({ item, control, checked, onCheckedChange }: CheckProps) => {
    const disabled = item?.disabled
    const { isMobile } = useDevice()

    const renderCheckbox = (value: boolean, onChange: (checked: boolean) => void, field?: {
        name: string; onBlur: () => void; ref: React.Ref<HTMLInputElement>
    }) => (
        <Checkbox
            name={field?.name}
            onBlur={field?.onBlur}
            inputRef={field?.ref}
            checked={value}
            onChange={event => onChange(event.target.checked)}
            sx={!isMobile ? { p: 0 } : {}}
            disabled={disabled}
            icon={<CircleIcon sx={{
                width: isMobile ? 30 : sizeConverter(20),
                height: isMobile ? 30 : sizeConverter(20),
                color: 'white.0', stroke: '#ccc', strokeWidth: 2, ml: sizeConverter(4, 'spaceX'),
            }} />}
            checkedIcon={<CheckCircleIcon sx={{
                padding: 0, color: disabled ? 'gray.0' : 'fontColor.0',
                width: isMobile ? 30 : sizeConverter(20),
                height: isMobile ? 30 : sizeConverter(20),
                ml: sizeConverter(4, 'spaceX'),
            }} />}
        />
    )

    return (
        <Grid container size={item.size} sx={{
            my: sizeConverter(8, 'spaceY'),
            px: sizeConverter(8, 'spaceX'),
            '& .MuiFormControlLabel-root': { cursor: disabled ? 'default' : 'pointer' },
        }}>
            <FormControlLabel
                label={item.title && <Typography sx={{
                    fontSize: isMobile ? 14 : sizeConverter(10), pl: sizeConverter(5, 'spaceX'), opacity: disabled ? 0.5 : 1,
                }}>{item.title}</Typography>}
                sx={!item.title ? { mx: 0 } : undefined}
                control={onCheckedChange ? renderCheckbox(Boolean(checked), onCheckedChange) : (
                    <Controller
                        name={item.value ?? ''}
                        control={control}
                        defaultValue={false}
                        render={({ field }) => renderCheckbox(Boolean(field.value), field.onChange, field)}
                    />
                )}
            />
        </Grid>
    )
}

export default CheckboxComponent
