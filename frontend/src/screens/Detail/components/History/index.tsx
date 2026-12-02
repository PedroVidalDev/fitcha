import { AnimatedCard } from '@/src/components/AnimatedCard'
import { HoldToActionCard } from '@/src/components/HoldToActionCard'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { formatSetSequence } from '@/src/utils/workoutRecords'
import { Text, View } from 'react-native'
import { HistoryProps } from './types'

export const History = (props: HistoryProps) => {
    const { item, index, machine, isBusy = false, onRequestDelete } = props

    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <AnimatedCard key={item.id} index={index}>
            <HoldToActionCard
                disabled={isBusy}
                accessibilityLabel={translate(
                    'detail.history.deleteAccessibilityLabel',
                    { date: item.label },
                )}
                accessibilityHint={translate('detail.history.holdHint')}
                onComplete={() => onRequestDelete(item)}
            >
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 12,
                        paddingHorizontal: 14,
                        paddingVertical: 13,
                        borderWidth: 1,
                        borderColor: t.border,
                        opacity: isBusy ? 0.55 : 1,
                        gap: 6,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 12,
                            fontWeight: '600',
                        }}
                    >
                        {item.label}
                    </Text>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {formatSetSequence(item.sets, '  ·  ', machine)}
                    </Text>
                </View>
            </HoldToActionCard>
        </AnimatedCard>
    )
}
