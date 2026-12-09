import { type DayMachine } from '../../types'

export type DayMachineListProps = {
    machines: DayMachine[]
    onPressMachine: (machineId: string) => void
    onDeleteMachine: (machine: DayMachine) => void
    onReorderMachines: (fromIndex: number, toIndex: number) => void
}
