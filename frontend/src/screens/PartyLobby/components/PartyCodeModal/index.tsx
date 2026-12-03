import { AppModal } from '@/src/components/AppModal'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

export type PartyCodeModalProps = {
    visible: boolean
    code: string
    deepLink: string
    onClose: () => void
}

export function PartyCodeModal(props: PartyCodeModalProps) {
    const { visible, code, deepLink, onClose } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const [copied, setCopied] = useState(false)

    const handleCopy = async () => {
        await Clipboard.setStringAsync(code)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
    }

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                    textAlign: 'center',
                }}
            >
                {translate('party.codeModal.title')}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    textAlign: 'center',
                    marginTop: 4,
                    marginBottom: 16,
                }}
            >
                {translate('party.codeModal.subtitle')}
            </Text>

            <View
                style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#FFFFFF',
                    alignSelf: 'center',
                    padding: 16,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: t.border,
                    marginBottom: 14,
                }}
            >
                <QRCode value={deepLink || code} size={172} />
            </View>

            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 24,
                    fontWeight: '800',
                    letterSpacing: 4,
                    textAlign: 'center',
                    marginBottom: 14,
                    fontVariant: ['tabular-nums'],
                }}
            >
                {code}
            </Text>

            <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => void handleCopy()}
                style={{
                    backgroundColor: copied ? t.successBg : t.accent,
                    borderRadius: 10,
                    paddingVertical: 11,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                }}
            >
                <Ionicons
                    name={copied ? 'checkmark-circle' : 'copy-outline'}
                    size={18}
                    color={copied ? t.success : t.btnColor}
                />
                <Text
                    style={{
                        color: copied ? t.success : t.btnColor,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {translate(
                        copied
                            ? 'party.codeModal.copied'
                            : 'party.codeModal.copyAction',
                    )}
                </Text>
            </TouchableOpacity>
        </AppModal>
    )
}
