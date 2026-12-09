import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef } from 'react'
import { Animated, Platform, Pressable, Text } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { type DraggableMachinePillProps } from './types'

const LONG_PRESS_DRAG_MS = 550

export function DraggableMachinePill(props: DraggableMachinePillProps) {
    const {
        item,
        index,
        isCurrent,
        canDrag,
        isDragged,
        isAnyDragging,
        shiftOffset,
        onLayout,
        onPress,
        onDragStart,
        onDragMove,
        onDragEnd,
    } = props
    const { t } = useTheme()

    const dragX = useRef(new Animated.Value(0)).current
    const shiftX = useRef(new Animated.Value(0)).current
    const scaleAnim = useRef(new Animated.Value(1)).current
    const isDraggingRef = useRef(false)
    const suppressNextPressRef = useRef(false)

    const indexRef = useRef(index)
    const onDragStartRef = useRef(onDragStart)
    const onDragMoveRef = useRef(onDragMove)
    const onDragEndRef = useRef(onDragEnd)

    useEffect(() => {
        indexRef.current = index
    }, [index])

    useEffect(() => {
        onDragStartRef.current = onDragStart
        onDragMoveRef.current = onDragMove
        onDragEndRef.current = onDragEnd
    }, [onDragEnd, onDragMove, onDragStart])

    useEffect(() => {
        if (!isAnyDragging) {
            shiftX.stopAnimation()
            shiftX.setValue(0)
            return
        }

        if (isDragged) {
            shiftX.stopAnimation()
            shiftX.setValue(0)
            return
        }

        Animated.timing(shiftX, {
            toValue: shiftOffset,
            duration: 140,
            useNativeDriver: true,
        }).start()
    }, [isAnyDragging, isDragged, shiftOffset, shiftX])

    const panGesture = useMemo(
        () =>
            Gesture.Pan()
                .enabled(canDrag)
                .activateAfterLongPress(LONG_PRESS_DRAG_MS)
                .minDistance(99999)
                .runOnJS(true)
                .onStart(() => {
                    isDraggingRef.current = true
                    suppressNextPressRef.current = true
                    dragX.setValue(0)
                    void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Medium,
                    ).catch(() => {})
                    Animated.spring(scaleAnim, {
                        toValue: 1.06,
                        tension: 180,
                        friction: 14,
                        useNativeDriver: true,
                    }).start()
                    onDragStartRef.current(indexRef.current)
                })
                .onUpdate((event) => {
                    if (!isDraggingRef.current) return
                    dragX.setValue(event.translationX)
                    onDragMoveRef.current(indexRef.current, event.translationX)
                })
                .onFinalize(() => {
                    if (!isDraggingRef.current) return
                    isDraggingRef.current = false
                    dragX.setValue(0)
                    scaleAnim.setValue(1)
                    onDragEndRef.current(indexRef.current)
                    setTimeout(() => {
                        suppressNextPressRef.current = false
                    }, 60)
                }),
        [canDrag, dragX, scaleAnim],
    )

    const translateX = isDragged ? dragX : shiftX

    return (
        <GestureDetector gesture={panGesture}>
            <Animated.View
                onLayout={onLayout}
                style={{
                    zIndex: isDragged ? 100 : 1,
                    transform: [{ translateX }, { scale: scaleAnim }],
                    ...(isDragged
                        ? Platform.select({
                              ios: {
                                  shadowColor: t.shadow,
                                  shadowOffset: { width: 0, height: 6 },
                                  shadowOpacity: 0.22,
                                  shadowRadius: 10,
                              },
                              android: { elevation: 8 },
                          })
                        : null),
                }}
            >
                <Pressable
                    onPress={() => {
                        if (suppressNextPressRef.current) return
                        onPress()
                    }}
                    style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        opacity: pressed && !isDragged ? 0.78 : 1,
                        backgroundColor: isCurrent
                            ? t.accent
                            : item.isComplete
                              ? t.successBg
                              : t.surface,
                        borderWidth: isDragged ? 1.5 : 1,
                        borderColor: isDragged
                            ? t.accent
                            : isCurrent
                              ? t.accent
                              : item.isComplete
                                ? t.success + '55'
                                : t.border,
                        maxWidth: 180,
                    })}
                >
                    <Text
                        numberOfLines={1}
                        selectable={false}
                        style={{
                            color: isCurrent
                                ? t.btnColor
                                : item.isComplete
                                  ? t.success
                                  : t.textPrimary,
                            fontSize: 13,
                            fontWeight: '600',
                        }}
                    >
                        {index + 1}. {item.machine.name}
                    </Text>
                    {item.isComplete ? (
                        <Ionicons
                            name='checkmark-circle'
                            size={15}
                            color={isCurrent ? t.btnColor : t.success}
                        />
                    ) : null}
                </Pressable>
            </Animated.View>
        </GestureDetector>
    )
}
