import AsyncStorage from '@react-native-async-storage/async-storage'
import { getScopedStorageKey } from './storage'

const REST_INTERVAL_KEY = 'fitcha_rest_interval_seconds'

export const DEFAULT_REST_INTERVAL_SECONDS = 90
export const MIN_REST_INTERVAL_SECONDS = 15
export const MAX_REST_INTERVAL_SECONDS = 600
export const REST_INTERVAL_STEP_SECONDS = 15
export const REST_INTERVAL_PRESETS = [45, 60, 90, 120, 180] as const

export function clampRestIntervalSeconds(seconds: number): number {
    if (!Number.isFinite(seconds)) return DEFAULT_REST_INTERVAL_SECONDS
    return Math.min(
        MAX_REST_INTERVAL_SECONDS,
        Math.max(MIN_REST_INTERVAL_SECONDS, Math.round(seconds)),
    )
}

export function formatRestIntervalLabel(seconds: number): string {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    if (mins === 0) return `${secs}s`
    if (secs === 0) return `${mins}min`
    return `${mins}m ${secs}s`
}

export async function getRestIntervalSeconds(): Promise<number> {
    try {
        const key = await getScopedStorageKey(REST_INTERVAL_KEY)
        const raw = await AsyncStorage.getItem(key)
        if (!raw) return DEFAULT_REST_INTERVAL_SECONDS
        const parsed = Number(raw)
        if (!Number.isFinite(parsed)) return DEFAULT_REST_INTERVAL_SECONDS
        return clampRestIntervalSeconds(parsed)
    } catch {
        return DEFAULT_REST_INTERVAL_SECONDS
    }
}

export async function saveRestIntervalSeconds(
    seconds: number,
): Promise<number> {
    const clamped = clampRestIntervalSeconds(seconds)
    try {
        const key = await getScopedStorageKey(REST_INTERVAL_KEY)
        await AsyncStorage.setItem(key, String(clamped))
    } catch {
        // Storage failures should not break UI updates.
    }
    return clamped
}
