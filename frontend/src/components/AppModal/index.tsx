import { useEffect, useRef } from 'react'
import {
    Animated,
    Modal,
    Platform,
    View,
    useWindowDimensions,
} from 'react-native'
import { useTheme } from '../../contexts/ThemeContext'
import { AppModalProps } from './types'

export function AppModal(props: AppModalProps) {
    const {
        visible,
        onClose,
        children,
        contentStyle,
        overlayPadding = 20,
        compact = false,
    } = props

    const scale = useRef(new Animated.Value(0.94)).current
    const fade = useRef(new Animated.Value(0)).current
    const { t } = useTheme()
    const { height: viewportHeight } = useWindowDimensions()
    const modalMinHeight = Math.min(
        viewportHeight * 0.5,
        viewportHeight - overlayPadding * 2,
    )

    useEffect(() => {
        if (visible) {
            Animated.parallel([
                Animated.spring(scale, {
                    toValue: 1,
                    tension: 70,
                    friction: 9,
                    useNativeDriver: true,
                }),
                Animated.timing(fade, {
                    toValue: 1,
                    duration: 180,
                    useNativeDriver: true,
                }),
            ]).start()
        } else {
            scale.setValue(0.94)
            fade.setValue(0)
        }
    }, [fade, scale, visible])

    return (
        <Modal
            visible={visible}
            transparent
            animationType='none'
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <Animated.View
                style={{
                    flex: 1,
                    backgroundColor: t.overlay,
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: overlayPadding,
                    opacity: fade,
                }}
            >
                <Animated.View
                    style={{
                        transform: [{ scale }],
                        width: '100%',
                        maxWidth: 440,
                    }}
                >
                    <View
                        style={[
                            {
                                width: '100%',
                                ...(compact
                                    ? {
                                          maxHeight:
                                              viewportHeight -
                                              overlayPadding * 2,
                                      }
                                    : {
                                          minHeight: modalMinHeight,
                                          maxHeight: '82%',
                                      }),
                                backgroundColor: t.card,
                                borderRadius: 16,
                                padding: 22,
                                borderWidth: 1,
                                borderColor: t.border,
                                overflow: 'hidden',
                                ...Platform.select({
                                    ios: {
                                        shadowColor: t.shadow,
                                        shadowOffset: { width: 0, height: 10 },
                                        shadowOpacity: 0.16,
                                        shadowRadius: 24,
                                    },
                                    android: { elevation: 12 },
                                }),
                            },
                            contentStyle,
                        ]}
                    >
                        {children}
                    </View>
                </Animated.View>
            </Animated.View>
        </Modal>
    )
}
