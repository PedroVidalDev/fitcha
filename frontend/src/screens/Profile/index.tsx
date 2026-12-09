import { MainTabParamList, RootStackParamList } from '@/src/router/types'
import { localeLabels } from '@/src/translates'
import { Ionicons } from '@expo/vector-icons'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import {
    CompositeNavigationProp,
    useFocusEffect,
    useNavigation,
} from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useCallback, useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useCreditCheckout } from '../../hooks/useCreditCheckout'
import { getFriendsCount } from '../../services/friends'
import {
    DEFAULT_REST_INTERVAL_SECONDS,
    formatRestIntervalLabel,
    getRestIntervalSeconds,
} from '../../services/restTimerSettings'
import { resolveEffectiveWorkoutNotificationsState } from '../../services/workoutNotifications'
import { AvatarActionsModal } from './components/AvatarActionsModal'
import { ProfileCreditsModal } from './components/ProfileCreditsModal'
import { ProfileHeaderCard } from './components/ProfileHeaderCard'
import { formatDate } from './helpers'
import { useProfileAvatar } from './hooks/useProfileAvatar'
import { type ProfileScreenProps } from './types'

type Navigation = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Profile'>,
    NativeStackNavigationProp<RootStackParamList>
>

export default function ProfileScreen(props: ProfileScreenProps) {
    void props

    const { t: theme, preference } = useTheme()
    const { user, logout, refreshUser } = useAuth()
    const { locale, t } = useI18n()
    const navigation = useNavigation<Navigation>()
    const {
        isAvatarModalVisible,
        isUpdatingAvatar,
        openAvatarModal,
        closeAvatarModal,
        takeAvatarPhoto,
        pickAvatarFromGallery,
        removeAvatarPhoto,
    } = useProfileAvatar()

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
    const [friendsCount, setFriendsCount] = useState<number | null>(null)
    const [notificationsEnabled, setNotificationsEnabled] = useState(false)

    useFocusEffect(
        useCallback(() => {
            void reloadSummary()
            void refreshUser()
            void getRestIntervalSeconds().then(setRestIntervalSeconds)
            void resolveEffectiveWorkoutNotificationsState()
                .then((state) => setNotificationsEnabled(state.enabled))
                .catch(() => {})
            void getFriendsCount()
                .then(setFriendsCount)
                .catch(() => {})
        }, [refreshUser, reloadSummary]),
    )

    if (!user) return null

    const paymentExpiresAt = formatDate(payment?.paymentExpiresAt, locale)
    const hasPendingPayment = payment?.status === 'pending'

    const friendsSubtitle =
        friendsCount && friendsCount > 0
            ? t('profile.friends.subtitleCount', {
                  count: friendsCount,
                  pluralSuffix: friendsCount !== 1 ? 's' : '',
              })
            : t('profile.friends.subtitleEmpty')

    const preferencesSubtitle = t('profile.preferences.subtitle', {
        rest: formatRestIntervalLabel(restIntervalSeconds),
        theme: t(
            preference === 'system'
                ? 'profile.theme.system'
                : theme.mode === 'dark'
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
                <ProfileHeaderCard
                    name={user.name}
                    email={user.email}
                    avatar={user.avatar}
                    isUpdatingAvatar={isUpdatingAvatar}
                    onPressAvatar={openAvatarModal}
                />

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
                        onPress={() => navigation.navigate('Friends')}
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
                                backgroundColor: theme.accentSoft,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='people-outline'
                                size={20}
                                color={theme.accent}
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
                                {t('profile.friends.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {friendsSubtitle}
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
                        onPress={() =>
                            navigation.navigate('ProgressAnalysisHistory')
                        }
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
                                backgroundColor: theme.accentSoft,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='analytics-outline'
                                size={20}
                                color={theme.accent}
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
                                {t('profile.analysisHistory.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {t('profile.analysisHistory.subtitle')}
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
                        onPress={() =>
                            navigation.navigate('ProfilePreferences')
                        }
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
                        onPress={() =>
                            navigation.navigate('ProfilePermissions')
                        }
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
                                name='notifications-outline'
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
                                {t('profile.permissions.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {t(
                                    notificationsEnabled
                                        ? 'profile.permissions.subtitleEnabled'
                                        : 'profile.permissions.subtitleDisabled',
                                )}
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
                        onPress={() => navigation.navigate('ProfileSecurity')}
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

            <AvatarActionsModal
                visible={isAvatarModalVisible}
                hasAvatar={Boolean(user.avatar?.trim())}
                isBusy={isUpdatingAvatar}
                onClose={closeAvatarModal}
                onTakePhoto={() => void takeAvatarPhoto()}
                onPickFromGallery={() => void pickAvatarFromGallery()}
                onRemovePhoto={() => void removeAvatarPhoto()}
            />
        </View>
    )
}
