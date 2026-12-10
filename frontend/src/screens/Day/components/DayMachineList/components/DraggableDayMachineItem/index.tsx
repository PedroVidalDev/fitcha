import * as Haptics from 'expo-haptics'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Animated, Platform } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { DayMachineCard } from '../../../DayMachineCard'
import { type DraggableDayMachineItemProps } from './types'

const LONG_PRESS_DRAG_MS = 550
const USE_NATIVE_DRIVER = Platform.OS !== 'web'

export function DraggableDayMachineItem(props: DraggableDayMachineItemProps) {
    const {
        item,
        index,
        canDrag,
        isDragged,
        isAnyDragging,
        dragOffsetAnim,
        shiftOffset,
        onLayout,
        onPress,
        onDelete,
        onDragStart,
        onDragMove,
        onDragEnd,
    } = props

    const shiftY = useRef(new Animated.Value(0)).current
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

    useLayoutEffect(() => {
        if (!isAnyDragging || isDragged) {
            shiftY.stopAnimation()
            shiftY.setValue(0)
            if (!isDragged) {
                scaleAnim.stopAnimation()
                scaleAnim.setValue(1)
            }
            return
        }

        Animated.timing(shiftY, {
            toValue: shiftOffset,
            duration: 140,
            useNativeDriver: USE_NATIVE_DRIVER,
        }).start()
    }, [isAnyDragging, isDragged, scaleAnim, shiftOffset, shiftY])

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
                    void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Medium,
                    ).catch(() => {})
                    Animated.spring(scaleAnim, {
                        toValue: 1.02,
                        tension: 180,
                        friction: 14,
                        useNativeDriver: USE_NATIVE_DRIVER,
                    }).start()
                    onDragStartRef.current(indexRef.current)
                })
                .onUpdate((event) => {
                    if (!isDraggingRef.current) return
                    onDragMoveRef.current(indexRef.current, event.translationY)
                })
                .onFinalize(() => {
                    if (!isDraggingRef.current) return
                    isDraggingRef.current = false
                    scaleAnim.stopAnimation()
                    scaleAnim.setValue(1)
                    onDragEndRef.current(indexRef.current)
                    setTimeout(() => {
                        suppressNextPressRef.current = false
                    }, 60)
                }),
        [canDrag, scaleAnim],
    )

    const animatedStyle = isAnyDragging
        ? {
              zIndex: isDragged ? 100 : 1,
              transform: [
                  { translateY: isDragged ? dragOffsetAnim : shiftY },
                  { scale: isDragged ? scaleAnim : 1 },
              ],
          }
        : {
              zIndex: 0,
              transform: [{ translateY: 0 }, { scale: 1 }],
          }

    return (
        <GestureDetector gesture={panGesture}>
            <Animated.View onLayout={onLayout} style={animatedStyle}>
                <DayMachineCard
                    item={item}
                    index={index}
                    showDragHandle={canDrag}
                    isDragged={isDragged}
                    onPress={() => {
                        if (suppressNextPressRef.current) return
                        onPress()
                    }}
                    onDelete={() => {
                        if (suppressNextPressRef.current) return
                        onDelete()
                    }}
                />
            </Animated.View>
        </GestureDetector>
    )
}
