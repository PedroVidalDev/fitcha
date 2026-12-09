import { dark, light, Mode } from '@/src/styles/theme'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SystemUI from 'expo-system-ui'
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react'
import { Platform, useColorScheme } from 'react-native'
import { ThemeCtx, ThemePreference } from './types'

const THEME_KEY = 'app_theme'

const ThemeContext = createContext<ThemeCtx>({
    t: dark,
    preference: 'system',
    setPreference: () => {},
    toggle: () => {},
})

export const useTheme = () => useContext(ThemeContext)

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const systemColorScheme = useColorScheme()
    const [preference, setPreferenceState] = useState<ThemePreference>('system')
    const [ready, setReady] = useState(false)

    useEffect(() => {
        AsyncStorage.getItem(THEME_KEY)
            .then((val) => {
                if (val === 'light' || val === 'dark' || val === 'system') {
                    setPreferenceState(val)
                }
            })
            .finally(() => {
                setReady(true)
            })
    }, [])

    const resolvedMode: Mode =
        preference === 'system'
            ? systemColorScheme === 'dark'
                ? 'dark'
                : 'light'
            : preference

    const palette = resolvedMode === 'dark' ? dark : light

    useEffect(() => {
        if (!ready || Platform.OS === 'web') return
        void SystemUI.setBackgroundColorAsync(palette.bg).catch(() => {})
    }, [palette.bg, ready])

    const setPreference = useCallback((next: ThemePreference) => {
        setPreferenceState(next)
        void AsyncStorage.setItem(THEME_KEY, next)
    }, [])

    const toggle = useCallback(() => {
        const next: Mode = resolvedMode === 'dark' ? 'light' : 'dark'
        setPreferenceState(next)
        void AsyncStorage.setItem(THEME_KEY, next)
    }, [resolvedMode])

    if (!ready) return null

    return (
        <ThemeContext.Provider
            value={{
                t: palette,
                preference,
                setPreference,
                toggle,
            }}
        >
            {children}
        </ThemeContext.Provider>
    )
}
