import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { useEffect, useRef } from 'react'
import {
    Animated,
    KeyboardAvoidingView,
    Platform,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { AppModal } from '../../components/AppModal'
import { ConfirmModal } from '../../components/ConfirmModal'
import { GoogleAuthButton } from '../../components/GoogleAuthButton'
import { Input } from '../../components/Input'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useLoginScreen } from './useLoginScreen'

export default function Login() {
    const { t: theme } = useTheme()
    const { t } = useI18n()
    const navigation = useNavigation()
    const {
        email,
        errors,
        password,
        handleLogin,
        handleGoogleLogin,
        isSubmitting,
        isGoogleSubmitting,
        googleErrorMessage,
        handleEmailChange,
        forgotPasswordEmail,
        forgotPasswordError,
        handlePasswordChange,
        handleForgotPassword,
        closeServiceErrorModal,
        closeGoogleErrorModal,
        openForgotPasswordModal,
        closeForgotPasswordModal,
        isRequestingPasswordReset,
        isServiceErrorModalVisible,
        passwordResetSuccessMessage,
        isForgotPasswordModalVisible,
        closePasswordResetSuccessModal,
        handleForgotPasswordEmailChange,
    } = useLoginScreen()

    const logoFade = useRef(new Animated.Value(0)).current
    const logoSlide = useRef(new Animated.Value(-30)).current
    const formFade = useRef(new Animated.Value(0)).current
    const formSlide = useRef(new Animated.Value(40)).current

    useEffect(() => {
        Animated.sequence([
            Animated.parallel([
                Animated.timing(logoFade, {
                    toValue: 1,
                    duration: 600,
                    useNativeDriver: true,
                }),
                Animated.spring(logoSlide, {
                    toValue: 0,
                    tension: 50,
                    friction: 8,
                    useNativeDriver: true,
                }),
            ]),
            Animated.parallel([
                Animated.timing(formFade, {
                    toValue: 1,
                    duration: 400,
                    useNativeDriver: true,
                }),
                Animated.spring(formSlide, {
                    toValue: 0,
                    tension: 50,
                    friction: 8,
                    useNativeDriver: true,
                }),
            ]),
        ]).start()
    }, [formFade, formSlide, logoFade, logoSlide])

    return (
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{
                    flex: 1,
                    justifyContent: 'center',
                    paddingHorizontal: 24,
                    width: '100%',
                    maxWidth: 440,
                    alignSelf: 'center',
                }}
            >
                <Animated.View
                    style={{
                        alignItems: 'center',
                        marginBottom: 36,
                        opacity: logoFade,
                        transform: [{ translateY: logoSlide }],
                    }}
                >
                    <View
                        style={{
                            width: 68,
                            height: 68,
                            borderRadius: 18,
                            backgroundColor: theme.accent,
                            justifyContent: 'center',
                            alignItems: 'center',
                            marginBottom: 14,
                        }}
                    >
                        <Ionicons
                            name='barbell'
                            size={34}
                            color={theme.btnColor}
                        />
                    </View>
                    <Text
                        style={{
                            fontSize: 28,
                            fontWeight: '700',
                            color: theme.textPrimary,
                            letterSpacing: -0.5,
                        }}
                    >
                        Fitcha
                    </Text>
                    <Text
                        style={{
                            fontSize: 14,
                            color: theme.textMuted,
                            marginTop: 4,
                            fontWeight: '500',
                        }}
                    >
                        {t('app.tagline')}
                    </Text>
                </Animated.View>

                <Animated.View
                    style={{
                        opacity: formFade,
                        transform: [{ translateY: formSlide }],
                    }}
                >
                    <Input
                        label={t('auth.login.emailLabel')}
                        icon='mail-outline'
                        value={email}
                        onChangeText={handleEmailChange}
                        placeholder={t('auth.login.emailPlaceholder')}
                        keyboardType='email-address'
                        error={errors.email}
                    />

                    <Input
                        label={t('auth.login.passwordLabel')}
                        icon='lock-closed-outline'
                        value={password}
                        onChangeText={handlePasswordChange}
                        placeholder={t('auth.login.passwordPlaceholder')}
                        secure
                        error={errors.password}
                    />

                    <TouchableOpacity
                        onPress={openForgotPasswordModal}
                        activeOpacity={0.7}
                        style={{
                            alignSelf: 'flex-end',
                            marginTop: -4,
                            marginBottom: 8,
                            padding: 6,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.accent,
                                fontSize: 13,
                                fontWeight: '700',
                            }}
                        >
                            {t('auth.login.forgotPasswordCta')}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.82}
                        disabled={isSubmitting}
                        onPress={handleLogin}
                        style={{
                            marginTop: 10,
                            backgroundColor: theme.accent,
                            paddingVertical: 14,
                            borderRadius: 10,
                            alignItems: 'center',
                            opacity: isSubmitting ? 0.75 : 1,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.btnColor,
                                fontSize: 16,
                                fontWeight: '700',
                            }}
                        >
                            {isSubmitting
                                ? t('auth.login.submitting')
                                : t('auth.login.submit')}
                        </Text>
                    </TouchableOpacity>

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginVertical: 22,
                        }}
                    >
                        <View
                            style={{
                                flex: 1,
                                height: 1,
                                backgroundColor: theme.border,
                            }}
                        />
                        <Text
                            style={{
                                color: theme.textDim,
                                fontSize: 12,
                                marginHorizontal: 14,
                                fontWeight: '600',
                            }}
                        >
                            {t('common.or')}
                        </Text>
                        <View
                            style={{
                                flex: 1,
                                height: 1,
                                backgroundColor: theme.border,
                            }}
                        />
                    </View>

                    <View style={{ gap: 12 }}>
                        <GoogleAuthButton
                            label={t('auth.google.continueWithGoogle')}
                            isLoading={isGoogleSubmitting}
                            disabled={isSubmitting}
                            onPress={() => void handleGoogleLogin()}
                        />

                        <TouchableOpacity
                            onPress={() => navigation.navigate('Register')}
                            activeOpacity={0.75}
                            disabled={isSubmitting || isGoogleSubmitting}
                            style={{
                                paddingVertical: 14,
                                borderRadius: 10,
                                alignItems: 'center',
                                backgroundColor: theme.surface,
                                borderWidth: 1,
                                borderColor: theme.border,
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '600',
                                }}
                            >
                                {t('auth.login.createAccountCta')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </Animated.View>
            </KeyboardAvoidingView>

            <ConfirmModal
                visible={isServiceErrorModalVisible}
                title={t('auth.errors.serviceUnavailableTitle')}
                message={t('auth.errors.serviceUnavailableMessage')}
                confirmLabel={t('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={closeServiceErrorModal}
                onConfirm={closeServiceErrorModal}
            />

            <AppModal
                visible={isForgotPasswordModalVisible}
                onClose={closeForgotPasswordModal}
                compact
            >
                <Text
                    style={{
                        color: theme.accent,
                        fontSize: 20,
                        fontWeight: '800',
                        marginBottom: 10,
                    }}
                >
                    {t('auth.resetPassword.title')}
                </Text>
                <Text
                    style={{
                        color: theme.textMuted,
                        fontSize: 14,
                        lineHeight: 20,
                        marginBottom: 18,
                    }}
                >
                    {t('auth.resetPassword.description')}
                </Text>

                <Input
                    label={t('auth.login.emailLabel')}
                    icon='mail-outline'
                    value={forgotPasswordEmail}
                    onChangeText={handleForgotPasswordEmailChange}
                    placeholder={t('auth.login.emailPlaceholder')}
                    keyboardType='email-address'
                    error={forgotPasswordError}
                />

                <View
                    style={{
                        flexDirection: 'row',
                        justifyContent: 'flex-end',
                        gap: 12,
                        marginTop: 8,
                    }}
                >
                    <TouchableOpacity
                        onPress={closeForgotPasswordModal}
                        disabled={isRequestingPasswordReset}
                        style={{
                            padding: 12,
                            justifyContent: 'center',
                            opacity: isRequestingPasswordReset ? 0.7 : 1,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.textMuted,
                                fontSize: 15,
                                fontWeight: '600',
                            }}
                        >
                            {t('common.actions.cancel')}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={handleForgotPassword}
                        activeOpacity={0.8}
                        disabled={isRequestingPasswordReset}
                        style={{
                            backgroundColor: theme.accent,
                            paddingHorizontal: 20,
                            paddingVertical: 11,
                            borderRadius: 10,
                            opacity: isRequestingPasswordReset ? 0.75 : 1,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {isRequestingPasswordReset
                                ? t('auth.resetPassword.submitting')
                                : t('auth.resetPassword.submit')}
                        </Text>
                    </TouchableOpacity>
                </View>
            </AppModal>

            <ConfirmModal
                visible={!!passwordResetSuccessMessage}
                title={t('auth.resetPassword.successTitle')}
                message={passwordResetSuccessMessage ?? ''}
                confirmLabel={t('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={closePasswordResetSuccessModal}
                onConfirm={closePasswordResetSuccessModal}
            />

            <ConfirmModal
                visible={!!googleErrorMessage}
                title={t('auth.google.errorTitle')}
                message={googleErrorMessage ?? ''}
                confirmLabel={t('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={closeGoogleErrorModal}
                onConfirm={closeGoogleErrorModal}
            />
        </View>
    )
}
