import { TranslationKey } from '@/src/translates'

type Translator = (
    key: TranslationKey,
    params?: Record<string, number | string>,
) => string

export function formatFriendLastWorkoutLabel(
    lastWorkoutAt: string | null | undefined,
    locale: string,
    translate: Translator,
) {
    if (!lastWorkoutAt) {
        return translate('friends.noWorkoutsYet')
    }

    const parsed = new Date(lastWorkoutAt)
    if (Number.isNaN(parsed.getTime())) {
        return translate('friends.noWorkoutsYet')
    }

    const now = new Date()
    const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const startTarget = new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate(),
    )
    const diffDays = Math.round(
        (startNow.getTime() - startTarget.getTime()) / (1000 * 60 * 60 * 24),
    )

    let dateLabel: string
    if (diffDays === 0) {
        dateLabel = translate('common.relative.today')
    } else if (diffDays === 1) {
        dateLabel = translate('common.relative.yesterday')
    } else if (diffDays > 1 && diffDays < 7) {
        dateLabel = translate('home.relative.daysAgo', { count: diffDays })
    } else {
        dateLabel = parsed.toLocaleDateString(locale, {
            day: '2-digit',
            month: '2-digit',
        })
    }

    return translate('friends.lastWorkout', { date: dateLabel })
}
