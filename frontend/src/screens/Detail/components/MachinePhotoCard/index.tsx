import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { MachinePhotoCardProps } from './types'

export function MachinePhotoCard(props: MachinePhotoCardProps) {
    const {
        photo,
        imageCount = photo ? 1 : 0,
        machineName,
        onPress,
        onEditPhoto,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <TouchableOpacity
            activeOpacity={0.82}
            onPress={onPress}
            accessibilityRole='button'
            accessibilityLabel={
                photo && machineName
                    ? translate('imageGallery.expandAccessibility', {
                          name: machineName,
                      })
                    : translate('detail.photo.add')
            }
            style={{
                width: '100%',
                height: photo ? 196 : 110,
                borderRadius: 14,
                marginBottom: 16,
                backgroundColor: t.card,
                borderWidth: 1,
                borderColor: t.border,
                overflow: 'hidden',
                justifyContent: 'center',
                alignItems: 'center',
                position: 'relative',
            }}
        >
            {photo ? (
                <>
                    <MachineImage
                        uri={photo}
                        priority='high'
                        style={{ width: '100%', height: '100%' }}
                    />
                    {onEditPhoto ? (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={(event) => {
                                event.stopPropagation?.()
                                onEditPhoto()
                            }}
                            hitSlop={8}
                            accessibilityRole='button'
                            accessibilityLabel={translate(
                                'imageGallery.editPhoto',
                            )}
                            style={{
                                position: 'absolute',
                                top: 10,
                                right: 10,
                                width: 34,
                                height: 34,
                                borderRadius: 10,
                                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='camera-outline'
                                size={17}
                                color='#FFFFFF'
                            />
                        </TouchableOpacity>
                    ) : null}
                    <View
                        style={{
                            position: 'absolute',
                            right: 10,
                            bottom: 10,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 9,
                            paddingVertical: 5,
                            borderRadius: 999,
                            backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        }}
                    >
                        <Ionicons
                            name='expand-outline'
                            size={13}
                            color='#FFFFFF'
                        />
                        {imageCount > 1 ? (
                            <Text
                                style={{
                                    color: '#FFFFFF',
                                    fontSize: 11,
                                    fontWeight: '700',
                                }}
                            >
                                1/{imageCount}
                            </Text>
                        ) : null}
                    </View>
                </>
            ) : (
                <View style={{ alignItems: 'center', gap: 6 }}>
                    <View
                        style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            backgroundColor: t.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='camera-outline'
                            size={20}
                            color={t.accent}
                        />
                    </View>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            fontWeight: '600',
                        }}
                    >
                        {translate('detail.photo.add')}
                    </Text>
                </View>
            )}
        </TouchableOpacity>
    )
}
