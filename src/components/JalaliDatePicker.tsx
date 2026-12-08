import React from 'react'
import StyledTextField from './general/input/StyledTextField'
import DatePicker, { DateObject } from 'react-multi-date-picker'
import persian from 'react-date-object/calendars/persian'
import persian_fa from 'react-date-object/locales/persian_fa'
import Grid from '@mui/material/Grid2'
import { Controller, Control, FieldValues, Path } from 'react-hook-form'

interface JalaliDatePickerProps<T extends FieldValues = any> {
   value: Path<T>
   control: Control<T>
   label?: string
   validators?: any
   disabled?: boolean
   defaultValue?: string | Date | DateObject
   size?: number
   plugins?: any
   format?: string
   errors?: any
}
declare module 'react-multi-date-picker' {
   interface DatePickerProps<Multiple extends boolean = false, Range extends boolean = false> {
      position?: 'top' | 'bottom' | 'left' | 'right'
   }
}

const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
   value,
   control,
   size = 12,
   label = 'تاریخ',
   validators,
   disabled,
   plugins,
   format,
   defaultValue,
}) => {
   const normalizeToISO = (val: any) => {
      if (!val) return ''
      if (typeof val === 'string') return val
      if (val instanceof DateObject) return val.toDate().toISOString()
      if (val instanceof Date) return val.toISOString()
      if (typeof val === 'number') return new Date(val).toISOString()
      return ''
   }

   return (
      <Grid container size={size} justifyContent={'flex-start'} alignItems={'flex-start'} dir="rtl">
         <Controller
            control={control}
            name={value}
            rules={validators}
            defaultValue={normalizeToISO(defaultValue) || new Date().toISOString()}
            render={({ field: { onChange, value, ref } }) => (
               <DatePicker
                  calendar={persian}
                  locale={persian_fa}
                  portal
                  zIndex={1500}
                  calendarPosition="bottom-center"
                  value={value ? new Date(value) : ''}
                  onChange={(date: DateObject | null) => {
                     if (date instanceof DateObject) {
                        const d = date.toDate()
                        const pad = (n: number) => String(n).padStart(2, '0')
                        onChange(
                           `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
                        )
                     } else {
                        onChange('')
                     }
                  }}
                  containerStyle={{ width: '100%' }}
                  {...(!!format && { format })}
                  {...(!!plugins && { plugins })}
                  render={
                     <StyledTextField
                        disabled={disabled}
                        label={label}
                        required={!!validators?.required}
                        inputRef={ref}
                     />
                  }
               />
            )}
         />
      </Grid>
   )
}

export default JalaliDatePicker