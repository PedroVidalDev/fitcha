import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ScrollView, Text, View } from 'react-native'
import { getFeaturedPlanCopy } from '../../helpers'
import { DashboardPanel } from '../DashboardPanel'
import { MachineProgressCard } from '../MachineProgressCard'
import { type HomeFeaturedPlanSectionProps } from './types'

export function HomeFeaturedPlanSection(props: HomeFeaturedPlanSectionProps) {
    const { summary, progressCardWidth } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const featuredPlanCopy = getFeaturedPlanCopy(
        summary.featuredPlanDay,
        translate,
    )

    return (
        <DashboardPanel>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                }}
            >
                {summary.featuredPlanDay
                    ? translate('home.featured.focusCount', {
                          count: summary.machineProgress.length,
                          pluralSuffix:
                              summary.machineProgress.length !== 1 ? 's' : '',
                      })
                    : translate('home.featured.noPlannedDays')}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                    marginTop: 4,
                }}
            >
                {featuredPlanCopy.subtitle}
            </Text>

            {summary.featuredPlanDay ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                        gap: 10,
                        paddingRight: 4,
                        marginTop: 14,
                    }}
                    snapToInterval={progressCardWidth + 10}
                    decelerationRate='fast'
                >
                    {summary.machineProgress.map((item) => (
                        <MachineProgressCard
                            key={item.machineId}
                            item={item}
                            width={progressCardWidth}
                        />
                    ))}
                </ScrollView>
            ) : (
                <View
                    style={{
                        backgroundColor: t.surface,
                        borderRadius: 10,
                        padding: 14,
                        marginTop: 14,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            lineHeight: 19,
                        }}
                    >
                        {translate('home.featured.emptyPanel')}
                    </Text>
                </View>
            )}
        </DashboardPanel>
    )
}
