import { Box } from '@mui/material'
import { dateFn } from '@utility/dateConverter'
import { num } from '@components/section/statements/statementFormat'
import { WorkTaskField, WorkTaskSection, workTaskGrid } from './WorkTaskSection'

type KioskInfo = {
    modelName?: string; branchCode?: string; branchName?: string; city?: string; address?: string; distanceKm: number
    isUnderWarranty: boolean; warrantyEndDate?: string; warrantyByCall: boolean; warrantyByVisit: boolean; warrantyByPart: boolean
    periodicVisitActive: boolean; periodicVisitDays?: number; lastVisitAt?: string; nextVisitAt?: string
}

type TaskInfo = {
    kioskSerial?: string; kioskInfo?: KioskInfo; customerName?: string; reportedAt?: string; dueAt?: string;
    stateChangedAt?: string; finishedAt?: string; approvedAt?: string; serviceFormReceived: boolean
}

const date = (value?: string) => value ? dateFn(value) : undefined

const WorkTaskInfoTab = ({ task }: { task: TaskInfo }) => {
    const kiosk = task.kioskInfo
    const location = [kiosk?.city, kiosk?.branchName, kiosk?.branchCode, kiosk?.address].filter(Boolean).join('، ')
    const coverage = kiosk && [
        kiosk.warrantyByCall && 'تلفنی', kiosk.warrantyByVisit && 'مراجعه', kiosk.warrantyByPart && 'قطعه',
    ].filter(Boolean).join('، ')

    return (
        <WorkTaskSection title="مشخصات کیوسک و دستورکار">
            <Box sx={workTaskGrid}>
                <WorkTaskField label="سریال کیوسک">{task.kioskSerial && <bdi dir="ltr">{task.kioskSerial}</bdi>}</WorkTaskField>
                <WorkTaskField label="مدل کیوسک">{kiosk?.modelName}</WorkTaskField>
                <WorkTaskField label="نام مشتری">{task.customerName}</WorkTaskField>
                <WorkTaskField label="محل نصب">{location || undefined}</WorkTaskField>
                <WorkTaskField label="فاصله تا مرکز">{kiosk && `${num(kiosk.distanceKm)} کیلومتر`}</WorkTaskField>
                <WorkTaskField label="وضعیت گارانتی">{kiosk && (kiosk.isUnderWarranty ? 'دارد' : 'ندارد')}</WorkTaskField>
                <WorkTaskField label="نوع گارانتی">{coverage || undefined}</WorkTaskField>
                <WorkTaskField label="انقضای گارانتی">{date(kiosk?.warrantyEndDate)}</WorkTaskField>
                <WorkTaskField label="بازدید دوره ای">{kiosk && (kiosk.periodicVisitActive ? 'دارد' : 'ندارد')}</WorkTaskField>
                <WorkTaskField label="بازه بازدید">{kiosk?.periodicVisitDays ? `${num(kiosk.periodicVisitDays)} روز` : undefined}</WorkTaskField>
                <WorkTaskField label="بازدید قبلی">{date(kiosk?.lastVisitAt)}</WorkTaskField>
                <WorkTaskField label="بازدید بعدی">{date(kiosk?.nextVisitAt)}</WorkTaskField>
                <WorkTaskField label="زمان گزارش">{date(task.reportedAt)}</WorkTaskField>
                <WorkTaskField label="مهلت پاسخ">{date(task.dueAt)}</WorkTaskField>
                <WorkTaskField label="زمان تغییر وضعیت">{date(task.stateChangedAt)}</WorkTaskField>
                <WorkTaskField label="زمان انجام کار">{date(task.finishedAt)}</WorkTaskField>
                <WorkTaskField label="زمان اتمام">{date(task.approvedAt)}</WorkTaskField>
                <WorkTaskField label="فرم سرویس">{task.serviceFormReceived ? 'دریافت شده' : 'دریافت نشده'}</WorkTaskField>
            </Box>
        </WorkTaskSection>
    )
}

export default WorkTaskInfoTab
