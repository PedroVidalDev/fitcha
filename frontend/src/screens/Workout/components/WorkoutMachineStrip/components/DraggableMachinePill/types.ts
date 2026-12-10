import { type Animated, type LayoutChangeEvent } from 'react-native'
import { type WorkoutExerciseItem } from '../../../../types'

export type DraggableMachinePillProps = {
    item: WorkoutExerciseItem
    index: number
    isCurrent: boolean
    canDrag: boolean
    isDragged: boolean
    isAnyDragging: boolean
    dragOffsetAnim: Animated.Value
    shiftOffset: number
    onLayout: (event: LayoutChangeEvent) => void
    onPress: () => void
    onDragStart: (index: number) => void
    onDragMove: (index: number, translationX: number) => void
    onDragEnd: (index: number) => void
}
