import { type ThemePreference } from '@/src/contexts/ThemeContext/types'
import { Ionicons } from '@expo/vector-icons'
import { ComponentProps } from 'react'

type IconName = ComponentProps<typeof Ionicons>['name']

export const THEME_OPTIONS: Array<{
    key: ThemePreference
    labelKey:
        | 'profile.theme.system'
        | 'profile.theme.light'
        | 'profile.theme.dark'
    hintKey?: 'profile.theme.systemHint'
    icon: IconName
}> = [
    {
        key: 'system',
        labelKey: 'profile.theme.system',
        hintKey: 'profile.theme.systemHint',
        icon: 'phone-portrait-outline',
    },
    {
        key: 'light',
        labelKey: 'profile.theme.light',
        icon: 'sunny-outline',
    },
    {
        key: 'dark',
        labelKey: 'profile.theme.dark',
        icon: 'moon-outline',
    },
]
