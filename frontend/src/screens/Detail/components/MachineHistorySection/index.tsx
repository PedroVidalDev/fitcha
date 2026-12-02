import { PaginationControls } from '@/src/components/PaginationControls'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { HistoryPeriod } from '@/src/services/history'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { History } from '../History'
import { MachineHistorySectionProps } from './types'

export function MachineHistorySection(props: MachineHistorySectionProps) {
    const {
        machine,
        history,
        period,
        onChangePeriod,
        page,
        totalPages,
        isLoading,
        errorMessage,
        onChangePage,
        deletingHistoryId,
        onRequestDelete,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const periodOptions: { key: HistoryPeriod; label: string }[] = [
        { key: '3m', label: translate('detail.chart.period3m') },
        { key: '1y', label: translate('detail.chart.period1y') },
        { key: 'all', label: translate('detail.chart.periodAll') },
    ]

    return (
        <>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 12,
                }}
            >
                <Text
                    style={{
                        color: t.textDim,
                        fontSize: 11,
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        letterSpacing: 2,
                        marginLeft: 2,
                    }}
                >
                    {translate('detail.history.title')}
                </Text>

                <View style={{ flexDirection: 'row', gap: 4 }}>
                    {periodOptions.map((option) => {
                        const isSelected = period === option.key
                        return (
                            <TouchableOpacity
                                key={option.key}
                                activeOpacity={0.75}
                                disabled={isLoading}
                                onPress={() => onChangePeriod(option.key)}
                                style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: 8,
                                    backgroundColor: isSelected
                                        ? t.accentSoft
                                        : 'transparent',
                                    opacity: isLoading && !isSelected ? 0.5 : 1,
                                }}
                            >
                                <Text
                                    style={{
                                        color: isSelected
                                            ? t.accent
                                            : t.textMuted,
                                        fontSize: 12,
                                        fontWeight: '600',
                                    }}
                                >
                                    {option.label}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </View>
            </View>

            {history.length > 0 ? (
                <Text
                    style={{
                        color: t.textDim,
                        fontSize: 12,
                        lineHeight: 18,
                        marginBottom: 12,
                        marginLeft: 2,
                    }}
                >
                    {translate('detail.history.holdHint')}
                </Text>
            ) : null}

            {isLoading && history.length === 0 ? (
                <ActivityIndicator
                    size='small'
                    color={t.accent}
                    style={{ marginTop: 24 }}
                />
            ) : errorMessage && history.length === 0 ? (
                <Text
                    style={{
                        color: '#EF5350',
                        textAlign: 'center',
                        marginTop: 24,
                        fontSize: 13,
                    }}
                >
                    {errorMessage}
                </Text>
            ) : history.length === 0 ? (
                <Text
                    style={{
                        color: t.textDim,
                        textAlign: 'center',
                        marginTop: 24,
                        fontSize: 14,
                    }}
                >
                    {translate('detail.history.empty')}
                </Text>
            ) : (
                <View style={{ gap: 8 }}>
                    {history.map((item, index) => (
                        <History
                            key={item.id}
                            item={item}
                            index={index}
                            machine={machine}
                            isBusy={deletingHistoryId === item.id}
                            onRequestDelete={onRequestDelete}
                        />
                    ))}
                    <PaginationControls
                        page={page}
                        totalPages={totalPages}
                        disabled={isLoading}
                        onChangePage={onChangePage}
                    />
                </View>
            )}
        </>
    )
}
