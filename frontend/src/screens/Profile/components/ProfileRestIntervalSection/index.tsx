import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    MAX_REST_INTERVAL_SECONDS,
    MIN_REST_INTERVAL_SECONDS,
    REST_INTERVAL_PRESETS,
    REST_INTERVAL_STEP_SECONDS,
    formatRestIntervalLabel,
} from '@/src/services/restTimerSettings'
import { formatTime } from '@/src/screens/Workout/helpers'
import { Ionicons } from '@expo/vector-icons'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { ProfileCard } from '../ProfileCard'
import { ProfileSectionHeading } from '../ProfileSectionHeading'

export type ProfileRestIntervalSectionProps = {
    seconds: number
    onChangeSeconds: (nextSeconds: number) => void
}

export function ProfileRestIntervalSection(
    props: ProfileRestIntervalSectionProps,
) {
    const { seconds, onChangeSeconds } = props
    const { t } = useI18n()
    const { t: theme } = useTheme()

    const canDecrease = seconds > MIN_REST_INTERVAL_SECONDS
    const canIncrease = seconds < MAX_REST_INTERVAL_SECONDS

    return (
        <ProfileCard>
            <ProfileSectionHeading
                title={t('profile.restInterval.title')}
                description={t('profile.restInterval.description')}
            />

            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: theme.surface,
                    borderRadius: 12,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: theme.border,
                    marginBottom: 12,
                }}
            >
                <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={!canDecrease}
                    onPress={() =>
                        onChangeSeconds(seconds - REST_INTERVAL_STEP_SECONDS)
                    }
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderRadius: 9,
                        backgroundColor: theme.card,
                        borderWidth: 1,
                        borderColor: theme.border,
                        opacity: canDecrease ? 1 : 0.4,
                    }}
                >
                    <Ionicons
                        name='remove'
                        size={16}
                        color={theme.textPrimary}
                    />
                    <Text
                        style={{
                            color: theme.textPrimary,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        {REST_INTERVAL_STEP_SECONDS}s
                    </Text>
                </TouchableOpacity>

                <View style={{ alignItems: 'center' }}>
                    <Text
                        style={{
                            color: theme.accent,
                            fontSize: 26,
                            fontWeight: '700',
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {formatTime(seconds)}
                    </Text>
                    <Text
                        style={{
                            color: theme.textMuted,
                            fontSize: 12,
                            marginTop: 2,
                        }}
                    >
                        {formatRestIntervalLabel(seconds)}
                    </Text>
                </View>

                <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={!canIncrease}
                    onPress={() =>
                        onChangeSeconds(seconds + REST_INTERVAL_STEP_SECONDS)
                    }
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        borderRadius: 9,
                        backgroundColor: theme.card,
                        borderWidth: 1,
                        borderColor: theme.border,
                        opacity: canIncrease ? 1 : 0.4,
                    }}
                >
                    <Ionicons name='add' size={16} color={theme.textPrimary} />
                    <Text
                        style={{
                            color: theme.textPrimary,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        {REST_INTERVAL_STEP_SECONDS}s
                    </Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
            >
                {REST_INTERVAL_PRESETS.map((preset) => {
                    const isActive = preset === seconds
                    return (
                        <TouchableOpacity
                            key={preset}
                            activeOpacity={0.78}
                            onPress={() => onChangeSeconds(preset)}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 999,
                                backgroundColor: isActive
                                    ? theme.accent
                                    : theme.surface,
                                borderWidth: 1,
                                borderColor: isActive
                                    ? theme.accent
                                    : theme.border,
                            }}
                        >
                            <Text
                                style={{
                                    color: isActive
                                        ? theme.btnColor
                                        : theme.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '600',
                                }}
                            >
                                {formatRestIntervalLabel(preset)}
                            </Text>
                        </TouchableOpacity>
                    )
                })}
            </ScrollView>
        </ProfileCard>
    )
}
