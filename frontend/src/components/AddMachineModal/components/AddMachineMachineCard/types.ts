import { type AddMachineOption } from '../../types'

export type AddMachineMachineCardProps = {
    machine: AddMachineOption
    isSelected: boolean
    onPress: () => void
    onOpenInstructions?: (machine: AddMachineOption) => void
}
