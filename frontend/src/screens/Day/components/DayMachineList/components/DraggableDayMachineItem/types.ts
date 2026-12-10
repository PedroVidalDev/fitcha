import { type Animated, type LayoutChangeEvent } from 'react-native'
import { type DayMachine } from '../../../../types'

export type DraggableDayMachineItemProps = {
    item: DayMachine
    index: number
    canDrag: boolean
    isDragged: boolean
    isAnyDragging: boolean
    dragOffsetAnim: Animated.Value
    shiftOffset: number
    onLayout: (event: LayoutChangeEvent) => void
    onPress: () => void
    onDelete: () => void
    onDragStart: (index: number) => void
    onDragMove: (index: number, translationY: number) => void
    onDragEnd: (index: number) => void
}
