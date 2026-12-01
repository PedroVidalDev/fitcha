import { MACHINE_CATEGORIES } from '@/src/constants/categories'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ScrollView, Text, View } from 'react-native'
import { AddMachineCategoryChip } from './components/AddMachineCategoryChip'
import { type AddMachineCategoryFiltersProps } from './types'

export function AddMachineCategoryFilters(
    props: AddMachineCategoryFiltersProps,
) {
    const { categoryFilter, onSelectFilter } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View style={{ marginBottom: 14 }}>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 12,
                    fontWeight: '600',
                    marginBottom: 8,
                }}
            >
                {translate('addMachine.categoryLabel')}
            </Text>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                    gap: 8,
                    paddingRight: 8,
                }}
            >
                <AddMachineCategoryChip
                    label={translate('addMachine.allCategories')}
                    active={categoryFilter === 'all'}
                    activeColor={t.accent}
                    onPress={() => onSelectFilter('all')}
                />

                {MACHINE_CATEGORIES.map((category) => (
                    <AddMachineCategoryChip
                        key={category.key}
                        label={translate(category.labelKey)}
                        active={categoryFilter === category.key}
                        activeColor={category.color}
                        onPress={() => onSelectFilter(category.key)}
                    />
                ))}
            </ScrollView>
        </View>
    )
}
