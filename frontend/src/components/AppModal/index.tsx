import { useKeyboardHeight } from '@/src/hooks/useKeyboardHeight'
import { useEffect, useRef } from 'react'
import {
    Animated,
    Modal,
    Platform,
    View,
    useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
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
    const insets = useSafeAreaInsets()
    const keyboardHeight = useKeyboardHeight()
    const isKeyboardOpen = keyboardHeight > 0

    const topPadding = isKeyboardOpen
        ? Math.max(overlayPadding, insets.top + 8)
        : overlayPadding
    const bottomPadding = isKeyboardOpen
        ? overlayPadding + keyboardHeight
        : overlayPadding
    const maxModalHeight = Math.max(
        viewportHeight - topPadding - bottomPadding,
        200,
    )
    const defaultMaxHeight = compact
        ? maxModalHeight
        : Math.min(
              Math.round(
                  (viewportHeight - keyboardHeight) *
                      (isKeyboardOpen ? 0.94 : 0.86),
              ),
              maxModalHeight,
          )
    const modalMinHeight = Math.min(
        Math.round((viewportHeight - keyboardHeight) * 0.45),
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
                    paddingHorizontal: overlayPadding,
                    paddingTop: topPadding,
                    paddingBottom: bottomPadding,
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
                            { maxHeight: maxModalHeight },
                        ]}
                    >
                        {children}
                    </View>
                </Animated.View>
            </Animated.View>
        </Modal>
    )
}
