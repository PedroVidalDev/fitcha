import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { formatTime } from '../../helpers'
import { type WorkoutDurationCardProps } from './types'

export function WorkoutDurationCard(props: WorkoutDurationCardProps) {
    const { config, onAction } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const actionLabel =
        config.state === 'running'
            ? translate('workout.duration.stopCta')
            : config.state === 'completed'
              ? translate('workout.duration.restartCta')
              : translate('workout.duration.startCta')

    const isCompleted = config.state === 'completed'
    const isRunning = config.state === 'running'

    return (
        <View
            style={{
                backgroundColor: isCompleted ? t.successBg : t.surface,
                borderRadius: 12,
                padding: 14,
                borderWidth: 1,
                borderColor: isRunning
                    ? t.accent
                    : isCompleted
                      ? t.success + '55'
                      : t.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
            }}
        >
            <View>
                <Text
                    style={{
                        color: isRunning ? t.accent : t.textPrimary,
                        fontSize: 24,
                        fontWeight: '700',
                        fontVariant: ['tabular-nums'],
                    }}
                >
                    {formatTime(config.elapsedSeconds)}
                </Text>
                {config.recordDurationSeconds !== null ? (
                    <Text
                        style={{
                            color: config.isNewRecord
                                ? isCompleted
                                    ? t.success
                                    : t.accent
                                : t.textMuted,
                            fontSize: 12,
                            fontWeight: config.isNewRecord ? '700' : '400',
                            marginTop: 2,
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {translate('workout.duration.lastRecord', {
                            value: formatTime(config.recordDurationSeconds),
                        })}
                    </Text>
                ) : null}
            </View>

            <TouchableOpacity
                activeOpacity={0.82}
                onPress={onAction}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 9,
                    backgroundColor: isCompleted ? t.card : t.accent,
                    borderWidth: isCompleted ? 1 : 0,
                    borderColor: t.border,
                }}
            >
                <Ionicons
                    name={isRunning ? 'stop' : 'play'}
                    size={16}
                    color={isCompleted ? t.textPrimary : t.btnColor}
                />
                <Text
                    style={{
                        color: isCompleted ? t.textPrimary : t.btnColor,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {actionLabel}
                </Text>
            </TouchableOpacity>
        </View>
    )
}
