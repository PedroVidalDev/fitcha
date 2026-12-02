import { Platform, TouchableOpacity, View } from 'react-native'
import { useTheme } from '../../contexts/ThemeContext'
import { GradientCardProps } from './types'

export const GradientCard = (props: GradientCardProps) => {
    const { children, onPress, onLongPress } = props

    const { t } = useTheme()

    return (
        <TouchableOpacity
            activeOpacity={0.78}
            onPress={onPress}
            onLongPress={onLongPress}
            delayLongPress={400}
            style={{
                borderRadius: 14,
                backgroundColor: t.card,
                borderWidth: 1,
                borderColor: t.border,
                ...Platform.select({
                    ios: {
                        shadowColor: t.shadow,
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: t.mode === 'light' ? 0.04 : 0.16,
                        shadowRadius: 4,
                    },
                    android: { elevation: t.mode === 'light' ? 1 : 2 },
                }),
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 16,
                    gap: 14,
                }}
            >
                {children}
            </View>
        </TouchableOpacity>
    )
}
