import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { AnalysisSectionCardProps } from './types'

export function AnalysisSectionCard(props: AnalysisSectionCardProps) {
    const { title, items, icon, tone } = props
    const { t: theme } = useTheme()

    if (items.length === 0) return null

    const color =
        tone === 'success'
            ? theme.success
            : tone === 'danger'
              ? theme.danger
              : theme.accent
    const bgColor =
        tone === 'success'
            ? theme.successBg
            : tone === 'danger'
              ? theme.dangerBg
              : theme.accentSoft

    return (
        <View
            style={{
                backgroundColor: theme.card,
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 12,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                }}
            >
                <View
                    style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        backgroundColor: bgColor,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons name={icon} size={18} color={color} />
                </View>
                <Text
                    style={{
                        color: theme.textPrimary,
                        fontSize: 16,
                        fontWeight: '700',
                    }}
                >
                    {title}
                </Text>
            </View>

            <View style={{ gap: 10 }}>
                {items.map((item, idx) => (
                    <View
                        key={`${tone}-${idx}`}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'flex-start',
                            gap: 10,
                        }}
                    >
                        <View
                            style={{
                                width: 6,
                                height: 6,
                                borderRadius: 3,
                                backgroundColor: color,
                                marginTop: 7,
                            }}
                        />
                        <Text
                            style={{
                                flex: 1,
                                color: theme.textPrimary,
                                fontSize: 14,
                                lineHeight: 20,
                            }}
                        >
                            {item}
                        </Text>
                    </View>
                ))}
            </View>
        </View>
    )
}
