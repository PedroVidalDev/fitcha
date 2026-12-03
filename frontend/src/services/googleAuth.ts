import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { Platform } from 'react-native'
import { AuthResponse } from '../@types/auth'
import { axiosApp, ensureApiUrlConfigured } from './axios'

WebBrowser.maybeCompleteAuthSession()

export type GoogleAuthBrowserResult =
    | { status: 'success'; ticket: string }
    | { status: 'redirecting' }
    | { status: 'cancelled' }

function getApiBaseUrl() {
    ensureApiUrlConfigured()
    return (process.env.EXPO_PUBLIC_API_URL?.trim() ?? '').replace(/\/+$/, '')
}

function getRedirectUri() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
        return `${window.location.origin}${window.location.pathname}`
    }

    return Linking.createURL('auth/google')
}

function parseCallbackUrl(urlString: string) {
    const parsed = Linking.parse(urlString)
    const rawTicket = parsed.queryParams?.ticket
    const rawError = parsed.queryParams?.error

    const ticket = Array.isArray(rawTicket) ? rawTicket[0] : rawTicket
    const error = Array.isArray(rawError) ? rawError[0] : rawError

    return {
        ticket: typeof ticket === 'string' ? ticket.trim() : '',
        error: typeof error === 'string' ? error.trim() : '',
    }
}

export async function startGoogleAuthBrowser(): Promise<GoogleAuthBrowserResult> {
    const apiBaseUrl = getApiBaseUrl()
    const redirectUri = getRedirectUri()
    const startUrl = `${apiBaseUrl}/auth/google/start?redirect_uri=${encodeURIComponent(redirectUri)}`

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.assign(startUrl)
        return { status: 'redirecting' }
    }

    const result = await WebBrowser.openAuthSessionAsync(startUrl, redirectUri)

    if (result.type !== 'success' || !result.url) {
        return { status: 'cancelled' }
    }

    const { ticket, error } = parseCallbackUrl(result.url)
    if (ticket) {
        return { status: 'success', ticket }
    }

    if (error === 'cancelled' || error === 'access_denied') {
        return { status: 'cancelled' }
    }

    throw new Error('Nao foi possivel concluir o login com Google')
}

export function consumeWebGoogleCallbackTicket(): {
    ticket: string | null
    error: string | null
} {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
        return { ticket: null, error: null }
    }

    const params = new URLSearchParams(window.location.search)
    const ticket = params.get('ticket')?.trim() || null
    const error = params.get('error')?.trim() || null

    if (ticket || error) {
        params.delete('ticket')
        params.delete('error')
        const nextQuery = params.toString()
        const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`
        window.history.replaceState({}, document.title, cleanUrl)
    }

    return { ticket, error }
}

export async function exchangeGoogleAuthTicket(ticket: string) {
    ensureApiUrlConfigured()
    const response = await axiosApp.post<AuthResponse>(
        '/auth/google/exchange',
        { ticket },
    )
    return response.data
}
