import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { type FriendsActionBarProps } from './types'

export function FriendsActionBar(props: FriendsActionBarProps) {
    const { onOpenMyQr, onOpenScanQr } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={onOpenMyQr}
                style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 13,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    backgroundColor: t.card,
                    borderWidth: 1,
                    borderColor: t.border,
                }}
            >
                <Ionicons name='qr-code-outline' size={19} color={t.accent} />
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.textPrimary,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {translate('friends.actions.myQr')}
                </Text>
            </TouchableOpacity>

            <TouchableOpacity
                activeOpacity={0.82}
                onPress={onOpenScanQr}
                style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingVertical: 13,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    backgroundColor: t.accent,
                }}
            >
                <Ionicons name='scan-outline' size={19} color={t.btnColor} />
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.btnColor,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {translate('friends.actions.scanQr')}
                </Text>
            </TouchableOpacity>
        </View>
    )
}
