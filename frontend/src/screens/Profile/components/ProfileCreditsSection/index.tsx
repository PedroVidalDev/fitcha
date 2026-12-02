import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { ProfileCard } from '../ProfileCard'
import { type ProfileCreditsSectionProps } from './types'

export function ProfileCreditsSection(props: ProfileCreditsSectionProps) {
    const {
        credits,
        payment,
        paymentExpiresAt,
        hasPendingPayment,
        isLoading,
        onOpenModal,
    } = props
    const { t: theme } = useTheme()
    const { t } = useI18n()

    return (
        <ProfileCard>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 14,
                }}
            >
                <View
                    style={{
                        width: 42,
                        height: 42,
                        borderRadius: 12,
                        backgroundColor: theme.accentSoft,
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <Ionicons name='sparkles' size={20} color={theme.accent} />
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
                        Fitcha AI
                    </Text>
                    <Text
                        style={{
                            color: theme.textMuted,
                            fontSize: 13,
                            marginTop: 2,
                        }}
                    >
                        {t('profile.credits.subtitle')}
                    </Text>
                </View>
            </View>

            <Text
                style={{
                    color: theme.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                    marginBottom: 14,
                }}
            >
                {t('profile.credits.description')}
            </Text>

            <View
                style={{
                    backgroundColor: theme.surface,
                    borderRadius: 12,
                    padding: 16,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: theme.border,
                }}
            >
                <Text
                    style={{
                        color: theme.textMuted,
                        fontSize: 12,
                        fontWeight: '600',
                        marginBottom: 4,
                    }}
                >
                    {t('profile.credits.balanceLabel')}
                </Text>
                <Text
                    style={{
                        color: theme.accent,
                        fontSize: 34,
                        fontWeight: '700',
                    }}
                >
                    {credits}
                </Text>
                <Text
                    style={{
                        color: theme.textMuted,
                        fontSize: 12,
                        lineHeight: 18,
                        marginTop: 4,
                    }}
                >
                    {t('profile.credits.balanceHint')}
                </Text>
            </View>

            {isLoading ? (
                <View
                    style={{
                        paddingVertical: 14,
                        alignItems: 'center',
                    }}
                >
                    <ActivityIndicator color={theme.accent} />
                </View>
            ) : hasPendingPayment ? (
                <View style={{ gap: 12 }}>
                    <View
                        style={{
                            backgroundColor: theme.accentSoft,
                            borderRadius: 12,
                            padding: 14,
                            borderWidth: 1,
                            borderColor: theme.accent + '35',
                        }}
                    >
                        <Text
                            style={{
                                color: theme.textPrimary,
                                fontSize: 15,
                                fontWeight: '700',
                                marginBottom: 4,
                            }}
                        >
                            {t('profile.credits.pendingTitle')}
                        </Text>
                        <Text
                            style={{
                                color: theme.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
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

                    <TouchableOpacity
                        activeOpacity={0.82}
                        onPress={onOpenModal}
                        style={{
                            backgroundColor: theme.accent,
                            borderRadius: 10,
                            paddingVertical: 13,
                            paddingHorizontal: 18,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.btnColor,
                                fontSize: 15,
                                fontWeight: '700',
                                textAlign: 'center',
                            }}
                        >
                            {t('profile.credits.continuePayment')}
                        </Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onOpenModal}
                    style={{
                        backgroundColor: theme.accent,
                        borderRadius: 10,
                        paddingVertical: 13,
                        paddingHorizontal: 18,
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 15,
                            fontWeight: '700',
                            textAlign: 'center',
                        }}
                    >
                        {t('profile.credits.buy')}
                    </Text>
                </TouchableOpacity>
            )}
        </ProfileCard>
    )
}
