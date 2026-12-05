import {
    EventSubscription,
    NativeModule,
    requireOptionalNativeModule,
} from 'expo-modules-core'

export type OngoingWorkoutNotificationOptions = {
    title: string
    body: string
    bodyAfterReady: string
    readyActionTitle: string
    workoutStartedAtMs: number
    restEndsAtMs: number
    ongoingChannelName: string
    alarmChannelName: string
}

export type ScheduleRestAlarmOptions = {
    triggerAtMs: number
    alarmTitle: string
    alarmBody: string
    readyActionTitle: string
    ongoingTitle: string
    ongoingBodyAfterReady: string
    workoutStartedAtMs: number
    ongoingChannelName: string
    alarmChannelName: string
}

type WorkoutAlarmEvents = {
    onRestAlarmAcknowledged: (event: { restEndsAtMs: number }) => void
}

declare class WorkoutAlarmNativeModule extends NativeModule<WorkoutAlarmEvents> {
    isAvailable(): boolean
    showOngoingWorkoutNotification(
        options: OngoingWorkoutNotificationOptions,
    ): Promise<void>
    dismissOngoingWorkoutNotification(): Promise<void>
    scheduleRestAlarm(options: ScheduleRestAlarmOptions): Promise<void>
    stopRestAlarm(): Promise<void>
    clearAll(): Promise<void>
    consumeAcknowledgedRestEndsAt(): Promise<number>
}

const nativeModule =
    requireOptionalNativeModule<WorkoutAlarmNativeModule>('WorkoutAlarm')

export function isNativeWorkoutAlarmAvailable(): boolean {
    return nativeModule !== null
}

export function addRestAlarmAcknowledgedListener(
    listener: (event: { restEndsAtMs: number }) => void,
): EventSubscription | null {
    if (!nativeModule) return null
    return nativeModule.addListener('onRestAlarmAcknowledged', listener)
}

export async function showNativeOngoingWorkoutNotification(
    options: OngoingWorkoutNotificationOptions,
): Promise<boolean> {
    if (!nativeModule) return false
    await nativeModule.showOngoingWorkoutNotification(options)
    return true
}

export async function dismissNativeOngoingWorkoutNotification(): Promise<boolean> {
    if (!nativeModule) return false
    await nativeModule.dismissOngoingWorkoutNotification()
    return true
}

export async function scheduleNativeRestAlarm(
    options: ScheduleRestAlarmOptions,
): Promise<boolean> {
    if (!nativeModule) return false
    await nativeModule.scheduleRestAlarm(options)
    return true
}

export async function stopNativeRestAlarm(): Promise<boolean> {
    if (!nativeModule) return false
    await nativeModule.stopRestAlarm()
    return true
}

export async function clearAllNativeWorkoutAlarms(): Promise<boolean> {
    if (!nativeModule) return false
    await nativeModule.clearAll()
    return true
}

export async function consumeNativeAcknowledgedRestEndsAt(): Promise<number> {
    if (!nativeModule) return 0
    return nativeModule.consumeAcknowledgedRestEndsAt()
}
