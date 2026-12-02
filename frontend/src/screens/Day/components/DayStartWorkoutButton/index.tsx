import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { type DayStartWorkoutButtonProps } from './types'

export function DayStartWorkoutButton(props: DayStartWorkoutButtonProps) {
    const { onPress } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()

    return (
        <View
            style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16),
                backgroundColor: t.bg,
                borderTopWidth: 1,
                borderTopColor: t.border,
            }}
        >
            <TouchableOpacity
                activeOpacity={0.82}
                onPress={onPress}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 14,
                    borderRadius: 12,
                    backgroundColor: t.accent,
                }}
            >
                <Ionicons name='play' size={18} color={t.btnColor} />
                <Text
                    style={{
                        color: t.btnColor,
                        fontSize: 16,
                        fontWeight: '700',
                    }}
                >
                    {translate('common.actions.startWorkout')}
                </Text>
            </TouchableOpacity>
        </View>
    )
}
