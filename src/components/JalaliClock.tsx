import { useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { DateObject } from 'react-multi-date-picker'
import { convertToPersianNumber } from '@utility/convertToPersianNumber'
import { persianToLatinNumber } from '@utility/persianToLatinNumber'
import StyledTextField from './general/input/StyledTextField'

type Unit = 'hour' | 'minute'
type CalendarState = { date: DateObject; selectedDate?: DateObject }

type Props = {
   position?: 'bottom' | 'right'
   state?: CalendarState
   handleChange?: (date: DateObject, state: CalendarState) => void
}

const ClockInput = ({ unit, value, onChange }: { unit: Unit; value: number; onChange: (value: number) => void }) => {
   const [draft, setDraft] = useState<string | null>(null)
   const hour = unit === 'hour'
   const label = hour ? 'ساعت' : 'دقیقه'
   const limit = hour ? 24 : 60
   const display = draft ?? String(value).padStart(2, '0')

   return (
      <StyledTextField
         label={label}
         value={convertToPersianNumber(display)}
         onFocus={event => {
            setDraft(String(value).padStart(2, '0'))
            event.target.select()
         }}
         onBlur={() => setDraft(null)}
         onChange={event => {
            const text = persianToLatinNumber(event.target.value)
            if (event.target.value === '') {
               setDraft('')
            } else if (/^\d{1,2}$/.test(text) && Number(text) < limit) {
               setDraft(text)
               onChange(Number(text))
            }
         }}
         onKeyDown={event => {
            if (event.key === 'Enter') {
               event.preventDefault()
               const input = event.target as HTMLInputElement
               input.blur()
            }
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const next = (value + (event.key === 'ArrowUp' ? 1 : -1) + limit) % limit
            setDraft(String(next).padStart(2, '0'))
            onChange(next)
         }}
         inputProps={{ dir: 'ltr', inputMode: 'numeric', 'aria-label': label }}
         sx={{
            '& label': { textAlign: 'center', color: 'text.secondary' },
            '& input': { textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontWeight: 700 },
            '& .MuiOutlinedInput-root': { borderRadius: '8px' },
         }}
      />
   )
}

export default function JalaliClock({ position, state, handleChange }: Props) {
   if (!state || !handleChange) return null
   const date = state.selectedDate ?? state.date
   const beside = position === 'right'

   const update = (unit: Unit, value: number) => {
      if (state.selectedDate && date[unit] === value) return
      const next = new DateObject(date).set(unit, value)
      handleChange(next, { ...state, selectedDate: next })
   }

   return (
      <Box role="group" aria-label="ساعت و دقیقه" dir="rtl"
         sx={{ display: 'flex', alignItems: 'center', px: beside ? 1.5 : 2, py: 1.25,
            borderTop: beside ? 0 : '1px solid', borderColor: 'divider' }}>
         <Stack direction="row" dir="ltr" gap={1} alignItems="flex-end" sx={{ width: beside ? 150 : '100%', maxWidth: 180, mx: 'auto' }}>
            <ClockInput unit="hour" value={date.hour} onChange={(value) => update('hour', value)} />
            <Typography aria-hidden="true" color="text.secondary" sx={{ mb: 1.25 }}>:</Typography>
            <ClockInput unit="minute" value={date.minute} onChange={(value) => update('minute', value)} />
         </Stack>
      </Box>
   )
}
