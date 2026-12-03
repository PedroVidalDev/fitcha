import { AppModal } from '@/src/components/AppModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { FriendAddedModalProps } from './types'

export function FriendAddedModal(props: FriendAddedModalProps) {
    const { friend, onClose, onViewProfile } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <AppModal visible={Boolean(friend)} onClose={onClose} compact>
            {friend ? (
                <View style={{ alignItems: 'center' }}>
                    <View
                        style={{
                            position: 'relative',
                            marginBottom: 14,
                        }}
                    >
                        <UserAvatar
                            name={friend.name}
                            avatar={friend.avatar}
                            size={68}
                            ringColor={t.success}
                            ringWidth={2}
                        />
                        <View
                            style={{
                                position: 'absolute',
                                right: -2,
                                bottom: -2,
                                width: 26,
                                height: 26,
                                borderRadius: 999,
                                backgroundColor: t.success,
                                borderWidth: 2.5,
                                borderColor: t.card,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='checkmark'
                                size={15}
                                color='#FFFFFF'
                            />
                        </View>
                    </View>

                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '800',
                            textAlign: 'center',
                            marginBottom: 6,
                        }}
                    >
                        {translate('friends.scanQr.addedTitle')}
                    </Text>

                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 14,
                            lineHeight: 20,
                            textAlign: 'center',
                            marginBottom: 22,
                        }}
                    >
                        {translate('friends.scanQr.addedSuccess', {
                            name: friend.name,
                        })}
                    </Text>

                    <View
                        style={{
                            flexDirection: 'row',
                            gap: 10,
                            width: '100%',
                        }}
                    >
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={onClose}
                            style={{
                                flex: 1,
                                paddingVertical: 12,
                                borderRadius: 10,
                                backgroundColor: t.surface,
                                borderWidth: 1,
                                borderColor: t.border,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 14,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('common.actions.close')}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={() => onViewProfile(friend)}
                            style={{
                                flex: 1.25,
                                paddingVertical: 12,
                                borderRadius: 10,
                                backgroundColor: t.accent,
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexDirection: 'row',
                                gap: 6,
                            }}
                        >
                            <Ionicons
                                name='person-outline'
                                size={16}
                                color={t.btnColor}
                            />
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.viewProfile')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : null}
        </AppModal>
    )
}
