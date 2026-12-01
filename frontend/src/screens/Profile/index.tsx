import { AppModal } from '@/src/components/AppModal'
import { localeLabels } from '@/src/translates'
import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useCreditCheckout } from '../../hooks/useCreditCheckout'
import {
    DEFAULT_REST_INTERVAL_SECONDS,
    clampRestIntervalSeconds,
    formatRestIntervalLabel,
    getRestIntervalSeconds,
    saveRestIntervalSeconds,
} from '../../services/restTimerSettings'
import { ProfileCreditsModal } from './components/ProfileCreditsModal'
import { ProfileHeaderCard } from './components/ProfileHeaderCard'
import { ProfileLanguageSection } from './components/ProfileLanguageSection'
import { ProfilePasswordSection } from './components/ProfilePasswordSection'
import { ProfileRestIntervalSection } from './components/ProfileRestIntervalSection'
import { formatDate } from './helpers'
import { useProfileForm } from './hooks/useProfileForm'
import { type ProfileScreenProps } from './types'

export default function ProfileScreen(props: ProfileScreenProps) {
    void props

    const { t: theme, toggle } = useTheme()
    const { user, changePassword, logout } = useAuth()
    const { locale, setLocale, t } = useI18n()
    const { height: viewportHeight } = useWindowDimensions()

    const { values, errors, isSubmitting, setField, handleSubmit } =
        useProfileForm({
            user,
            onSubmitPasswordChange: changePassword,
        })

    const {
        payment,
        creditQuantity,
        documentNumber,
        step,
        isModalVisible,
        isLoading,
        isCreatingCheckout,
        isRefreshingStatus,
        errorMessage,
        setCreditQuantity,
        setDocumentNumber,
        openModal,
        closeModal,
        goToDocumentStep,
        goBackStep,
        generateCheckout,
        refreshStatus,
        reloadSummary,
    } = useCreditCheckout({
        autoLoad: true,
    })

    const [restIntervalSeconds, setRestIntervalSeconds] = useState(
        DEFAULT_REST_INTERVAL_SECONDS,
    )
    const [isPreferencesOpen, setIsPreferencesOpen] = useState(false)
    const [isSecurityOpen, setIsSecurityOpen] = useState(false)

    useFocusEffect(
        useCallback(() => {
            void reloadSummary()
            void getRestIntervalSeconds().then(setRestIntervalSeconds)
        }, [reloadSummary]),
    )

    const handleChangeRestInterval = useCallback((nextSeconds: number) => {
        const clamped = clampRestIntervalSeconds(nextSeconds)
        setRestIntervalSeconds(clamped)
        void saveRestIntervalSeconds(clamped)
    }, [])

    const handleSaveProfile = useCallback(async () => {
        const saved = await handleSubmit()
        if (!saved) return

        setIsSecurityOpen(false)
        Alert.alert(
            t('profile.alert.savedTitle'),
            t('profile.alert.savedMessage'),
        )
    }, [handleSubmit, t])

    if (!user) return null

    const paymentExpiresAt = formatDate(payment?.paymentExpiresAt, locale)
    const hasPendingPayment = payment?.status === 'pending'
    const preferencesModalHeight = Math.max(
        Math.min(Math.round(viewportHeight * 0.84), viewportHeight - 32),
        340,
    )

    const preferencesSubtitle = t('profile.preferences.subtitle', {
        rest: formatRestIntervalLabel(restIntervalSeconds),
        theme: t(
            theme.mode === 'dark'
                ? 'profile.theme.dark'
                : 'profile.theme.light',
        ),
        language: localeLabels[locale],
    })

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
                <ProfileHeaderCard name={user.name} email={user.email} />

                <View
                    style={{
                        backgroundColor: theme.card,
                        borderRadius: 16,
                        padding: 16,
                        borderWidth: 1.5,
                        borderColor: theme.accent + '55',
                        gap: 14,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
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
                                    width: 44,
                                    height: 44,
                                    borderRadius: 12,
                                    backgroundColor: theme.accentSoft,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Ionicons
                                    name='sparkles'
                                    size={22}
                                    color={theme.accent}
                                />
                            </View>
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: theme.textPrimary,
                                        fontSize: 17,
                                        fontWeight: '700',
                                    }}
                                >
                                    {t('profile.credits.title')}
                                </Text>
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: theme.textMuted,
                                        fontSize: 12,
                                        marginTop: 2,
                                    }}
                                >
                                    {t('profile.credits.subtitle')}
                                </Text>
                            </View>
                        </View>

                        <View
                            style={{
                                alignItems: 'flex-end',
                                backgroundColor: theme.accentSoft,
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 12,
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.accent,
                                    fontSize: 22,
                                    fontWeight: '700',
                                    fontVariant: ['tabular-nums'],
                                }}
                            >
                                {user.credits}
                            </Text>
                        </View>
                    </View>

                    {hasPendingPayment ? (
                        <View
                            style={{
                                backgroundColor: theme.accentSoft,
                                borderRadius: 10,
                                padding: 12,
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '700',
                                    marginBottom: 2,
                                }}
                            >
                                {t('profile.credits.pendingTitle')}
                            </Text>
                            <Text
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    lineHeight: 18,
                                }}
                            >
                                {paymentExpiresAt
                                    ? t(
                                          'profile.credits.pendingDescriptionWithDate',
                                          {
                                              date: paymentExpiresAt,
                                              quantity:
                                                  payment?.creditQuantity ?? 1,
                                          },
                                      )
                                    : t('profile.credits.pendingDescription')}
                            </Text>
                        </View>
                    ) : null}

                    {isLoading ? (
                        <View
                            style={{
                                paddingVertical: 10,
                                alignItems: 'center',
                            }}
                        >
                            <ActivityIndicator color={theme.accent} />
                        </View>
                    ) : (
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={openModal}
                            style={{
                                backgroundColor: theme.accent,
                                borderRadius: 10,
                                paddingVertical: 12,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                            }}
                        >
                            <Ionicons
                                name='add-circle-outline'
                                size={18}
                                color={theme.btnColor}
                            />
                            <Text
                                style={{
                                    color: theme.btnColor,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {t(
                                    hasPendingPayment
                                        ? 'profile.credits.continuePayment'
                                        : 'profile.credits.buy',
                                )}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View
                    style={{
                        backgroundColor: theme.card,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: theme.border,
                        overflow: 'hidden',
                    }}
                >
                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setIsPreferencesOpen(true)}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 16,
                            paddingVertical: 15,
                            gap: 14,
                            borderBottomWidth: 1,
                            borderBottomColor: theme.border,
                        }}
                    >
                        <View
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                backgroundColor: theme.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='options-outline'
                                size={20}
                                color={theme.textPrimary}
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
                                {t('profile.preferences.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {preferencesSubtitle}
                            </Text>
                        </View>
                        <Ionicons
                            name='chevron-forward'
                            size={18}
                            color={theme.textDim}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => setIsSecurityOpen(true)}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 16,
                            paddingVertical: 15,
                            gap: 14,
                        }}
                    >
                        <View
                            style={{
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                backgroundColor: theme.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='shield-checkmark-outline'
                                size={20}
                                color={theme.textPrimary}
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
                                {t('profile.form.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {t('profile.form.description')}
                            </Text>
                        </View>
                        <Ionicons
                            name='chevron-forward'
                            size={18}
                            color={theme.textDim}
                        />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() => void logout()}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        borderRadius: 12,
                        paddingVertical: 14,
                        backgroundColor: theme.dangerBg,
                        borderWidth: 1,
                        borderColor: theme.danger + '35',
                    }}
                >
                    <Ionicons
                        name='log-out-outline'
                        size={19}
                        color={theme.danger}
                    />
                    <Text
                        style={{
                            color: theme.danger,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {t('profile.logout')}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <AppModal
                visible={isPreferencesOpen}
                onClose={() => setIsPreferencesOpen(false)}
                overlayPadding={16}
                contentStyle={{
                    height: preferencesModalHeight,
                    maxHeight: viewportHeight - 32,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 14,
                    }}
                >
                    <Text
                        style={{
                            color: theme.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                        }}
                    >
                        {t('profile.preferences.title')}
                    </Text>
                    <TouchableOpacity
                        onPress={() => setIsPreferencesOpen(false)}
                        hitSlop={8}
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            backgroundColor: theme.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='close'
                            size={18}
                            color={theme.textPrimary}
                        />
                    </TouchableOpacity>
                </View>

                <ScrollView
                    style={{ flex: 1 }}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
                >
                    <ProfileRestIntervalSection
                        seconds={restIntervalSeconds}
                        onChangeSeconds={handleChangeRestInterval}
                    />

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
                        <View>
                            <Text
                                style={{
                                    color: theme.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {t('profile.theme.title')}
                            </Text>
                            <Text
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {t('profile.theme.description')}
                            </Text>
                        </View>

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
                                paddingVertical: 12,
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
                                    name={
                                        theme.mode === 'dark' ? 'moon' : 'sunny'
                                    }
                                    size={19}
                                    color={theme.accent}
                                />
                                <Text
                                    style={{
                                        color: theme.textPrimary,
                                        fontSize: 14,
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
                    </View>

                    <ProfileLanguageSection
                        locale={locale}
                        onSelectLocale={setLocale}
                    />
                </ScrollView>
            </AppModal>

            <AppModal
                visible={isSecurityOpen}
                onClose={() => setIsSecurityOpen(false)}
                overlayPadding={16}
                compact
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginBottom: 4,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.textPrimary,
                                fontSize: 18,
                                fontWeight: '700',
                            }}
                        >
                            {t('profile.form.title')}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setIsSecurityOpen(false)}
                            hitSlop={8}
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: 8,
                                backgroundColor: theme.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='close'
                                size={18}
                                color={theme.textPrimary}
                            />
                        </TouchableOpacity>
                    </View>
                    <Text
                        style={{
                            color: theme.textMuted,
                            fontSize: 13,
                            marginBottom: 16,
                        }}
                    >
                        {t('profile.form.description')}
                    </Text>

                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps='handled'
                    >
                        <ProfilePasswordSection
                            values={values}
                            errors={errors}
                            isSubmitting={isSubmitting}
                            setField={setField}
                            onSave={handleSaveProfile}
                        />
                    </ScrollView>
                </KeyboardAvoidingView>
            </AppModal>

            <ProfileCreditsModal
                visible={isModalVisible}
                step={step}
                payment={payment}
                creditQuantity={creditQuantity}
                documentNumber={documentNumber}
                isLoading={isLoading}
                isCreatingCheckout={isCreatingCheckout}
                isRefreshingStatus={isRefreshingStatus}
                errorMessage={errorMessage}
                onClose={closeModal}
                onCreditQuantityChange={setCreditQuantity}
                onDocumentNumberChange={setDocumentNumber}
                onContinue={goToDocumentStep}
                onBack={goBackStep}
                onGenerateCheckout={() => void generateCheckout()}
                onRefreshStatus={() => void refreshStatus()}
            />
        </View>
    )
}
