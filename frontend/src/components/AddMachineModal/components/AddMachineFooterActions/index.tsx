import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, TouchableOpacity, View } from 'react-native'
import { type AddMachineFooterActionsProps } from './types'

export function AddMachineFooterActions(props: AddMachineFooterActionsProps) {
    const {
        canAdd,
        onClose,
        onAdd,
        actionLabelKey = 'common.actions.add',
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: 10,
                marginTop: 12,
                paddingTop: 14,
                borderTopWidth: 1,
                borderTopColor: t.border,
            }}
        >
            <TouchableOpacity
                onPress={onClose}
                style={{
                    paddingHorizontal: 16,
                    paddingVertical: 11,
                    borderRadius: 10,
                    backgroundColor: t.surface,
                }}
            >
                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 14,
                        fontWeight: '600',
                    }}
                >
                    {translate('common.actions.cancel')}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={onAdd}
                activeOpacity={0.82}
                disabled={!canAdd}
                style={{
                    backgroundColor: t.accent,
                    paddingHorizontal: 20,
                    paddingVertical: 11,
                    borderRadius: 10,
                    opacity: canAdd ? 1 : 0.45,
                }}
            >
                <Text
                    style={{
                        color: t.btnColor,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {translate(actionLabelKey)}
                </Text>
            </TouchableOpacity>
        </View>
    )
}
