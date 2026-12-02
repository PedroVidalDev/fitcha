import { AppModal } from '@/src/components/AppModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useAuth } from '@/src/contexts/AuthContext'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { type MyQrCodeModalProps } from './types'

export function MyQrCodeModal(props: MyQrCodeModalProps) {
    const { visible, qr, isLoading, errorMessage, onClose, onRetry } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user } = useAuth()
    const { width } = useWindowDimensions()

    const [copied, setCopied] = useState(false)

    useEffect(() => {
        if (!visible) {
            setCopied(false)
        }
    }, [visible])

    const handleCopyCode = async () => {
        if (!qr?.code) return
        await Clipboard.setStringAsync(qr.code)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    const qrSize = Math.min(220, Math.max(170, width - 140))
    const displayName = qr?.name ?? user?.name ?? ''
    const displayAvatar = qr?.avatar || user?.avatar

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <View style={{ alignItems: 'center', gap: 14 }}>
                <View style={{ alignItems: 'center', gap: 4 }}>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                        }}
                    >
                        {translate('friends.myQr.title')}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            textAlign: 'center',
                            lineHeight: 19,
                        }}
                    >
                        {translate('friends.myQr.subtitle')}
                    </Text>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        backgroundColor: t.surface,
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: t.border,
                    }}
                >
                    <UserAvatar
                        name={displayName}
                        avatar={displayAvatar}
                        size={28}
                    />
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textPrimary,
                            fontSize: 14,
                            fontWeight: '700',
                            maxWidth: 200,
                        }}
                    >
                        {displayName}
                    </Text>
                </View>

                {isLoading ? (
                    <View
                        style={{
                            width: qrSize + 32,
                            height: qrSize + 32,
                            borderRadius: 16,
                            backgroundColor: t.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <ActivityIndicator size='large' color={t.accent} />
                    </View>
                ) : errorMessage ? (
                    <View
                        style={{
                            width: '100%',
                            backgroundColor: t.dangerBg,
                            borderRadius: 12,
                            padding: 14,
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 13,
                                textAlign: 'center',
                            }}
                        >
                            {errorMessage}
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={onRetry}
                            style={{
                                backgroundColor: t.accent,
                                paddingHorizontal: 16,
                                paddingVertical: 8,
                                borderRadius: 10,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('common.actions.tryAgain')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : qr?.payload ? (
                    <View
                        style={{
                            padding: 16,
                            borderRadius: 16,
                            backgroundColor: '#FFFFFF',
                            borderWidth: 1,
                            borderColor: t.border,
                        }}
                    >
                        <QRCode
                            value={qr.payload}
                            size={qrSize}
                            color='#111111'
                            backgroundColor='#FFFFFF'
                        />
                    </View>
                ) : null}

                {qr?.code ? (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => void handleCopyCode()}
                        style={{
                            width: '100%',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            paddingVertical: 12,
                            borderRadius: 12,
                            backgroundColor: copied ? t.successBg : t.surface,
                            borderWidth: 1,
                            borderColor: copied ? t.success + '55' : t.border,
                        }}
                    >
                        <Ionicons
                            name={copied ? 'checkmark-circle' : 'copy-outline'}
                            size={18}
                            color={copied ? t.success : t.textPrimary}
                        />
                        <Text
                            style={{
                                color: copied ? t.success : t.textPrimary,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {translate(
                                copied
                                    ? 'friends.myQr.copied'
                                    : 'friends.myQr.copyCode',
                            )}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={onClose}
                    style={{
                        width: '100%',
                        paddingVertical: 10,
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 14,
                            fontWeight: '600',
                        }}
                    >
                        {translate('common.actions.close')}
                    </Text>
                </TouchableOpacity>
            </View>
        </AppModal>
    )
}
