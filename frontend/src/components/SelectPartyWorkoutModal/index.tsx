import { AppModal } from '@/src/components/AppModal'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native'
import { SelectPartyWorkoutModalProps } from './types'

export function SelectPartyWorkoutModal(props: SelectPartyWorkoutModalProps) {
    const {
        visible,
        title,
        subtitle,
        workouts,
        selectedWorkoutId,
        isBusy = false,
        errorMessage,
        onClose,
        onSelect,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { height } = useWindowDimensions()
    const maxListHeight = Math.min(
        380,
        Math.max(200, Math.floor(height * 0.48)),
    )

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                }}
            >
                {title}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    marginTop: 4,
                    marginBottom: 14,
                    lineHeight: 18,
                }}
            >
                {subtitle}
            </Text>

            {errorMessage ? (
                <View
                    style={{
                        backgroundColor: t.dangerBg,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        marginBottom: 12,
                    }}
                >
                    <Text
                        style={{
                            color: t.danger,
                            fontSize: 13,
                            fontWeight: '600',
                        }}
                    >
                        {errorMessage}
                    </Text>
                </View>
            ) : null}

            {workouts.length === 0 ? (
                <View
                    style={{
                        backgroundColor: t.surface,
                        borderRadius: 12,
                        padding: 18,
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            textAlign: 'center',
                        }}
                    >
                        {translate('party.selectWorkout.empty')}
                    </Text>
                </View>
            ) : (
                <ScrollView
                    style={{ maxHeight: maxListHeight }}
                    contentContainerStyle={{ gap: 8 }}
                    showsVerticalScrollIndicator={false}
                >
                    {workouts.map((workout) => {
                        const isSelected = workout.id === selectedWorkoutId
                        const isEmpty = workout.machineIds.length === 0
                        return (
                            <TouchableOpacity
                                key={workout.id}
                                activeOpacity={0.78}
                                disabled={isBusy || isEmpty}
                                onPress={() => onSelect(workout.id)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    paddingHorizontal: 14,
                                    paddingVertical: 12,
                                    borderRadius: 12,
                                    backgroundColor: isSelected
                                        ? t.accentSoft
                                        : t.surface,
                                    borderWidth: 1,
                                    borderColor: isSelected
                                        ? t.accent
                                        : t.border,
                                    opacity: isEmpty ? 0.5 : 1,
                                }}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: t.textPrimary,
                                            fontSize: 14,
                                            fontWeight: '700',
                                        }}
                                    >
                                        {workout.title}
                                    </Text>
                                    <Text
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 12,
                                            marginTop: 2,
                                        }}
                                    >
                                        {translate(
                                            'party.selectWorkout.exerciseCount',
                                            {
                                                count: workout.machineIds
                                                    .length,
                                            },
                                        )}
                                    </Text>
                                </View>

                                {isBusy ? (
                                    <ActivityIndicator
                                        size='small'
                                        color={t.accent}
                                    />
                                ) : (
                                    <Ionicons
                                        name={
                                            isSelected
                                                ? 'checkmark-circle'
                                                : 'chevron-forward'
                                        }
                                        size={18}
                                        color={
                                            isSelected ? t.accent : t.textDim
                                        }
                                    />
                                )}
                            </TouchableOpacity>
                        )
                    })}
                </ScrollView>
            )}
        </AppModal>
    )
}
