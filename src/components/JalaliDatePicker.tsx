import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { IconButton, InputAdornment, useMediaQuery } from '@mui/material'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import ClearIcon from '@mui/icons-material/Clear'
import StyledTextField from './general/input/StyledTextField'
import DatePicker, { DateObject, type DatePickerRef } from 'react-multi-date-picker'
import JalaliClock from './JalaliClock'
import persian from 'react-date-object/calendars/persian'
import persian_fa from 'react-date-object/locales/persian_fa'
import Grid from '@mui/material/Grid2'
import { Controller, Control, FieldValues, Path } from 'react-hook-form'
import { formatLocalDateTime } from '@utility/dateConverter'
import { persianToLatinNumber } from '@utility/persianToLatinNumber'

interface JalaliDatePickerProps<T extends FieldValues = any> {
   value: Path<T>
   control: Control<T>
   label?: string
   validators?: any
   disabled?: boolean
   defaultValue?: string | number | Date | DateObject
   size?: number
   plugins?: any
   format?: string
   errors?: any
   includeTime?: boolean
   item?: { includeTime?: boolean }
}
declare module 'react-multi-date-picker' {
   interface DatePickerProps<Multiple extends boolean = false, Range extends boolean = false> {
      position?: 'top' | 'bottom' | 'left' | 'right'
   }
}

const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const jalaliDateTime = /^\d{4}\/\d{1,2}\/\d{1,2}\s+(?:[01]?\d|2[0-3]):[0-5]\d$/

const normalizeToISO = (value: JalaliDatePickerProps['defaultValue']) => {
   if (typeof value === 'string') return value
   if (value instanceof DateObject) return value.toDate().toISOString()
   if (value instanceof Date) return value.toISOString()
   if (typeof value === 'number' && value) return new Date(value).toISOString()
   return ''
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
   item,
   includeTime = item?.includeTime ?? false,
}) => {
   const id = useId()
   const popupClass = `jalali-calendar-${id}`
   const clockBesideCalendar = useMediaQuery('(min-width: 680px) and (max-height: 720px)')
   const invalidDateText = useRef(false)
   const pickerRef = useRef<DatePickerRef>(null)
   const [calendarOpen, setCalendarOpen] = useState(false)
   const [portalTarget, setPortalTarget] = useState<HTMLElement>()
   const findDialogContainer = useCallback((element: HTMLDivElement | null) => {
      // The time fields must stay inside the dialog's focus trap while the popup escapes its scroll area.
      setPortalTarget(element?.closest<HTMLElement>('.MuiDialog-container') ?? undefined)
   }, [])

   useEffect(() => {
      if (!calendarOpen) return

      const closeOnOutsideClick = (event: MouseEvent) => {
         const picker = pickerRef.current
         const path = event.composedPath()
         if (!picker || path.includes(picker) || path.some(node => node instanceof Element && node.classList.contains(popupClass))) return
         picker.closeCalendar()
      }

      // Dialogs can stop the click before the picker's built-in document listener receives it.
      document.addEventListener('click', closeOnOutsideClick, true)
      return () => document.removeEventListener('click', closeOnOutsideClick, true)
   }, [calendarOpen, popupClass])
   const rules = includeTime
      ? { ...validators, validate: (value: string) => {
         if (invalidDateText.current) return 'تاریخ و ساعت معتبر وارد کنید.'
         return !value || (!dateOnly.test(value) && Number.isFinite(Date.parse(value))) || 'ساعت و دقیقه را وارد کنید.'
      } }
      : validators

   return (
      <Grid ref={includeTime ? findDialogContainer : undefined} container size={size}
         justifyContent="flex-start" alignItems="flex-start" dir="rtl">
         <Controller
            control={control}
            name={value}
            rules={rules}
            defaultValue={normalizeToISO(defaultValue) || (includeTime ? '' : new Date().toISOString())}
            render={({ field: { onChange, onBlur, value, ref }, fieldState: { error } }) => {
               const selected = value ? new Date(dateOnly.test(value) && includeTime ? `${value}T00:00:00` : value) : null
               return (
                  <DatePicker
                     ref={pickerRef}
                     className={popupClass}
                     onOpen={() => setCalendarOpen(true)}
                     onClose={() => setCalendarOpen(false)}
                     calendar={persian}
                     locale={persian_fa}
                     portal
                     portalTarget={portalTarget}
                     zIndex={1500}
                     calendarPosition="bottom-center"
                     disabled={disabled}
                     onOpenPickNewDate={includeTime ? false : undefined}
                     format={includeTime ? 'YYYY/MM/DD HH:mm' : format}
                     plugins={includeTime ? [
                        ...(plugins ?? []),
                        <JalaliClock key="clock" position={clockBesideCalendar ? 'right' : 'bottom'} />,
                     ] : plugins}
                     value={selected && Number.isFinite(selected.getTime()) ? selected : ''}
                     onChange={(picked: DateObject | null, options) => {
                        if (includeTime && options?.isTyping) {
                           const raw = options.input?.querySelector('input')?.value ?? ''
                           invalidDateText.current = !picked || !jalaliDateTime.test(persianToLatinNumber(raw).trim())
                           if (invalidDateText.current) return
                        }
                        invalidDateText.current = false
                        if (!(picked instanceof DateObject)) {
                           onChange('')
                           return
                        }

                        const date = picked.toDate()
                        if (includeTime && (options?.isTyping || date.getHours() !== selected?.getHours()
                           || date.getMinutes() !== selected?.getMinutes())) {
                           date.setSeconds(0, 0)
                        }
                        onChange(formatLocalDateTime(date))
                     }}
                     containerStyle={{ width: '100%' }}
                     render={(dateText, openCalendar, handleValueChange) => (
                        <StyledTextField
                           id={id}
                           value={dateText}
                           onFocus={openCalendar}
                           onBlur={onBlur}
                           onChange={handleValueChange}
                           disabled={disabled}
                           label={label}
                           required={!!validators?.required}
                           error={includeTime && !!error}
                           helperText={includeTime ? error?.message : undefined}
                           inputRef={ref}
                           inputProps={includeTime ? { dir: 'ltr' } : undefined}
                           InputProps={includeTime ? {
                              endAdornment: (
                                 <InputAdornment position="end">
                                    {value && (
                                       <IconButton type="button" size="small" aria-label={`پاک کردن ${label}`} disabled={disabled}
                                          onMouseDown={event => event.preventDefault()} onClick={() => {
                                             invalidDateText.current = false
                                             onChange('')
                                          }}>
                                          <ClearIcon fontSize="small" />
                                       </IconButton>
                                    )}
                                    <IconButton type="button" size="small" aria-label={`تقویم و ساعت — ${label}`} disabled={disabled}
                                       onClick={openCalendar}>
                                       <CalendarMonthOutlinedIcon fontSize="small" />
                                    </IconButton>
                                 </InputAdornment>
                              ),
                           } : undefined}
                        />
                     )}
                  />
               )
            }}
         />
      </Grid>
   )
}

export default JalaliDatePicker
