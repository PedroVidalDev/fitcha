import { useAuth } from '@/src/contexts/AuthContext'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ProfileCard } from '@/src/screens/Profile/components/ProfileCard'
import { ProfilePasswordSection } from '@/src/screens/Profile/components/ProfilePasswordSection'
import { ProfileSectionHeading } from '@/src/screens/Profile/components/ProfileSectionHeading'
import { useProfileForm } from '@/src/screens/Profile/hooks/useProfileForm'
import { useNavigation } from '@react-navigation/native'
import { useCallback } from 'react'
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    View,
} from 'react-native'

export default function ProfileSecurityScreen() {
    const { t: theme } = useTheme()
    const { user, changePassword } = useAuth()
    const { t } = useI18n()
    const navigation = useNavigation()

    const { values, errors, isSubmitting, setField, handleSubmit } =
        useProfileForm({
            user,
            onSubmitPasswordChange: changePassword,
        })

    const handleSavePassword = useCallback(async () => {
        const saved = await handleSubmit()
        if (!saved) return

        Alert.alert(
            t('profile.alert.savedTitle'),
            t('profile.alert.savedMessage'),
        )
        navigation.goBack()
    }, [handleSubmit, navigation, t])

    if (!user) return null

    return (
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={{
                        padding: 16,
                        paddingBottom: 40,
                    }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps='handled'
                >
                    <ProfileCard>
                        <ProfileSectionHeading
                            title={t(
                                user.hasPassword
                                    ? 'profile.form.title'
                                    : 'profile.form.setPasswordTitle',
                            )}
                            description={t(
                                user.hasPassword
                                    ? 'profile.form.description'
                                    : 'profile.form.setPasswordDescription',
                            )}
                        />

                        <ProfilePasswordSection
                            values={values}
                            errors={errors}
                            isSubmitting={isSubmitting}
                            hasPassword={user.hasPassword}
                            setField={setField}
                            onSave={handleSavePassword}
                        />
                    </ProfileCard>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    )
}
