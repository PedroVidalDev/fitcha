import { useWorkoutMachines } from '@/src/hooks/useWorkoutMachines'
import { useWorkouts } from '@/src/hooks/useWorkouts'
import { AddMachineOption } from '@/src/components/AddMachineModal/types'
import { reorderList } from '@/src/utils/reorderList'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useLayoutEffect, useState } from 'react'
import { Alert } from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import { type DayDeleteTarget, type UseDayScreenParams } from './types'

export function useDayScreen(params: UseDayScreenParams) {
    const { navigation, workoutId } = params
    const { t: translate } = useI18n()
    const {
        folders,
        addMachineToWorkout,
        removeMachineFromWorkout,
        reorderWorkoutMachines,
        updateWorkout,
        deleteWorkout,
        refresh: refreshWorkouts,
    } = useWorkouts()
    const { workout, machines, refresh, setMachinesOrder, isLoading } =
        useWorkoutMachines(workoutId)

    const [deleteTarget, setDeleteTarget] = useState<DayDeleteTarget | null>(
        null,
    )
    const [isAddModalVisible, setIsAddModalVisible] = useState(false)
    const [isEditModalVisible, setIsEditModalVisible] = useState(false)
    const [isDeleteWorkoutVisible, setIsDeleteWorkoutVisible] = useState(false)

    useLayoutEffect(() => {
        navigation.setOptions({
            title: workout?.title ?? translate('day.title'),
        })
    }, [navigation, translate, workout?.title])

    useFocusEffect(
        useCallback(() => {
            void refresh()
            void refreshWorkouts()
        }, [refresh, refreshWorkouts]),
    )

    const handleOpenAddModal = useCallback(() => {
        setIsAddModalVisible(true)
    }, [])

    const handleCloseAddModal = useCallback(() => {
        setIsAddModalVisible(false)
    }, [])

    const handleOpenEditModal = useCallback(() => {
        setIsEditModalVisible(true)
    }, [])

    const handleCloseEditModal = useCallback(() => {
        setIsEditModalVisible(false)
    }, [])

    const handleOpenDeleteWorkoutModal = useCallback(() => {
        setIsDeleteWorkoutVisible(true)
    }, [])

    const handleCloseDeleteWorkoutModal = useCallback(() => {
        setIsDeleteWorkoutVisible(false)
    }, [])

    const handleCloseDeleteMachineModal = useCallback(() => {
        setDeleteTarget(null)
    }, [])

    const handlePressMachine = useCallback(
        (machineId: string) => {
            navigation.push('MachineDetail', { machineId })
        },
        [navigation],
    )

    const handleDeleteMachineTarget = useCallback(
        (machine: DayDeleteTarget) => {
            setDeleteTarget(machine)
        },
        [],
    )

    const handleReorderMachines = useCallback(
        async (fromIndex: number, toIndex: number) => {
            if (fromIndex === toIndex) return

            const nextMachines = reorderList(machines, fromIndex, toIndex)
            if (nextMachines === machines) return

            const nextOrderIds = nextMachines.map((item) => item.id)
            setMachinesOrder(nextOrderIds)

            try {
                await reorderWorkoutMachines(workoutId, nextOrderIds)
            } catch (error) {
                await refresh()
                Alert.alert(
                    translate('day.title'),
                    error instanceof Error
                        ? error.message
                        : translate('services.workouts.reorderMachinesError'),
                )
            }
        },
        [
            machines,
            refresh,
            reorderWorkoutMachines,
            setMachinesOrder,
            translate,
            workoutId,
        ],
    )

    const handleStartWorkout = useCallback(() => {
        navigation.navigate('Workout', { workoutId })
    }, [navigation, workoutId])

    const handleEditWorkout = useCallback(
        async (
            name: string,
            description?: string,
            folderId?: number | null,
        ) => {
            await updateWorkout(workoutId, name, description, folderId)
            await refresh()
        },
        [refresh, updateWorkout, workoutId],
    )

    const handleAddMachine = useCallback(
        async (machine: AddMachineOption) => {
            await addMachineToWorkout(
                workoutId,
                machine.kind === 'custom'
                    ? { userMachineId: machine.id }
                    : { catalogMachineId: machine.id },
            )
            await refresh()
        },
        [addMachineToWorkout, refresh, workoutId],
    )

    const handleConfirmDeleteMachine = useCallback(async () => {
        if (deleteTarget) {
            await removeMachineFromWorkout(workoutId, deleteTarget.id)
            await refresh()
        }

        setDeleteTarget(null)
    }, [deleteTarget, refresh, removeMachineFromWorkout, workoutId])

    const handleConfirmDeleteWorkout = useCallback(async () => {
        await deleteWorkout(workoutId)
        setIsDeleteWorkoutVisible(false)
        navigation.goBack()
    }, [deleteWorkout, navigation, workoutId])

    return {
        workout,
        machines,
        folders,
        isLoading,
        deleteTarget,
        isAddModalVisible,
        isEditModalVisible,
        isDeleteWorkoutVisible,
        handleOpenAddModal,
        handleCloseAddModal,
        handleOpenEditModal,
        handleCloseEditModal,
        handleOpenDeleteWorkoutModal,
        handleCloseDeleteWorkoutModal,
        handleCloseDeleteMachineModal,
        handlePressMachine,
        handleDeleteMachineTarget,
        handleReorderMachines,
        handleStartWorkout,
        handleEditWorkout,
        handleAddMachine,
        handleConfirmDeleteMachine,
        handleConfirmDeleteWorkout,
    }
}
