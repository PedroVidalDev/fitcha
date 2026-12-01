import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import {
    Modal,
    Pressable,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import { type ExerciseImageGalleryModalProps } from './types'

export function ExerciseImageGalleryModal(
    props: ExerciseImageGalleryModalProps,
) {
    const { visible, title, images, initialIndex = 0, onClose } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { width: viewportWidth, height: viewportHeight } =
        useWindowDimensions()
    const [activeIndex, setActiveIndex] = useState(0)

    useEffect(() => {
        if (!visible) return
        const boundedIndex = Math.min(
            Math.max(initialIndex, 0),
            Math.max(images.length - 1, 0),
        )
        setActiveIndex(boundedIndex)
    }, [images.length, initialIndex, visible])

    if (!visible || images.length === 0) {
        return null
    }

    const safeIndex = Math.min(activeIndex, images.length - 1)
    const activeUri = images[safeIndex]
    const hasMultiple = images.length > 1
    const canGoPrev = safeIndex > 0
    const canGoNext = safeIndex < images.length - 1

    const cardWidth = Math.min(viewportWidth - 32, 640)
    const imageHeight = Math.max(
        Math.min(Math.round(viewportHeight * 0.56), 460),
        220,
    )

    const handlePrev = () => {
        if (!canGoPrev) return
        setActiveIndex((prev) => Math.max(prev - 1, 0))
    }

    const handleNext = () => {
        if (!canGoNext) return
        setActiveIndex((prev) => Math.min(prev + 1, images.length - 1))
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType='fade'
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <View
                style={{
                    flex: 1,
                    backgroundColor: 'rgba(0, 0, 0, 0.88)',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: 16,
                }}
            >
                <Pressable
                    onPress={onClose}
                    style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        left: 0,
                    }}
                />

                <View
                    style={{
                        width: cardWidth,
                        backgroundColor: t.card,
                        borderRadius: 18,
                        borderWidth: 1,
                        borderColor: t.border,
                        overflow: 'hidden',
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 12,
                            paddingHorizontal: 16,
                            paddingVertical: 14,
                            borderBottomWidth: 1,
                            borderBottomColor: t.border,
                        }}
                    >
                        <View style={{ flex: 1 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 16,
                                    fontWeight: '700',
                                }}
                            >
                                {title}
                            </Text>
                            {hasMultiple ? (
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 12,
                                        fontWeight: '600',
                                        marginTop: 2,
                                    }}
                                >
                                    {safeIndex + 1} / {images.length}
                                </Text>
                            ) : null}
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={onClose}
                            hitSlop={8}
                            accessibilityRole='button'
                            accessibilityLabel={translate('imageGallery.close')}
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: 10,
                                backgroundColor: t.surface,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='close'
                                size={19}
                                color={t.textPrimary}
                            />
                        </TouchableOpacity>
                    </View>

                    <View
                        style={{
                            width: '100%',
                            height: imageHeight,
                            backgroundColor: '#0B0B0D',
                            justifyContent: 'center',
                            alignItems: 'center',
                            position: 'relative',
                        }}
                    >
                        <MachineImage
                            uri={activeUri}
                            priority='high'
                            contentFit='contain'
                            style={{
                                width: '100%',
                                height: '100%',
                            }}
                        />

                        {hasMultiple ? (
                            <>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    disabled={!canGoPrev}
                                    onPress={handlePrev}
                                    hitSlop={8}
                                    accessibilityRole='button'
                                    accessibilityLabel={translate(
                                        'imageGallery.previous',
                                    )}
                                    style={{
                                        position: 'absolute',
                                        left: 12,
                                        width: 40,
                                        height: 40,
                                        borderRadius: 20,
                                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        opacity: canGoPrev ? 1 : 0.3,
                                    }}
                                >
                                    <Ionicons
                                        name='chevron-back'
                                        size={22}
                                        color='#FFFFFF'
                                    />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    disabled={!canGoNext}
                                    onPress={handleNext}
                                    hitSlop={8}
                                    accessibilityRole='button'
                                    accessibilityLabel={translate(
                                        'imageGallery.next',
                                    )}
                                    style={{
                                        position: 'absolute',
                                        right: 12,
                                        width: 40,
                                        height: 40,
                                        borderRadius: 20,
                                        backgroundColor: 'rgba(0, 0, 0, 0.65)',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        opacity: canGoNext ? 1 : 0.3,
                                    }}
                                >
                                    <Ionicons
                                        name='chevron-forward'
                                        size={22}
                                        color='#FFFFFF'
                                    />
                                </TouchableOpacity>
                            </>
                        ) : null}
                    </View>

                    {hasMultiple ? (
                        <View
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 12,
                                borderTopWidth: 1,
                                borderTopColor: t.border,
                                backgroundColor: t.card,
                            }}
                        >
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{
                                    gap: 10,
                                    alignItems: 'center',
                                }}
                            >
                                {images.map((uri, index) => {
                                    const isSelected = index === safeIndex
                                    return (
                                        <TouchableOpacity
                                            key={`${index}-${uri}`}
                                            activeOpacity={0.8}
                                            onPress={() =>
                                                setActiveIndex(index)
                                            }
                                            style={{
                                                width: 58,
                                                height: 58,
                                                borderRadius: 10,
                                                overflow: 'hidden',
                                                borderWidth: 2,
                                                borderColor: isSelected
                                                    ? t.accent
                                                    : t.border,
                                                opacity: isSelected ? 1 : 0.68,
                                            }}
                                        >
                                            <MachineImage
                                                uri={uri}
                                                style={{
                                                    width: '100%',
                                                    height: '100%',
                                                }}
                                            />
                                        </TouchableOpacity>
                                    )
                                })}
                            </ScrollView>
                        </View>
                    ) : null}
                </View>
            </View>
        </Modal>
    )
}
