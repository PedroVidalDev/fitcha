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
import { THEME_OPTIONS } from './consts'

export default function ProfilePreferencesScreen() {
    const { t: theme, preference, setPreference } = useTheme()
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

                    <View style={{ gap: 10 }}>
                        {THEME_OPTIONS.map((option) => {
                            const isActive = preference === option.key

                            return (
                                <TouchableOpacity
                                    key={option.key}
                                    activeOpacity={0.8}
                                    onPress={() => setPreference(option.key)}
                                >
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            backgroundColor: isActive
                                                ? theme.chipBg
                                                : theme.card,
                                            borderRadius: 16,
                                            paddingHorizontal: 16,
                                            paddingVertical: 14,
                                            borderWidth: 0.5,
                                            borderColor: isActive
                                                ? theme.accent
                                                : theme.border,
                                            gap: 12,
                                        }}
                                    >
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 12,
                                                flex: 1,
                                            }}
                                        >
                                            <Ionicons
                                                name={option.icon}
                                                size={20}
                                                color={
                                                    isActive
                                                        ? theme.accent
                                                        : theme.textMuted
                                                }
                                            />
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={{
                                                        color: isActive
                                                            ? theme.textPrimary
                                                            : theme.textMuted,
                                                        fontSize: 15,
                                                        fontWeight: '800',
                                                    }}
                                                >
                                                    {t(option.labelKey)}
                                                </Text>
                                                {option.hintKey ? (
                                                    <Text
                                                        style={{
                                                            color: theme.textDim,
                                                            fontSize: 11,
                                                            marginTop: 2,
                                                        }}
                                                    >
                                                        {t(option.hintKey)}
                                                    </Text>
                                                ) : null}
                                            </View>
                                        </View>

                                        <Ionicons
                                            name={
                                                isActive
                                                    ? 'checkmark-circle'
                                                    : 'ellipse-outline'
                                            }
                                            size={20}
                                            color={
                                                isActive
                                                    ? theme.accent
                                                    : theme.textDim
                                            }
                                        />
                                    </View>
                                </TouchableOpacity>
                            )
                        })}
                    </View>
                </ProfileCard>

                <ProfileLanguageSection
                    locale={locale}
                    onSelectLocale={setLocale}
                />
            </ScrollView>
        </View>
    )
}
