import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { useCallback, useEffect, useRef } from 'react'
import {
    Animated,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { ConfirmModal } from '../../components/ConfirmModal'
import { GoogleAuthButton } from '../../components/GoogleAuthButton'
import { Input } from '../../components/Input'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useRegisterScreen } from './useRegisterScreen'

export default function Register() {
    const { t: theme } = useTheme()
    const { t } = useI18n()
    const navigation = useNavigation()
    const {
        name,
        email,
        password,
        confirmPassword,
        isSubmitting,
        isGoogleSubmitting,
        googleErrorMessage,
        isServiceErrorModalVisible,
        successMessage,
        errors,
        handleNameChange,
        handleEmailChange,
        handlePasswordChange,
        handleConfirmPasswordChange,
        handleRegister,
        handleGoogleRegister,
        closeServiceErrorModal,
        closeGoogleErrorModal,
        clearSuccessMessage,
    } = useRegisterScreen()

    const fade = useRef(new Animated.Value(0)).current
    const slide = useRef(new Animated.Value(40)).current

    const btnColor = theme.btnColor

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fade, {
                toValue: 1,
                duration: 500,
                useNativeDriver: true,
            }),
            Animated.spring(slide, {
                toValue: 0,
                tension: 50,
                friction: 8,
                useNativeDriver: true,
            }),
        ]).start()
    }, [fade, slide])

    const handleGoBack = useCallback(() => {
        navigation.goBack()
    }, [navigation])

    const closeSuccessModal = useCallback(() => {
        clearSuccessMessage()
        navigation.goBack()
    }, [clearSuccessMessage, navigation])

    return (
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={{
                        flexGrow: 1,
                        justifyContent: 'center',
                        paddingHorizontal: 24,
                        paddingVertical: 40,
                        width: '100%',
                        maxWidth: 440,
                        alignSelf: 'center',
                    }}
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                >
                    <Animated.View
                        style={{
                            opacity: fade,
                            transform: [{ translateY: slide }],
                        }}
                    >
                        <TouchableOpacity
                            onPress={handleGoBack}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                marginBottom: 32,
                            }}
                        >
                            <Ionicons
                                name='arrow-back'
                                size={22}
                                color={theme.accent}
                            />
                            <Text
                                style={{
                                    color: theme.accent,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {t('common.actions.back')}
                            </Text>
                        </TouchableOpacity>

                        <Text
                            style={{
                                fontSize: 26,
                                fontWeight: '700',
                                color: theme.textPrimary,
                                marginBottom: 6,
                            }}
                        >
                            {t('auth.register.title')}
                        </Text>
                        <Text
                            style={{
                                fontSize: 14,
                                color: theme.textMuted,
                                marginBottom: 24,
                                fontWeight: '500',
                            }}
                        >
                            {t('auth.register.subtitle')}
                        </Text>

                        <GoogleAuthButton
                            label={t('auth.google.registerWithGoogle')}
                            isLoading={isGoogleSubmitting}
                            disabled={isSubmitting}
                            onPress={() => void handleGoogleRegister()}
                        />

                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                marginVertical: 20,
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

                        <Input
                            label={t('auth.register.nameLabel')}
                            icon='person-outline'
                            value={name}
                            onChangeText={handleNameChange}
                            placeholder={t('auth.register.namePlaceholder')}
                            autoCapitalize='words'
                            error={errors.name}
                        />

                        <Input
                            label={t('auth.register.emailLabel')}
                            icon='mail-outline'
                            value={email}
                            onChangeText={handleEmailChange}
                            placeholder={t('auth.register.emailPlaceholder')}
                            keyboardType='email-address'
                            error={errors.email}
                        />

                        <Input
                            label={t('auth.register.passwordLabel')}
                            icon='lock-closed-outline'
                            value={password}
                            onChangeText={handlePasswordChange}
                            placeholder={t('auth.register.passwordPlaceholder')}
                            secure
                            error={errors.password}
                        />

                        <Input
                            label={t('auth.register.confirmPasswordLabel')}
                            icon='shield-checkmark-outline'
                            value={confirmPassword}
                            onChangeText={handleConfirmPasswordChange}
                            placeholder={t(
                                'auth.register.confirmPasswordPlaceholder',
                            )}
                            secure
                            error={errors.confirmPassword}
                        />

                        <TouchableOpacity
                            activeOpacity={0.82}
                            disabled={isSubmitting}
                            onPress={handleRegister}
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
                                    color: btnColor,
                                    fontSize: 16,
                                    fontWeight: '700',
                                }}
                            >
                                {isSubmitting
                                    ? t('auth.register.submitting')
                                    : t('auth.register.submit')}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleGoBack}
                            style={{
                                marginTop: 20,
                                alignItems: 'center',
                                padding: 8,
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 14,
                                    fontWeight: '500',
                                }}
                            >
                                {t('auth.register.hasAccountPrefix')}{' '}
                                <Text
                                    style={{
                                        color: theme.accent,
                                        fontWeight: '800',
                                    }}
                                >
                                    {t('common.actions.enter')}
                                </Text>
                            </Text>
                        </TouchableOpacity>
                    </Animated.View>
                </ScrollView>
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

            <ConfirmModal
                visible={!!successMessage}
                title={t('auth.register.successTitle')}
                message={successMessage ?? ''}
                confirmLabel={t('common.actions.enter')}
                hideCancel
                confirmVariant='accent'
                onClose={closeSuccessModal}
                onConfirm={closeSuccessModal}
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
