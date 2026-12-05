import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ProfileCard } from '@/src/screens/Profile/components/ProfileCard'
import { ProfileSectionHeading } from '@/src/screens/Profile/components/ProfileSectionHeading'
import {
    resolveEffectiveWorkoutNotificationsState,
    setWorkoutNotificationsEnabled,
} from '@/src/services/workoutNotifications'
import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import {
    AppState,
    Linking,
    Platform,
    ScrollView,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'

export default function ProfilePermissionsScreen() {
    const { t: theme } = useTheme()
    const { t } = useI18n()

    const [notificationsEnabled, setNotificationsEnabled] = useState(false)
    const [isUpdating, setIsUpdating] = useState(false)
    const [permissionDenied, setPermissionDenied] = useState(false)

    const syncPermissionState = useCallback(async () => {
        const state = await resolveEffectiveWorkoutNotificationsState()
        setNotificationsEnabled(state.enabled)
        if (state.enabled) {
            setPermissionDenied(false)
        }
    }, [])

    useFocusEffect(
        useCallback(() => {
            void syncPermissionState()

            const subscription = AppState.addEventListener(
                'change',
                (nextState) => {
                    if (nextState === 'active') {
                        void syncPermissionState()
                    }
                },
            )

            return () => {
                subscription.remove()
            }
        }, [syncPermissionState]),
    )

    const handleToggleNotifications = useCallback(
        async (nextValue: boolean) => {
            if (isUpdating) return
            setIsUpdating(true)
            setPermissionDenied(false)

            try {
                const result = await setWorkoutNotificationsEnabled(nextValue)
                setNotificationsEnabled(result.enabled)
                setPermissionDenied(result.permissionDenied)
            } finally {
                setIsUpdating(false)
            }
        },
        [isUpdating],
    )

    const handleOpenSystemSettings = useCallback(() => {
        if (Platform.OS === 'web') return
        void Linking.openSettings()
    }, [])

    return (
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 40,
                    gap: 16,
                }}
                showsVerticalScrollIndicator={false}
            >
                <ProfileCard>
                    <ProfileSectionHeading
                        title={t('profile.permissions.notificationsTitle')}
                        description={t(
                            'profile.permissions.notificationsDescription',
                        )}
                    />

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            backgroundColor: theme.surface,
                            borderRadius: 12,
                            paddingHorizontal: 14,
                            paddingVertical: 13,
                            borderWidth: 1,
                            borderColor: notificationsEnabled
                                ? theme.accent + '45'
                                : theme.border,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 12,
                                flex: 1,
                                minWidth: 0,
                            }}
                        >
                            <View
                                style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 10,
                                    backgroundColor: notificationsEnabled
                                        ? theme.accentSoft
                                        : theme.card,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Ionicons
                                    name={
                                        notificationsEnabled
                                            ? 'notifications'
                                            : 'notifications-off-outline'
                                    }
                                    size={20}
                                    color={
                                        notificationsEnabled
                                            ? theme.accent
                                            : theme.textMuted
                                    }
                                />
                            </View>

                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                    style={{
                                        color: theme.textPrimary,
                                        fontSize: 15,
                                        fontWeight: '700',
                                    }}
                                >
                                    {t(
                                        'profile.permissions.notificationsToggleLabel',
                                    )}
                                </Text>
                                <Text
                                    style={{
                                        color: theme.textMuted,
                                        fontSize: 12,
                                        marginTop: 2,
                                    }}
                                >
                                    {t(
                                        notificationsEnabled
                                            ? 'profile.permissions.statusEnabled'
                                            : 'profile.permissions.statusDisabled',
                                    )}
                                </Text>
                            </View>
                        </View>

                        <Switch
                            value={notificationsEnabled}
                            disabled={isUpdating}
                            onValueChange={(value) =>
                                void handleToggleNotifications(value)
                            }
                            trackColor={{
                                false: theme.border,
                                true: theme.accent,
                            }}
                            thumbColor={theme.btnColor}
                        />
                    </View>

                    {permissionDenied && Platform.OS !== 'web' ? (
                        <View
                            style={{
                                backgroundColor: theme.dangerBg,
                                borderRadius: 10,
                                padding: 12,
                                gap: 10,
                                borderWidth: 1,
                                borderColor: theme.danger + '35',
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.danger,
                                    fontSize: 13,
                                    lineHeight: 19,
                                    fontWeight: '600',
                                }}
                            >
                                {t('profile.permissions.deniedMessage')}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.82}
                                onPress={handleOpenSystemSettings}
                                style={{
                                    alignSelf: 'flex-start',
                                    backgroundColor: theme.card,
                                    borderRadius: 8,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                }}
                            >
                                <Text
                                    style={{
                                        color: theme.textPrimary,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {t('profile.permissions.openSettings')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : null}
                </ProfileCard>
            </ScrollView>
        </View>
    )
}
