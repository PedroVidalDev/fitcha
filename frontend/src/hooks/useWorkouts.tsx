import { useCallback, useEffect, useState } from 'react'
import { Machine } from '../dtos/Machine'
import { WorkoutFolder } from '../dtos/WorkoutFolder'
import { WorkoutPlan } from '../dtos/WorkoutPlan'
import {
    addMachineToWorkout as addMachineToWorkoutRequest,
    createWorkoutFolderPlan,
    createWorkoutPlan,
    deleteWorkoutFolderPlan,
    deleteWorkoutPlan,
    getCachedWorkoutData,
    loadWorkoutData,
    removeMachineFromWorkout as removeMachineFromWorkoutRequest,
    reorderWorkoutMachines as reorderWorkoutMachinesRequest,
    updateWorkoutFolderPlan,
    updateWorkoutPlan,
} from '../services/workoutData'
import { WorkoutMachineInput } from '../services/workouts'

export type WorkoutWithMachines = WorkoutPlan & {
    machines: Machine[]
}

export function useWorkouts() {
    const [workouts, setWorkouts] = useState<WorkoutWithMachines[]>([])
    const [folders, setFolders] = useState<WorkoutFolder[]>([])

    const setWorkoutsFromData = useCallback(
        (data: {
            workoutOrder: number[]
            workoutFolders: WorkoutFolder[]
            workouts: Record<string, WorkoutPlan>
            machines: Record<string, Machine>
        }) => {
            const nextWorkouts = data.workoutOrder
                .map((workoutId) => data.workouts[String(workoutId)])
                .filter(Boolean)
                .map((workout) => ({
                    ...workout,
                    machines: workout.machineIds
                        .map((machineId) => data.machines[machineId])
                        .filter(Boolean),
                }))

            setWorkouts(nextWorkouts)
            setFolders(data.workoutFolders ?? [])
        },
        [],
    )

    const refresh = useCallback(
        async (options?: { forceSync?: boolean }) => {
            const cachedData = await getCachedWorkoutData()
            setWorkoutsFromData(cachedData)

            const data = await loadWorkoutData(options)
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const create = useCallback(
        async (
            title: string,
            description?: string,
            folderId?: number | null,
        ) => {
            await createWorkoutPlan(title, description, folderId)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const update = useCallback(
        async (
            workoutId: number,
            title?: string,
            description?: string,
            folderId?: number | null,
        ) => {
            await updateWorkoutPlan(workoutId, title, description, folderId)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const setWorkoutFolderOptimistic = useCallback(
        (workoutId: number, folderId: number | null) => {
            setWorkouts((previous) =>
                previous.map((item) =>
                    item.id === workoutId
                        ? {
                              ...item,
                              folderId: folderId ?? undefined,
                          }
                        : item,
                ),
            )
        },
        [],
    )

    const remove = useCallback(
        async (workoutId: number) => {
            const data = await deleteWorkoutPlan(workoutId)
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const createFolder = useCallback(
        async (name: string, parentFolderId?: number | null) => {
            const folder = await createWorkoutFolderPlan(name, parentFolderId)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
            return folder
        },
        [setWorkoutsFromData],
    )

    const updateFolder = useCallback(
        async (
            folderId: number,
            name: string,
            parentFolderId?: number | null,
        ) => {
            const folder = await updateWorkoutFolderPlan(
                folderId,
                name,
                parentFolderId,
            )
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
            return folder
        },
        [setWorkoutsFromData],
    )

    const deleteFolder = useCallback(
        async (folderId: number) => {
            await deleteWorkoutFolderPlan(folderId)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const addMachineToWorkout = useCallback(
        async (workoutId: number, input: WorkoutMachineInput) => {
            await addMachineToWorkoutRequest(workoutId, input)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const removeMachineFromWorkout = useCallback(
        async (workoutId: number, machineId: string) => {
            await removeMachineFromWorkoutRequest(workoutId, machineId)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    const reorderWorkoutMachines = useCallback(
        async (workoutId: number, machineIds: string[]) => {
            await reorderWorkoutMachinesRequest(workoutId, machineIds)
            const data = await getCachedWorkoutData()
            setWorkoutsFromData(data)
        },
        [setWorkoutsFromData],
    )

    useEffect(() => {
        refresh()
    }, [refresh])

    return {
        workouts,
        folders,
        createWorkout: create,
        updateWorkout: update,
        setWorkoutFolderOptimistic,
        deleteWorkout: remove,
        createFolder,
        updateFolder,
        deleteFolder,
        addMachineToWorkout,
        removeMachineFromWorkout,
        reorderWorkoutMachines,
        refresh,
    }
}
