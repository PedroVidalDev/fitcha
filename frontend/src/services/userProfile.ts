import { isAxiosError } from 'axios'
import { Platform } from 'react-native'
import { ApiUser } from '../@types/auth'
import { translateRuntime } from '../translates/runtime'
import { axiosApp, ensureApiUrlConfigured } from './axios'

function getProfileErrorMessage(error: unknown, fallback: string) {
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

function getAvatarFileInfo(uri: string) {
    const normalizedUri = uri.split('?')[0].toLowerCase()
    if (normalizedUri.endsWith('.png')) {
        return { name: 'avatar.png', type: 'image/png' }
    }
    if (normalizedUri.endsWith('.webp')) {
        return { name: 'avatar.webp', type: 'image/webp' }
    }

    return { name: 'avatar.jpg', type: 'image/jpeg' }
}

export async function getMe() {
    ensureApiUrlConfigured()

    const response = await axiosApp.get<ApiUser>('/me')
    return response.data
}

export async function uploadUserAvatar(uri: string) {
    ensureApiUrlConfigured()

    const fileInfo = getAvatarFileInfo(uri)
    const formData = new FormData()

    if (Platform.OS === 'web') {
        const fileResponse = await fetch(uri)
        const blob = await fileResponse.blob()
        formData.append('photo', blob, fileInfo.name)
    } else {
        formData.append('photo', {
            uri,
            name: fileInfo.name,
            type: fileInfo.type,
        } as unknown as Blob)
    }

    try {
        const response = await axiosApp.post<ApiUser>('/me/avatar', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        })
        return response.data
    } catch (error) {
        throw new Error(
            getProfileErrorMessage(
                error,
                translateRuntime('profile.avatar.uploadError'),
            ),
        )
    }
}

export async function deleteUserAvatar() {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.delete<ApiUser>('/me/avatar')
        return response.data
    } catch (error) {
        throw new Error(
            getProfileErrorMessage(
                error,
                translateRuntime('profile.avatar.deleteError'),
            ),
        )
    }
}
