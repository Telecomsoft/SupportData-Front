import { useMemo } from 'react'
import { useGetData } from '@hooks/useGetData'
import { nameOf, TASK_STATE, TASK_STATES } from '@src/data/type/lookups'

type StateRules = Record<number, Record<number, number>>

export type TaskTransition = { from: number; to: number; permission: number; label: string; confirm: string }

const transitionText = (from: number, to: number) => {
    if (to === TASK_STATE.CANCELLED) return { label: 'لغو دستورکار', confirm: 'دستورکار لغو شود؟ این اقدام قابل بازگشت نیست.' }
    if (to === TASK_STATE.DRAFT) return { label: 'بازگشت به پیش نویس', confirm: 'دستورکار به پیش نویس برگردد؟' }
    if (from === TASK_STATE.DRAFT && to === TASK_STATE.NEW) return { label: 'ثبت دستورکار', confirm: 'پیش نویس ثبت شود؟' }
    if (from === TASK_STATE.DONE && to === TASK_STATE.ASSIGNED) return { label: 'بازگشت برای اصلاح', confirm: 'دستورکار به مسئول فعلی برگردد؟' }
    if (from === TASK_STATE.FINISHED && to === TASK_STATE.DONE) return { label: 'بازگشایی', confirm: 'دستورکار بازگشایی شود؟' }
    if (to === TASK_STATE.NEW) return { label: 'بازگشت به جدید', confirm: 'دستورکار به وضعیت جدید برگردد؟' }
    if (to === TASK_STATE.ASSIGNED) return { label: 'ارجاع', confirm: 'دستورکار ارجاع شود؟' }
    const label = nameOf(TASK_STATES, to)
    return { label, confirm: `وضعیت دستورکار به «${label}» تغییر کند؟` }
}

export const useWorkTaskTransitions = () => {
    const lookup = useGetData<{ transitions: StateRules }>('api/WorkTask/Lookups', 'worktask-transition-rules', { staleTime: 300_000 })
    const rules = lookup.data?.value?.transitions
    return useMemo((): TaskTransition[] => Object.entries(rules ?? {}).flatMap(([source, destinations]) =>
        Object.entries(destinations).map(([destination, permission]) => {
            const from = Number(source)
            const to = Number(destination)
            return { from, to, permission, ...transitionText(from, to) }
        })), [rules])
}

export const canAssignWorkTask = (state: number, transitions: TaskTransition[], canPerform: (permission: number) => boolean) =>
    canPerform(203) && (state === TASK_STATE.ASSIGNED || (state === TASK_STATE.NEW &&
        transitions.some(rule => rule.from === state && rule.to === TASK_STATE.ASSIGNED &&
            (rule.permission === 0 || canPerform(rule.permission)))))
