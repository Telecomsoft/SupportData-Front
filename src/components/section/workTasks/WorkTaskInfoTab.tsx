import { Box, Chip, Stack } from '@mui/material'
import { dateFn } from '@utility/dateConverter'
import { num } from '@components/section/statements/statementFormat'
import { WorkTaskField, WorkTaskSection } from './WorkTaskSection'

type KioskInfo = {
    modelName?: string; branchCode?: string; branchName?: string; city?: string; address?: string; distanceKm: number
    isUnderWarranty: boolean; warrantyEndDate?: string; warrantyByCall: boolean; warrantyByVisit: boolean; warrantyByPart: boolean
    periodicVisitActive: boolean; periodicVisitDays?: number; lastVisitAt?: string; nextVisitAt?: string
}

type TaskInfo = {
    kioskInfo?: KioskInfo; reportedAt?: string; stateChangedAt?: string; finishedAt?: string; approvedAt?: string
    serviceFormReceived: boolean
}

const date = (value?: string) => value ? dateFn(value) : undefined

const infoGrid = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }

const WorkTaskInfoTab = ({ task }: { task: TaskInfo }) => {
    const kiosk = task.kioskInfo
    const location = [kiosk?.city, kiosk?.branchName, kiosk?.branchCode, kiosk?.address].filter(Boolean).join('، ')
    const coverage = kiosk && [
        kiosk.warrantyByCall && 'تلفنی', kiosk.warrantyByVisit && 'مراجعه', kiosk.warrantyByPart && 'قطعه',
    ].filter(Boolean).join('، ')

    return (
        <Stack gap={2}>
            <WorkTaskSection title="زمان‌بندی و فرم سرویس">
                <Box sx={infoGrid}>
                    <WorkTaskField label="زمان گزارش">{date(task.reportedAt)}</WorkTaskField>
                    <WorkTaskField label="آخرین تغییر وضعیت">{date(task.stateChangedAt)}</WorkTaskField>
                    <WorkTaskField label="زمان انجام کار">{date(task.finishedAt)}</WorkTaskField>
                    <WorkTaskField label="زمان اتمام">{date(task.approvedAt)}</WorkTaskField>
                    <WorkTaskField label="فرم سرویس">
                        <Chip size="small" variant="outlined" color={task.serviceFormReceived ? 'success' : 'default'}
                            label={task.serviceFormReceived ? 'دریافت شده' : 'دریافت نشده'} />
                    </WorkTaskField>
                </Box>
            </WorkTaskSection>

            <WorkTaskSection title="کیوسک و محل نصب">
                {kiosk ? (
                    <Box sx={infoGrid}>
                        <Box sx={{ gridColumn: '1 / -1' }}>
                            <WorkTaskField label="محل نصب">{location}</WorkTaskField>
                        </Box>
                        <WorkTaskField label="مدل کیوسک">{kiosk.modelName}</WorkTaskField>
                        <WorkTaskField label="فاصله تا مرکز">{`${num(kiosk.distanceKm)} کیلومتر`}</WorkTaskField>
                        <WorkTaskField label="وضعیت گارانتی">{kiosk.isUnderWarranty ? 'دارد' : 'ندارد'}</WorkTaskField>
                        <WorkTaskField label="نوع گارانتی">{coverage}</WorkTaskField>
                        <WorkTaskField label="انقضای گارانتی">{date(kiosk.warrantyEndDate)}</WorkTaskField>
                        <WorkTaskField label="بازدید دوره‌ای">{kiosk.periodicVisitActive ? 'دارد' : 'ندارد'}</WorkTaskField>
                        <WorkTaskField label="بازه بازدید">{kiosk.periodicVisitDays ? `${num(kiosk.periodicVisitDays)} روز` : undefined}</WorkTaskField>
                        <WorkTaskField label="بازدید قبلی">{date(kiosk.lastVisitAt)}</WorkTaskField>
                        <WorkTaskField label="بازدید بعدی">{date(kiosk.nextVisitAt)}</WorkTaskField>
                    </Box>
                ) : <WorkTaskField label="مشخصات کیوسک">اطلاعات کیوسک در دسترس نیست.</WorkTaskField>}
            </WorkTaskSection>
        </Stack>
    )
}

export default WorkTaskInfoTab
