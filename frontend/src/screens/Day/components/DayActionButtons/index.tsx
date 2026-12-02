import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { type DayActionButtonsProps } from './types'

export function DayActionButtons(props: DayActionButtonsProps) {
    const { onAddMachine, onEditWorkout, onDeleteWorkout } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            <TouchableOpacity
                activeOpacity={0.78}
                onPress={onAddMachine}
                style={{
                    flex: 1,
                    backgroundColor: t.surface,
                    borderRadius: 10,
                    paddingVertical: 11,
                    paddingHorizontal: 14,
                    borderWidth: 1,
                    borderColor: t.border,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                }}
            >
                <Ionicons name='add' size={19} color={t.textPrimary} />
                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 14,
                        fontWeight: '600',
                    }}
                >
                    {translate('day.addButton')}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.78}
                onPress={onEditWorkout}
                style={{
                    width: 46,
                    borderRadius: 10,
                    backgroundColor: t.surface,
                    borderWidth: 1,
                    borderColor: t.border,
                    justifyContent: 'center',
                    alignItems: 'center',
                }}
            >
                <Ionicons
                    name='create-outline'
                    size={19}
                    color={t.textPrimary}
                />
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.78}
                onPress={onDeleteWorkout}
                style={{
                    width: 46,
                    borderRadius: 10,
                    backgroundColor: t.dangerBg,
                    borderWidth: 1,
                    borderColor: t.danger + '30',
                    justifyContent: 'center',
                    alignItems: 'center',
                }}
            >
                <Ionicons name='trash-outline' size={19} color={t.danger} />
            </TouchableOpacity>
        </View>
    )
}
