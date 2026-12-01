import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text } from 'react-native'
import { type AddMachineModalHeaderProps } from './types'

export function AddMachineModalHeader(props: AddMachineModalHeaderProps) {
    const { titleKey = 'addMachine.title' } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <Text
            style={{
                color: t.textPrimary,
                fontSize: 18,
                fontWeight: '700',
                marginBottom: 14,
            }}
        >
            {translate(titleKey)}
        </Text>
    )
}
