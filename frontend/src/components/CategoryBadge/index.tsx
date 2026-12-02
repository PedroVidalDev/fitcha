import { Text, View } from 'react-native'
import { getCategoryByKey } from '../../constants/categories'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { CategoryBadgeProps } from './types'

export function CategoryBadge(props: CategoryBadgeProps) {
    const { categoryKey, containerStyle } = props
    const { t } = useI18n()
    const { t: theme } = useTheme()

    const cat = getCategoryByKey(categoryKey)
    return (
        <View
            style={[
                {
                    backgroundColor:
                        theme.mode === 'light'
                            ? cat.color + '16'
                            : cat.color + '20',
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 6,
                    alignSelf: 'flex-start',
                },
                containerStyle,
            ]}
        >
            <Text
                style={{
                    color: cat.color,
                    fontSize: 11,
                    fontWeight: '600',
                }}
            >
                {t(cat.labelKey)}
            </Text>
        </View>
    )
}
