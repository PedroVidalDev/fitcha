import { AppModal } from '@/src/components/AppModal'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { type AvatarActionsModalProps } from './types'

export function AvatarActionsModal(props: AvatarActionsModalProps) {
    const {
        visible,
        hasAvatar,
        isBusy,
        onClose,
        onTakePhoto,
        onPickFromGallery,
        onRemovePhoto,
    } = props

    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 18,
                    fontWeight: '700',
                    marginBottom: 4,
                }}
            >
                {translate(
                    hasAvatar
                        ? 'profile.avatar.changeTitle'
                        : 'profile.avatar.addTitle',
                )}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                    marginBottom: 16,
                }}
            >
                {translate('profile.avatar.description')}
            </Text>

            <View style={{ gap: 10 }}>
                {Platform.OS !== 'web' ? (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={isBusy}
                        onPress={onTakePhoto}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 10,
                            paddingVertical: 13,
                            paddingHorizontal: 16,
                            borderRadius: 12,
                            backgroundColor: t.accent,
                        }}
                    >
                        <Ionicons
                            name='camera-outline'
                            size={18}
                            color={t.btnColor}
                        />
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 15,
                                fontWeight: '700',
                            }}
                        >
                            {translate('detail.photo.useCamera')}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    activeOpacity={0.8}
                    disabled={isBusy}
                    onPress={onPickFromGallery}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10,
                        paddingVertical: 13,
                        paddingHorizontal: 16,
                        borderRadius: 12,
                        backgroundColor:
                            Platform.OS === 'web' ? t.accent : t.surface,
                        borderWidth: Platform.OS === 'web' ? 0 : 1,
                        borderColor: t.border,
                    }}
                >
                    <Ionicons
                        name='images-outline'
                        size={18}
                        color={
                            Platform.OS === 'web' ? t.btnColor : t.textPrimary
                        }
                    />
                    <Text
                        style={{
                            color:
                                Platform.OS === 'web'
                                    ? t.btnColor
                                    : t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {translate('detail.photo.chooseGallery')}
                    </Text>
                </TouchableOpacity>

                {hasAvatar ? (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={isBusy}
                        onPress={onRemovePhoto}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 10,
                            paddingVertical: 13,
                            paddingHorizontal: 16,
                            borderRadius: 12,
                            backgroundColor: t.dangerBg,
                            borderWidth: 1,
                            borderColor: t.danger + '35',
                        }}
                    >
                        <Ionicons
                            name='trash-outline'
                            size={18}
                            color={t.danger}
                        />
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 15,
                                fontWeight: '700',
                            }}
                        >
                            {translate('profile.avatar.removeAction')}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={isBusy}
                    onPress={onClose}
                    style={{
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
                        {translate('common.actions.cancel')}
                    </Text>
                </TouchableOpacity>
            </View>
        </AppModal>
    )
}
