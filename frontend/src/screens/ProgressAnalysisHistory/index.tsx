import { PaginationControls } from '@/src/components/PaginationControls'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    formatAnalysisDate,
    getProgressAnalysisStatusVisual,
} from '@/src/utils/progressAnalysisStatus'
import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useProgressAnalysisHistory } from './hooks/useProgressAnalysisHistory'
import { ProgressAnalysisHistoryScreenProps } from './types'

export default function ProgressAnalysisHistoryScreen(
    props: ProgressAnalysisHistoryScreenProps,
) {
    const { navigation } = props
    const { t: theme } = useTheme()
    const { locale, t } = useI18n()

    const {
        items,
        page,
        totalPages,
        total,
        isLoading,
        errorMessage,
        loadPage,
    } = useProgressAnalysisHistory()

    useFocusEffect(
        useCallback(() => {
            void loadPage(page)
        }, [loadPage, page]),
    )

    if (isLoading && items.length === 0) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: theme.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <ActivityIndicator size='large' color={theme.accent} />
            </View>
        )
    }

    if (errorMessage && items.length === 0) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: theme.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 24,
                    gap: 12,
                }}
            >
                <Ionicons
                    name='alert-circle-outline'
                    size={36}
                    color={theme.danger}
                />
                <Text
                    style={{
                        color: theme.textPrimary,
                        fontSize: 15,
                        textAlign: 'center',
                    }}
                >
                    {errorMessage}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => void loadPage(page)}
                    style={{
                        backgroundColor: theme.accent,
                        paddingHorizontal: 18,
                        paddingVertical: 10,
                        borderRadius: 10,
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {t('common.actions.tryAgain')}
                    </Text>
                </TouchableOpacity>
            </View>
        )
    }

    if (items.length === 0) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: theme.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 28,
                    gap: 12,
                }}
            >
                <View
                    style={{
                        width: 58,
                        height: 58,
                        borderRadius: 16,
                        backgroundColor: theme.accentSoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons
                        name='analytics-outline'
                        size={28}
                        color={theme.accent}
                    />
                </View>
                <Text
                    style={{
                        color: theme.textPrimary,
                        fontSize: 18,
                        fontWeight: '700',
                        textAlign: 'center',
                    }}
                >
                    {t('progressAnalysis.history.emptyTitle')}
                </Text>
                <Text
                    style={{
                        color: theme.textMuted,
                        fontSize: 14,
                        lineHeight: 20,
                        textAlign: 'center',
                    }}
                >
                    {t('progressAnalysis.history.emptyDescription')}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() =>
                        navigation.navigate('MainTabs', { screen: 'Home' })
                    }
                    style={{
                        marginTop: 6,
                        backgroundColor: theme.accent,
                        paddingHorizontal: 20,
                        paddingVertical: 12,
                        borderRadius: 10,
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {t('progressAnalysis.history.goHomeCta')}
                    </Text>
                </TouchableOpacity>
            </View>
        )
    }

    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: theme.bg }}
            contentContainerStyle={{
                padding: 16,
                paddingBottom: 40,
                gap: 12,
            }}
            showsVerticalScrollIndicator={false}
        >
            <Text
                style={{
                    color: theme.textMuted,
                    fontSize: 12,
                    fontWeight: '600',
                    paddingHorizontal: 2,
                }}
            >
                {t('progressAnalysis.history.countLabel', {
                    count: total,
                    pluralSuffix: total !== 1 ? 's' : '',
                })}
            </Text>

            {items.map((item) => {
                const statusVisual = getProgressAnalysisStatusVisual(
                    item.statusKey,
                    theme,
                )
                const dateLabel = formatAnalysisDate(item.createdAt, locale)

                return (
                    <TouchableOpacity
                        key={item.id}
                        activeOpacity={0.78}
                        onPress={() =>
                            navigation.navigate('ProgressAnalysisDetail', {
                                analysisId: item.id,
                                initialAnalysis: item,
                            })
                        }
                        style={{
                            backgroundColor: theme.card,
                            borderRadius: 14,
                            padding: 15,
                            borderWidth: 1,
                            borderColor: theme.border,
                            gap: 10,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 10,
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 10,
                                    flex: 1,
                                    minWidth: 0,
                                }}
                            >
                                <View
                                    style={{
                                        minWidth: 46,
                                        height: 46,
                                        borderRadius: 12,
                                        backgroundColor: statusVisual.bgColor,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        paddingHorizontal: 8,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: statusVisual.color,
                                            fontSize: 19,
                                            fontWeight: '800',
                                            fontVariant: ['tabular-nums'],
                                        }}
                                    >
                                        {item.score}
                                    </Text>
                                </View>

                                <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <Text
                                            style={{
                                                color: statusVisual.color,
                                                fontSize: 13,
                                                fontWeight: '800',
                                                letterSpacing: 0.5,
                                            }}
                                        >
                                            {t(statusVisual.labelKey)}
                                        </Text>
                                        <Text
                                            style={{
                                                color: theme.textDim,
                                                fontSize: 12,
                                            }}
                                        >
                                            •
                                        </Text>
                                        <Text
                                            style={{
                                                color: theme.textMuted,
                                                fontSize: 12,
                                                fontWeight: '600',
                                            }}
                                        >
                                            {dateLabel}
                                        </Text>
                                    </View>

                                    <Text
                                        style={{
                                            color: theme.textDim,
                                            fontSize: 11,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {t(
                                            item.usedFreeQuota
                                                ? 'progressAnalysis.quota.freeBadge'
                                                : 'progressAnalysis.quota.creditBadge',
                                        )}
                                    </Text>
                                </View>
                            </View>

                            <Ionicons
                                name='chevron-forward'
                                size={18}
                                color={theme.textDim}
                            />
                        </View>

                        <Text
                            numberOfLines={2}
                            style={{
                                color: theme.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
                            }}
                        >
                            {item.overview}
                        </Text>
                    </TouchableOpacity>
                )
            })}

            <PaginationControls
                page={page}
                totalPages={totalPages}
                disabled={isLoading}
                onChangePage={(nextPage) => void loadPage(nextPage)}
            />
        </ScrollView>
    )
}
