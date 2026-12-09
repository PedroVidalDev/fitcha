import { isAxiosError } from 'axios'
import {
    BatchMachineLeaderboardsResponse,
    CopyFriendWorkoutsResponse,
    Friend,
    FriendCountResponse,
    FriendQR,
    FriendQRPreview,
    FriendSummary,
    FriendWorkoutsResponse,
    MachineLeaderboardResponse,
} from '../dtos/Friend'
import { PageResponse } from '../dtos/Page'
import { translateRuntime } from '../translates/runtime'
import { axiosApp, ensureApiUrlConfigured } from './axios'

function getFriendErrorMessage(error: unknown, fallback: string) {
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

export async function listFriends(params: {
    q?: string
    page?: number
    limit?: number
}) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<PageResponse<Friend>>(
            '/me/friends',
            { params },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friends.errors.loadList'),
            ),
        )
    }
}

export async function getFriendsCount() {
    ensureApiUrlConfigured()

    const response =
        await axiosApp.get<FriendCountResponse>('/me/friends/count')
    return response.data.count
}

export async function getMyFriendQR() {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<FriendQR>('/me/friends/qr')
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friends.errors.loadQr'),
            ),
        )
    }
}

export async function previewFriendQR(code: string) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.post<FriendQRPreview>(
            '/me/friends/qr/preview',
            { code },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friends.errors.invalidQr'),
            ),
        )
    }
}

export async function addFriendByCode(code: string) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.post<Friend>('/me/friends', { code })
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friends.errors.addFriend'),
            ),
        )
    }
}

export async function removeFriend(friendId: number) {
    ensureApiUrlConfigured()

    try {
        await axiosApp.delete(`/me/friends/${friendId}`)
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friends.errors.removeFriend'),
            ),
        )
    }
}

export async function getFriendSummary(friendId: number) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<FriendSummary>(
            `/me/friends/${friendId}/summary`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friendProfile.errors.loadSummary'),
            ),
        )
    }
}

export async function getMachineLeaderboard(machineId: string) {
    ensureApiUrlConfigured()

    const response = await axiosApp.get<MachineLeaderboardResponse>(
        `/me/machines/${machineId}/leaderboard`,
    )
    return response.data
}

export async function getBatchMachineLeaderboards(catalogMachineIds: string[]) {
    ensureApiUrlConfigured()

    const uniqueIds = Array.from(
        new Set(catalogMachineIds.map((id) => id.trim()).filter(Boolean)),
    )
    if (uniqueIds.length === 0) {
        return { byCatalogMachine: {} } as BatchMachineLeaderboardsResponse
    }

    const response = await axiosApp.get<BatchMachineLeaderboardsResponse>(
        '/me/friends/leaderboards',
        {
            params: { catalogMachineIds: uniqueIds.join(',') },
        },
    )
    return response.data
}

export async function getFriendWorkouts(friendId: number) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<FriendWorkoutsResponse>(
            `/me/friends/${friendId}/workouts`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friendWorkouts.errors.load'),
            ),
        )
    }
}

export async function copyFriendWorkouts(
    friendId: number,
    workoutIds?: number[],
) {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.post<CopyFriendWorkoutsResponse>(
            `/me/friends/${friendId}/workouts/copy`,
            workoutIds && workoutIds.length > 0 ? { workoutIds } : {},
        )
        return response.data
    } catch (error) {
        throw new Error(
            getFriendErrorMessage(
                error,
                translateRuntime('friendWorkouts.errors.copy'),
            ),
        )
    }
}
