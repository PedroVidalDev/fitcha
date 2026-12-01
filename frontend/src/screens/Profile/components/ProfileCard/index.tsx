import { useTheme } from '@/src/contexts/ThemeContext'
import { View } from 'react-native'
import { type ProfileCardProps } from './types'

export function ProfileCard({ children }: ProfileCardProps) {
    const { t: theme } = useTheme()

    return (
        <View
            style={{
                backgroundColor: theme.card,
                borderRadius: 14,
                padding: 18,
                borderWidth: 1,
                borderColor: theme.border,
            }}
        >
            {children}
        </View>
    )
}
