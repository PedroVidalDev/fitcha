import 'react-native-gesture-handler'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider } from './src/contexts/AuthContext'
import { I18nProvider } from './src/contexts/I18nContext'
import { PartyProvider } from './src/contexts/PartyContext'
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext'
import { AppNavigator } from './src/router'

function InnerApp() {
    const { t } = useTheme()
    return (
        <>
            <StatusBar style={t.mode === 'dark' ? 'light' : 'dark'} />
            <AppNavigator />
        </>
    )
}

export default function App() {
    return (
        <GestureHandlerRootView style={{ flex: 1 }}>
            <SafeAreaProvider>
                <I18nProvider>
                    <AuthProvider>
                        <PartyProvider>
                            <ThemeProvider>
                                <InnerApp />
                            </ThemeProvider>
                        </PartyProvider>
                    </AuthProvider>
                </I18nProvider>
            </SafeAreaProvider>
        </GestureHandlerRootView>
    )
}
