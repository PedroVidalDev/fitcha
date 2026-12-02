import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, TouchableOpacity } from 'react-native'
import { type AddMachineCategoryChipProps } from './types'

export function AddMachineCategoryChip(props: AddMachineCategoryChipProps) {
    const { label, active, activeColor, onPress } = props
    const { t } = useTheme()

    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.75}
            style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: active ? activeColor : t.surface,
                borderWidth: 1,
                borderColor: active ? activeColor : t.border,
            }}
        >
            <Text
                numberOfLines={1}
                style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : t.textPrimary,
                }}
            >
                {label}
            </Text>
        </TouchableOpacity>
    )
}
