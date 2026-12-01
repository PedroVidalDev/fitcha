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
    const maxModalHeight = Math.max(viewportHeight - overlayPadding * 2, 240)
    const defaultMaxHeight = compact
        ? maxModalHeight
        : Math.min(Math.round(viewportHeight * 0.86), maxModalHeight)
    const modalMinHeight = Math.min(
        Math.round(viewportHeight * 0.45),
        defaultMaxHeight,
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
                        maxHeight: maxModalHeight,
                    }}
                >
                    <View
                        style={[
                            {
                                width: '100%',
                                ...(compact
                                    ? {
                                          maxHeight: maxModalHeight,
                                      }
                                    : {
                                          minHeight: modalMinHeight,
                                          maxHeight: defaultMaxHeight,
                                      }),
                                backgroundColor: t.card,
                                borderRadius: 16,
                                padding: 20,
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
