import { useCallback, useEffect, useState } from 'react'
import { AppData } from '../dtos/AppData'
import { HistorySet } from '../dtos/HistoryEntry'
import { Machine } from '../dtos/Machine'
import { WorkoutPlan } from '../dtos/WorkoutPlan'
import { getCachedWorkoutData, loadWorkoutData } from '../services/workoutData'

type MachineWithHistory = Machine & {
    lastWeight: number | null
    lastSets: HistorySet[] | null
    recordSets: HistorySet[] | null
}

export function useWorkoutMachines(workoutId: number) {
    const [workout, setWorkout] = useState<WorkoutPlan | null>(null)
    const [machines, setMachines] = useState<MachineWithHistory[]>([])
    const [isLoading, setIsLoading] = useState(true)

    const setMachinesFromData = useCallback(
        (data: AppData) => {
            const currentWorkout = data.workouts[String(workoutId)] ?? null
            setWorkout(currentWorkout)

            if (!currentWorkout) {
                setMachines([])
                return
            }

            const list = currentWorkout.machineIds
                .map((id) => {
                    const machine = data.machines[id]
                    if (!machine) return null
                    const summary = data.historySummary.byMachine[id]
                    const lastSets = summary?.latest?.sets ?? null
                    const recordSets = summary?.record?.sets ?? null
                    const lastWeight =
                        lastSets && lastSets.length > 0
                            ? Math.max(...lastSets.map((set) => set.weight)) > 0
                                ? Math.max(...lastSets.map((set) => set.weight))
                                : null
                            : null
                    return { ...machine, lastWeight, lastSets, recordSets }
                })
                .filter(Boolean) as MachineWithHistory[]

            setMachines(list)
        },
        [workoutId],
    )

    const refresh = useCallback(async () => {
        setIsLoading(true)
        const cachedData = await getCachedWorkoutData()
        setMachinesFromData(cachedData)

        const data = await loadWorkoutData()
        setMachinesFromData(data)
        setIsLoading(false)
    }, [setMachinesFromData])

    const setMachinesOrder = useCallback((orderedIds: string[]) => {
        setMachines((previous) => {
            const byId = new Map(previous.map((item) => [item.id, item]))
            const ordered = orderedIds
                .map((id) => byId.get(id))
                .filter((item): item is MachineWithHistory => Boolean(item))
            const seen = new Set(ordered.map((item) => item.id))
            const remaining = previous.filter((item) => !seen.has(item.id))
            return [...ordered, ...remaining]
        })
        setWorkout((previous) =>
            previous ? { ...previous, machineIds: orderedIds } : previous,
        )
    }, [])

    useEffect(() => {
        refresh()
    }, [refresh])

    return { workout, machines, refresh, setMachinesOrder, isLoading }
}
