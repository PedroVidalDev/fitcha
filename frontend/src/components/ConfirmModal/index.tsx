import { Text, TouchableOpacity, View } from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { AppModal } from '../AppModal'
import { ConfirmModalProps } from './types'

export const ConfirmModal = (props: ConfirmModalProps) => {
    const {
        visible,
        title,
        message,
        confirmLabel,
        cancelLabel,
        hideCancel = false,
        isBusy = false,
        confirmVariant = 'danger',
        onClose,
        onConfirm,
    } = props

    const { t } = useTheme()
    const { t: translate } = useI18n()
    const resolvedConfirmLabel =
        confirmLabel ?? translate('common.actions.confirm')
    const resolvedCancelLabel =
        cancelLabel ?? translate('common.actions.cancel')

    return (
        <AppModal
            visible={visible}
            onClose={isBusy ? () => undefined : onClose}
            overlayPadding={24}
            compact
        >
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 18,
                    fontWeight: '700',
                    marginBottom: 8,
                }}
            >
                {title}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 14,
                    lineHeight: 20,
                    marginBottom: 22,
                }}
            >
                {message}
            </Text>
            <View
                style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    gap: 10,
                }}
            >
                {!hideCancel && (
                    <TouchableOpacity
                        onPress={onClose}
                        disabled={isBusy}
                        style={{
                            paddingHorizontal: 16,
                            paddingVertical: 11,
                            borderRadius: 10,
                            backgroundColor: t.surface,
                            justifyContent: 'center',
                        }}
                    >
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 14,
                                fontWeight: '600',
                                opacity: isBusy ? 0.5 : 1,
                            }}
                        >
                            {resolvedCancelLabel}
                        </Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity
                    onPress={onConfirm}
                    activeOpacity={0.8}
                    disabled={isBusy}
                    style={{
                        backgroundColor:
                            confirmVariant === 'accent' ? t.accent : t.danger,
                        paddingHorizontal: 20,
                        paddingVertical: 11,
                        borderRadius: 10,
                        opacity: isBusy ? 0.75 : 1,
                    }}
                >
                    <Text
                        style={{
                            color: '#FFFFFF',
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {resolvedConfirmLabel}
                    </Text>
                </TouchableOpacity>
            </View>
        </AppModal>
    )
}
