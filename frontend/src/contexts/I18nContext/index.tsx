import AsyncStorage from '@react-native-async-storage/async-storage'
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react'
import {
    defaultLocale,
    normalizeLocale,
    SupportedLocale,
    TranslationKey,
    TranslationParams,
    translate,
} from '../../translates'
import { setRuntimeLocale } from '../../translates/runtime'

const LOCALE_STORAGE_KEY = 'app_locale'

type I18nContextValue = {
    locale: SupportedLocale
    setLocale: (locale: SupportedLocale) => void
    t: (key: TranslationKey, params?: TranslationParams) => string
}

const I18nContext = createContext<I18nContextValue>({
    locale: defaultLocale,
    setLocale: () => {},
    t: (key) => key,
})

function detectDeviceLocale(): SupportedLocale {
    return normalizeLocale(Intl.DateTimeFormat().resolvedOptions().locale)
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<SupportedLocale>(defaultLocale)
    const [ready, setReady] = useState(false)

    useEffect(() => {
        const restoreLocale = async () => {
            const storedLocale = await AsyncStorage.getItem(LOCALE_STORAGE_KEY)
            const normalizedLocale = normalizeLocale(
                storedLocale ?? detectDeviceLocale(),
            )
            setLocaleState(normalizedLocale)
            setRuntimeLocale(normalizedLocale)
            setReady(true)
        }

        void restoreLocale()
    }, [])

    const setLocale = useCallback((nextLocale: SupportedLocale) => {
        setLocaleState(nextLocale)
        setRuntimeLocale(nextLocale)
        void AsyncStorage.setItem(LOCALE_STORAGE_KEY, nextLocale)
    }, [])

    const t = useCallback(
        (key: TranslationKey, params?: TranslationParams) =>
            translate(locale, key, params),
        [locale],
    )

    const contextValue = useMemo(
        () => ({
            locale,
            setLocale,
            t,
        }),
        [locale, setLocale, t],
    )

    if (!ready) return null

    return (
        <I18nContext.Provider value={contextValue}>
            {children}
        </I18nContext.Provider>
    )
}

export function useI18n() {
    return useContext(I18nContext)
}
