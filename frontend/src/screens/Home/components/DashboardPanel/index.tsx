import { useTheme } from '@/src/contexts/ThemeContext'
import { View } from 'react-native'
import { type DashboardPanelProps } from './types'

export function DashboardPanel({ children }: DashboardPanelProps) {
    const { t } = useTheme()

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: t.border,
            }}
        >
            {children}
        </View>
    )
}
