import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { type StatCardProps } from './types'

export function StatCard(props: StatCardProps) {
    const { title, value, hint, icon } = props
    const { t } = useTheme()

    return (
        <View
            style={{
                flex: 1,
                minWidth: 0,
                backgroundColor: t.card,
                borderRadius: 14,
                padding: 14,
                borderWidth: 1,
                borderColor: t.border,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                }}
            >
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.textMuted,
                        fontSize: 12,
                        fontWeight: '600',
                        flex: 1,
                    }}
                >
                    {title}
                </Text>
                <View
                    style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        backgroundColor: t.accentSoft,
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <Ionicons name={icon} size={15} color={t.accent} />
                </View>
            </View>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 22,
                    fontWeight: '700',
                }}
            >
                {value}
            </Text>
            <Text
                numberOfLines={2}
                style={{
                    color: t.textDim,
                    fontSize: 12,
                    lineHeight: 16,
                    marginTop: 3,
                }}
            >
                {hint}
            </Text>
        </View>
    )
}
