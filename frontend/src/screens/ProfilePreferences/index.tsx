import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ProfileCard } from '@/src/screens/Profile/components/ProfileCard'
import { ProfileLanguageSection } from '@/src/screens/Profile/components/ProfileLanguageSection'
import { ProfileRestIntervalSection } from '@/src/screens/Profile/components/ProfileRestIntervalSection'
import { ProfileSectionHeading } from '@/src/screens/Profile/components/ProfileSectionHeading'
import {
    DEFAULT_REST_INTERVAL_SECONDS,
    clampRestIntervalSeconds,
    getRestIntervalSeconds,
    saveRestIntervalSeconds,
} from '@/src/services/restTimerSettings'
import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'

export default function ProfilePreferencesScreen() {
    const { t: theme, toggle } = useTheme()
    const { locale, setLocale, t } = useI18n()
    const [restIntervalSeconds, setRestIntervalSeconds] = useState(
        DEFAULT_REST_INTERVAL_SECONDS,
    )

    useFocusEffect(
        useCallback(() => {
            void getRestIntervalSeconds().then(setRestIntervalSeconds)
        }, []),
    )

    const handleChangeRestInterval = useCallback((nextSeconds: number) => {
        const clamped = clampRestIntervalSeconds(nextSeconds)
        setRestIntervalSeconds(clamped)
        void saveRestIntervalSeconds(clamped)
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
                <ProfileRestIntervalSection
                    seconds={restIntervalSeconds}
                    onChangeSeconds={handleChangeRestInterval}
                />

                <ProfileCard>
                    <ProfileSectionHeading
                        title={t('profile.theme.title')}
                        description={t('profile.theme.description')}
                    />

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={toggle}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: theme.accentSoft,
                            borderRadius: 12,
                            paddingHorizontal: 14,
                            paddingVertical: 13,
                            borderWidth: 1,
                            borderColor: theme.accent + '45',
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 10,
                            }}
                        >
                            <Ionicons
                                name={theme.mode === 'dark' ? 'moon' : 'sunny'}
                                size={20}
                                color={theme.accent}
                            />
                            <Text
                                style={{
                                    color: theme.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {t(
                                    theme.mode === 'dark'
                                        ? 'profile.theme.dark'
                                        : 'profile.theme.light',
                                )}
                            </Text>
                        </View>

                        <Ionicons
                            name='swap-horizontal'
                            size={18}
                            color={theme.textMuted}
                        />
                    </TouchableOpacity>
                </ProfileCard>

                <ProfileLanguageSection
                    locale={locale}
                    onSelectLocale={setLocale}
                />
            </ScrollView>
        </View>
    )
}
