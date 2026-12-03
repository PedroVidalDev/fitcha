import { AppState, AppStateStatus } from 'react-native'
import { PartyWsEnvelope } from '../dtos/Party'
import { issueWSTicket } from './party'

const INITIAL_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 15000
const HEARTBEAT_INTERVAL_MS = 25000

function buildWebSocketBaseUrl(): string | null {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim()
    if (!apiUrl) return null

    const normalized = apiUrl.replace(/\/+$/, '')
    if (normalized.startsWith('https://')) {
        return 'wss://' + normalized.slice('https://'.length)
    }
    if (normalized.startsWith('http://')) {
        return 'ws://' + normalized.slice('http://'.length)
    }
    return normalized
}

type ManagedWebSocketCallbacks = {
    onMessage: (envelope: PartyWsEnvelope) => void
    onConnectionChange?: (connected: boolean) => void
}

export class ManagedWebSocket {
    private readonly path: string
    private readonly callbacks: ManagedWebSocketCallbacks
    private socket: WebSocket | null = null
    private closedManually = false
    private isConnecting = false
    private reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null
    private appStateSub: { remove: () => void } | null = null

    constructor(path: string, callbacks: ManagedWebSocketCallbacks) {
        this.path = path
        this.callbacks = callbacks
    }

    start() {
        this.closedManually = false
        this.attachAppStateListener()
        void this.connect()
    }

    stop() {
        this.closedManually = true
        this.clearTimers()
        if (this.appStateSub) {
            this.appStateSub.remove()
            this.appStateSub = null
        }
        if (this.socket) {
            try {
                this.socket.close()
            } catch {
                // Ignore close failures on already closing sockets
            }
            this.socket = null
        }
        this.callbacks.onConnectionChange?.(false)
    }

    send(type: string, payload?: unknown, requestId?: string): boolean {
        if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
            return false
        }

        const envelope: PartyWsEnvelope = {
            type,
            ...(requestId ? { requestId } : {}),
            timestamp: new Date().toISOString(),
            ...(payload !== undefined ? { payload } : {}),
        }

        try {
            this.socket.send(JSON.stringify(envelope))
            return true
        } catch {
            return false
        }
    }

    private attachAppStateListener() {
        if (this.appStateSub) return
        this.appStateSub = AppState.addEventListener(
            'change',
            (nextState: AppStateStatus) => {
                if (
                    nextState === 'active' &&
                    !this.closedManually &&
                    (!this.socket ||
                        this.socket.readyState !== WebSocket.OPEN) &&
                    !this.isConnecting
                ) {
                    this.clearReconnectTimer()
                    this.reconnectDelay = INITIAL_RECONNECT_DELAY_MS
                    void this.connect()
                }
            },
        )
    }

    private async connect() {
        if (this.closedManually || this.isConnecting) return

        const baseUrl = buildWebSocketBaseUrl()
        if (!baseUrl) return

        this.isConnecting = true
        try {
            const ticket = await issueWSTicket()
            if (this.closedManually) {
                this.isConnecting = false
                return
            }

            const url = `${baseUrl}${this.path}?ticket=${encodeURIComponent(ticket)}`
            const ws = new WebSocket(url)
            this.socket = ws

            ws.onopen = () => {
                if (this.closedManually) {
                    ws.close()
                    return
                }
                this.isConnecting = false
                this.reconnectDelay = INITIAL_RECONNECT_DELAY_MS
                this.callbacks.onConnectionChange?.(true)
                this.startHeartbeat()
            }

            ws.onmessage = (event) => {
                if (typeof event.data !== 'string') return
                try {
                    const parsed = JSON.parse(event.data) as PartyWsEnvelope
                    if (parsed.type === 'pong') return
                    this.callbacks.onMessage(parsed)
                } catch {
                    // Ignore malformed frames
                }
            }

            ws.onerror = () => {
                // Close event will handle reconnection
            }

            ws.onclose = () => {
                this.isConnecting = false
                this.clearHeartbeat()
                if (this.socket === ws) {
                    this.socket = null
                }
                this.callbacks.onConnectionChange?.(false)
                if (!this.closedManually) {
                    this.scheduleReconnect()
                }
            }
        } catch {
            this.isConnecting = false
            this.callbacks.onConnectionChange?.(false)
            if (!this.closedManually) {
                this.scheduleReconnect()
            }
        }
    }

    private startHeartbeat() {
        this.clearHeartbeat()
        this.heartbeatTimer = setInterval(() => {
            this.send('ping')
        }, HEARTBEAT_INTERVAL_MS)
    }

    private scheduleReconnect() {
        if (this.reconnectTimer || this.closedManually) return
        const delay = this.reconnectDelay
        this.reconnectDelay = Math.min(
            this.reconnectDelay * 2,
            MAX_RECONNECT_DELAY_MS,
        )
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null
            void this.connect()
        }, delay)
    }

    private clearHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer)
            this.heartbeatTimer = null
        }
    }

    private clearReconnectTimer() {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer)
            this.reconnectTimer = null
        }
    }

    private clearTimers() {
        this.clearHeartbeat()
        this.clearReconnectTimer()
    }
}
