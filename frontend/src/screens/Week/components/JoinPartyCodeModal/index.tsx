import { AppModal } from '@/src/components/AppModal'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Text,
    TextInput,
    TouchableOpacity,
} from 'react-native'

export type JoinPartyCodeModalProps = {
    visible: boolean
    isBusy: boolean
    errorMessage: string | null
    onClose: () => void
    onSubmit: (code: string) => void
}

export function JoinPartyCodeModal(props: JoinPartyCodeModalProps) {
    const { visible, isBusy, errorMessage, onClose, onSubmit } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const [code, setCode] = useState('')

    useEffect(() => {
        if (!visible) {
            setCode('')
        }
    }, [visible])

    const trimmed = code.trim()

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                }}
            >
                {translate('party.joinByCode.title')}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    marginTop: 4,
                    marginBottom: 14,
                    lineHeight: 18,
                }}
            >
                {translate('party.joinByCode.subtitle')}
            </Text>

            <TextInput
                value={code}
                onChangeText={setCode}
                autoCapitalize='characters'
                autoCorrect={false}
                placeholder={translate('party.joinByCode.placeholder')}
                placeholderTextColor={t.textDim}
                style={{
                    backgroundColor: t.surface,
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    color: t.textPrimary,
                    fontSize: 16,
                    fontWeight: '700',
                    letterSpacing: 2,
                    textAlign: 'center',
                }}
            />

            {errorMessage ? (
                <Text
                    style={{
                        color: t.danger,
                        fontSize: 13,
                        fontWeight: '600',
                        marginTop: 10,
                    }}
                >
                    {errorMessage}
                </Text>
            ) : null}

            <TouchableOpacity
                activeOpacity={0.82}
                disabled={isBusy || trimmed.length < 4}
                onPress={() => onSubmit(trimmed)}
                style={{
                    marginTop: 16,
                    backgroundColor: t.accent,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 8,
                    opacity: isBusy || trimmed.length < 4 ? 0.55 : 1,
                }}
            >
                {isBusy ? (
                    <ActivityIndicator size='small' color={t.btnColor} />
                ) : (
                    <>
                        <Ionicons
                            name='enter-outline'
                            size={18}
                            color={t.btnColor}
                        />
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.joinByCode.confirm')}
                        </Text>
                    </>
                )}
            </TouchableOpacity>
        </AppModal>
    )
}
