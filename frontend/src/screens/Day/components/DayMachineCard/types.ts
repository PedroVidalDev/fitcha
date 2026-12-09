import { type DayMachine } from '../../types'

export type DayMachineCardProps = {
    item: DayMachine
    index: number
    showDragHandle?: boolean
    isDragged?: boolean
    onPress: () => void
    onDelete: () => void
}
