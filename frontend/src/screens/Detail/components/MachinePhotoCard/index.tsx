import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { MachinePhotoCardProps } from './types'

export function MachinePhotoCard(props: MachinePhotoCardProps) {
    const { photo, onPress } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <TouchableOpacity
            activeOpacity={0.82}
            onPress={onPress}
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
            }}
        >
            {photo ? (
                <MachineImage
                    uri={photo}
                    priority='high'
                    style={{ width: '100%', height: '100%' }}
                />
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
