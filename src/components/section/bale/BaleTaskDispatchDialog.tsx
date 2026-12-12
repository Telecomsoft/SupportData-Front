import { useId, useRef, useState } from 'react'
import { Alert, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material'
import Button from '@mui/material/Button'
import AutoCompleteComp from '@components/general/hookFromInputs/AutoComplete'
import TextFieldComp from '@components/general/hookFromInputs/TextFieldComp'
import { SNACKBAR_SEVERITIES } from '@components/hoc/withSnackbar'
import { num } from '@components/section/statements/statementFormat'
import { useGetData } from '@hooks/useGetData'
import { usePostData } from '@hooks/usePostData'
import { snackbarOpenType } from '@type/snackbarOpen'
import { useAccessCheck } from '@utility/accessCheck'

type Props = {
   taskID: number
   assigneeID?: number | null
   assigneeName?: string | null
   close: () => void
   snackbarOpen: snackbarOpenType
}

type Recipient = {
   userID: number
   userName: string
   personnelID?: number | null
   personName?: string | null
   linked: boolean
   notify: boolean
}

type AssigneeStatus = {
   personnelID?: number | null
   status: 'ready' | 'unassigned' | 'no_login' | 'not_linked' | 'notifications_off'
}
type DispatchRequest = { workTaskID: number; attachPdf: true; userIDs?: number[]; text?: string; expectedAssigneePersonnelID?: number }
type DispatchResult = { error: number; errorMessage?: string; value?: number }

const recipientLabel = (recipient: Recipient) =>
   recipient.personName ? `${recipient.personName} (${recipient.userName})` : recipient.userName

export default function BaleTaskDispatchDialog({ taskID, assigneeID, assigneeName, close, snackbarOpen }: Props) {
   const titleID = useId()
   const sending = useRef(false)
   const { accessCheck } = useAccessCheck()
   const canChooseRecipient = accessCheck({ accessInfoId: 101, KindAccessInfo: 'readAccess' })
   const accounts = useGetData<Recipient[]>('api/Bale/Accounts', 'bale-accounts', { enabled: canChooseRecipient })
   const assignee = useGetData<AssigneeStatus>(`api/Bale/TaskAssignee/${taskID}`, 'bale-task-assignee', { ids: [String(taskID)] })
   const dispatch = usePostData<DispatchRequest, DispatchResult>('api/Bale/Send', 'bale-send')
   const [recipient, setRecipient] = useState<{ id: number; name: string } | null>(null)
   const [note, setNote] = useState('')
   const [error, setError] = useState('')
   const status = assignee.data?.value
   const assignmentChanged = status && (status.personnelID ?? null) !== (assigneeID ?? null)
   const eligible = (canChooseRecipient ? accounts.data?.value ?? [] : [])
      .filter((account) => account.linked && account.notify && (status?.personnelID == null || account.personnelID !== status.personnelID))
      .map((account) => ({ id: account.userID, name: recipientLabel(account) }))
   const recipientID = recipient && eligible.some((account) => account.id === recipient.id) ? recipient.id : undefined
   const canSend = !assignmentChanged && (recipient ? recipientID !== undefined : status?.status === 'ready')
   const assigneeWarning = assignmentChanged ? 'مسئول دستورکار تغییر کرده است. صفحهٔ دستورکار را دوباره بارگذاری کنید.'
      : status?.status === 'no_login' ? `هیچ حساب کاربری فعالی به رکورد پرسنلی ${num(status.personnelID)} متصل نیست. در مدیریت کاربران، پرسنل مرتبط حساب را بررسی کنید.`
      : status?.status === 'not_linked' ? 'حساب کاربری مسئول به بله متصل نیست. اتصال بله را برای همین حساب برقرار کنید.'
      : status?.status === 'notifications_off' ? 'اعلان‌های بله برای حساب مسئول خاموش است. گیرنده می‌تواند با /notify_on آن‌ها را فعال کند.'
      : status?.status === 'unassigned' ? 'برای این دستورکار مسئول پرسنلی ثبت نشده است.'
      : undefined

   const submit = async () => {
      if (!canSend || sending.current) return
      sending.current = true
      setError('')
      try {
         const result = await dispatch.mutateAsync({
            workTaskID: taskID,
            attachPdf: true,
            userIDs: recipientID === undefined ? undefined : [recipientID],
            expectedAssigneePersonnelID: recipientID === undefined ? status?.personnelID ?? undefined : undefined,
            text: note.trim() || undefined,
         })
         if (result.error !== 0) {
            setError(result.errorMessage || 'ثبت درخواست ارسال انجام نشد.')
         } else if (!result.value) {
            setError('هیچ گیرنده‌ای در صف ارسال قرار نگرفت.')
            void assignee.refetch()
            if (canChooseRecipient) void accounts.refetch()
         } else {
            snackbarOpen(`دستورکار برای ${num(result.value)} حساب در صف ارسال بله قرار گرفت.`, SNACKBAR_SEVERITIES.SUCCESS)
            close()
         }
      } catch {
         setError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.')
      } finally {
         sending.current = false
      }
   }

   return (
      <Dialog
         open
         onClose={() => { if (!sending.current) close() }}
         aria-labelledby={titleID}
         fullWidth
         maxWidth="xs"
      >
         <DialogTitle id={titleID}>ارسال دستورکار {num(taskID)} به بله</DialogTitle>
         <DialogContent>
            <Stack gap={2} sx={{ pt: 1 }}>
               <Typography variant="body2" color="text.secondary">
                  فرم PDF و راهنمای رفع خطاهای مرتبط، در صورت دسترسی گیرنده، همراه دستورکار ارسال می‌شوند.
               </Typography>
               <Typography variant="body2">
                  گیرنده <strong>{recipient ? recipient.name : assigneeID ? assigneeName || `مسئول دستورکار (شمارهٔ ${num(assigneeID)})` : 'تعیین نشده'}</strong>
               </Typography>
               {canChooseRecipient && (
                  <AutoCompleteComp
                     label={status?.status === 'ready' ? 'انتخاب گیرندهٔ دیگر (اختیاری)' : 'انتخاب گیرنده'}
                     options={eligible}
                     selectedValue={recipient}
                     onSelectionChange={(value) => { setRecipient(value); setError('') }}
                     helperText={accounts.isLoading ? 'در حال بارگذاری گیرنده‌ها…' : undefined}
                     noOptionsText="حساب بلهٔ قابل ارسال پیدا نشد"
                     disabled={dispatch.isPending || assignmentChanged || accounts.isLoading}
                  />
               )}
               {canChooseRecipient && (accounts.isError || Boolean(accounts.data?.error)) && (
                  <Alert severity="warning">فهرست گیرنده‌های بله بارگذاری نشد.</Alert>
               )}
               {(assignmentChanged || !recipient) && assigneeWarning && <Alert severity="warning">{assigneeWarning}</Alert>}
               {!recipient && assignee.isLoading && <Typography variant="body2" role="status">در حال بررسی حساب بلهٔ مسئول…</Typography>}
               {!recipient && (assignee.isError || Boolean(assignee.data?.error)) && (
                  <Alert severity="warning" action={<Button variant="cancel" onClick={() => void assignee.refetch()}>تلاش مجدد</Button>}>
                     وضعیت حساب بلهٔ مسئول بررسی نشد.
                  </Alert>
               )}
               <TextFieldComp
                  label="یادداشت برای گیرنده (اختیاری)"
                  id={`${titleID}-note`}
                  textFieldProps={{ value: note, size: 'small', minRows: 2, inputProps: { maxLength: 3500 } }}
                  onChange={(event) => setNote(event.target.value)}
                  multiline
                  disabled={dispatch.isPending}
               />
               {error && <Alert severity="error">{error}</Alert>}
            </Stack>
         </DialogContent>
         <DialogActions>
            <Button variant="cancel" onClick={close} disabled={dispatch.isPending}>انصراف</Button>
            <Button variant="main" onClick={() => void submit()} disabled={!canSend || dispatch.isPending}>
               {dispatch.isPending ? 'در حال ثبت ارسال…' : 'ارسال به بله'}
            </Button>
         </DialogActions>
      </Dialog>
   )
}
