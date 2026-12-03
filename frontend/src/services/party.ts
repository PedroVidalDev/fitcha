import { isAxiosError } from 'axios'
import {
    FinishPartyWorkoutPayload,
    FinishPartyWorkoutResponse,
    PartyInvite,
    PartyLiveExerciseProgress,
    PartySnapshot,
} from '../dtos/Party'
import { translateRuntime } from '../translates/runtime'
import { axiosApp, ensureApiUrlConfigured } from './axios'

function getPartyErrorMessage(error: unknown, fallback: string) {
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

export async function issueWSTicket() {
    ensureApiUrlConfigured()
    const response = await axiosApp.post<{
        ticket: string
        expiresInSeconds: number
    }>('/me/ws-ticket')
    return response.data.ticket
}

export async function createParty(workoutId: number, maxMembers?: number) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<PartySnapshot>('/me/parties', {
            workoutId,
            ...(maxMembers ? { maxMembers } : {}),
        })
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(
                error,
                translateRuntime('party.errors.create'),
            ),
        )
    }
}

export async function getActiveParty() {
    ensureApiUrlConfigured()
    const response = await axiosApp.get<{ party: PartySnapshot | null }>(
        '/me/parties/active',
    )
    return response.data.party ?? null
}

export async function getPartyById(partyId: string) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.get<PartySnapshot>(
            `/me/parties/${partyId}`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(error, translateRuntime('party.errors.load')),
        )
    }
}

export async function updatePartyWorkout(partyId: string, workoutId: number) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.patch<PartySnapshot>(
            `/me/parties/${partyId}/workout`,
            { workoutId },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(
                error,
                translateRuntime('party.errors.updateWorkout'),
            ),
        )
    }
}

export async function inviteFriendsToParty(
    partyId: string,
    friendIds: number[],
) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<{ invites: PartyInvite[] }>(
            `/me/parties/${partyId}/invites`,
            { friendIds },
        )
        return response.data.invites ?? []
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(
                error,
                translateRuntime('party.errors.invite'),
            ),
        )
    }
}

export async function listPendingPartyInvites() {
    ensureApiUrlConfigured()
    const response = await axiosApp.get<{ invites: PartyInvite[] }>(
        '/me/parties/invites/pending',
    )
    return response.data.invites ?? []
}

export async function declinePartyInvite(inviteId: string) {
    ensureApiUrlConfigured()
    try {
        await axiosApp.post(`/me/parties/invites/${inviteId}/decline`)
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(
                error,
                translateRuntime('party.errors.declineInvite'),
            ),
        )
    }
}

export async function joinParty(partyId: string) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<PartySnapshot>(
            `/me/parties/${partyId}/join`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(error, translateRuntime('party.errors.join')),
        )
    }
}

export async function joinPartyByCode(code: string) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<PartySnapshot>(
            '/me/parties/join-by-code',
            { code },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(error, translateRuntime('party.errors.join')),
        )
    }
}

export async function startParty(partyId: string) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<PartySnapshot>(
            `/me/parties/${partyId}/start`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(error, translateRuntime('party.errors.start')),
        )
    }
}

export async function finishPartyWorkout(
    partyId: string,
    payload: FinishPartyWorkoutPayload,
) {
    ensureApiUrlConfigured()
    try {
        const response = await axiosApp.post<FinishPartyWorkoutResponse>(
            `/me/parties/${partyId}/finish`,
            payload,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(
                error,
                translateRuntime('party.errors.finish'),
            ),
        )
    }
}

export type SyncPartyLiveStatePayload = {
    currentExerciseKey: string
    currentExerciseIndex: number
    restEndsAt: number | null
    progressByExercise: Record<string, PartyLiveExerciseProgress>
}

export async function syncPartyLiveState(
    partyId: string,
    payload: SyncPartyLiveStatePayload,
) {
    ensureApiUrlConfigured()
    await axiosApp.put(`/me/parties/${partyId}/live-state`, payload)
}

export async function leaveParty(partyId: string) {
    ensureApiUrlConfigured()
    try {
        await axiosApp.post(`/me/parties/${partyId}/leave`)
    } catch (error) {
        throw new Error(
            getPartyErrorMessage(error, translateRuntime('party.errors.leave')),
        )
    }
}
