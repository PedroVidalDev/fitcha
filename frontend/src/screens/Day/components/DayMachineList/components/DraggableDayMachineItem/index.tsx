import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef } from 'react'
import { Animated } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { DayMachineCard } from '../../../DayMachineCard'
import { type DraggableDayMachineItemProps } from './types'

const LONG_PRESS_DRAG_MS = 550

export function DraggableDayMachineItem(props: DraggableDayMachineItemProps) {
    const {
        item,
        index,
        canDrag,
        isDragged,
        isAnyDragging,
        shiftOffset,
        onLayout,
        onPress,
        onDelete,
        onDragStart,
        onDragMove,
        onDragEnd,
    } = props

    const dragY = useRef(new Animated.Value(0)).current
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

    useEffect(() => {
        if (!isAnyDragging) {
            shiftY.stopAnimation()
            shiftY.setValue(0)
            return
        }

        if (isDragged) {
            shiftY.stopAnimation()
            shiftY.setValue(0)
            return
        }

        Animated.timing(shiftY, {
            toValue: shiftOffset,
            duration: 140,
            useNativeDriver: true,
        }).start()
    }, [isAnyDragging, isDragged, shiftOffset, shiftY])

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
                    dragY.setValue(0)
                    void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Medium,
                    ).catch(() => {})
                    Animated.spring(scaleAnim, {
                        toValue: 1.02,
                        tension: 180,
                        friction: 14,
                        useNativeDriver: true,
                    }).start()
                    onDragStartRef.current(indexRef.current)
                })
                .onUpdate((event) => {
                    if (!isDraggingRef.current) return
                    dragY.setValue(event.translationY)
                    onDragMoveRef.current(indexRef.current, event.translationY)
                })
                .onFinalize(() => {
                    if (!isDraggingRef.current) return
                    isDraggingRef.current = false
                    dragY.setValue(0)
                    scaleAnim.setValue(1)
                    onDragEndRef.current(indexRef.current)
                    setTimeout(() => {
                        suppressNextPressRef.current = false
                    }, 60)
                }),
        [canDrag, dragY, scaleAnim],
    )

    const translateY = isDragged ? dragY : shiftY

    return (
        <GestureDetector gesture={panGesture}>
            <Animated.View
                onLayout={onLayout}
                style={{
                    zIndex: isDragged ? 100 : 1,
                    transform: [{ translateY }, { scale: scaleAnim }],
                }}
            >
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
