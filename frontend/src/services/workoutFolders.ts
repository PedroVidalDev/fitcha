import { isAxiosError } from 'axios'
import { WorkoutFolder } from '../dtos/WorkoutFolder'
import { translateRuntime } from '../translates/runtime'
import { axiosApp, ensureApiUrlConfigured } from './axios'

export type CreateWorkoutFolderInput = {
    name: string
    parentFolderId?: number | null
}

export type UpdateWorkoutFolderInput = {
    name?: string
    parentFolderId?: number | null
}

function getWorkoutFolderErrorMessage(error: unknown, fallback: string) {
    if (isAxiosError(error)) {
        const responseData = error.response?.data

        if (
            responseData &&
            typeof responseData === 'object' &&
            'error' in responseData &&
            typeof responseData.error === 'string' &&
            responseData.error.trim()
        ) {
            return responseData.error
        }
    }

    if (error instanceof Error && error.message.trim()) {
        return error.message
    }

    return fallback
}

export async function getMyWorkoutFolders() {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<WorkoutFolder[]>(
            '/me/workout-folders',
        )
        return response.data
    } catch (error) {
        throw new Error(
            getWorkoutFolderErrorMessage(
                error,
                translateRuntime('services.workouts.folderLoadError'),
            ),
        )
    }
}

export async function createWorkoutFolder(input: CreateWorkoutFolderInput) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.post<WorkoutFolder>(
            '/me/workout-folders',
            {
                name: input.name,
                ...(input.parentFolderId !== undefined
                    ? { parentFolderId: input.parentFolderId }
                    : {}),
            },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getWorkoutFolderErrorMessage(
                error,
                translateRuntime('services.workouts.folderCreateError'),
            ),
        )
    }
}

export async function updateWorkoutFolder(
    folderId: number,
    input: UpdateWorkoutFolderInput,
) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.patch<WorkoutFolder>(
            `/me/workout-folders/${folderId}`,
            input,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getWorkoutFolderErrorMessage(
                error,
                translateRuntime('services.workouts.folderUpdateError'),
            ),
        )
    }
}

export async function deleteWorkoutFolder(folderId: number) {
    ensureApiUrlConfigured()

    try {
        await axiosApp.delete(`/me/workout-folders/${folderId}`)
    } catch (error) {
        throw new Error(
            getWorkoutFolderErrorMessage(
                error,
                translateRuntime('services.workouts.folderDeleteError'),
            ),
        )
    }
}
