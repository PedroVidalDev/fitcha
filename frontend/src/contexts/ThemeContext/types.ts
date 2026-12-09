import { Mode, ThemePalette } from '@/src/styles/theme'

export type ThemePreference = 'system' | Mode

export type ThemeCtx = {
    t: ThemePalette
    preference: ThemePreference
    setPreference: (next: ThemePreference) => void
    toggle: () => void
}
