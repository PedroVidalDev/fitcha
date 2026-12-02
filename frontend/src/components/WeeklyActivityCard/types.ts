export type WeeklyActivityDay = {
    key: string
    weekdayLabel: string
    dayNumber: number
    isTrained: boolean
    isToday: boolean
}

export type WeeklyActivityStat = {
    label: string
    value: string
}

export type WeeklyActivityCardProps = {
    days: WeeklyActivityDay[]
    stats: WeeklyActivityStat[]
}
