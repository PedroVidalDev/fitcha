import { AppState, AppStateStatus } from 'react-native'
import { PartyWsEnvelope } from '../dtos/Party'
import { issueWSTicket } from './party'

const INITIAL_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 15000
const HEARTBEAT_INTERVAL_MS = 20000
const PONG_TIMEOUT_MS = 6000
const RESUME_PROBE_TIMEOUT_MS = 4000
const CONNECT_TIMEOUT_MS = 10000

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
    private connectAttemptId = 0
    private closedManually = false
    private isConnecting = false
    private wasBackgrounded = false
    private lastAppState: AppStateStatus = AppState.currentState
    private reconnectDelay = INITIAL_RECONNECT_DELAY_MS
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null
    private pongTimeoutTimer: ReturnType<typeof setTimeout> | null = null
    private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
    private appStateSub: { remove: () => void } | null = null

    constructor(path: string, callbacks: ManagedWebSocketCallbacks) {
        this.path = path
        this.callbacks = callbacks
    }

    start() {
        this.closedManually = false
        this.wasBackgrounded = false
        this.lastAppState = AppState.currentState
        this.attachAppStateListener()
        void this.connect()
    }

    stop() {
        this.closedManually = true
        this.connectAttemptId += 1
        this.isConnecting = false
        this.clearTimers()
        if (this.appStateSub) {
            this.appStateSub.remove()
            this.appStateSub = null
        }
        this.closeActiveSocket()
        this.callbacks.onConnectionChange?.(false)
    }

    reconnectNow() {
        if (this.closedManually) return
        this.connectAttemptId += 1
        this.isConnecting = false
        this.clearTimers()
        this.closeActiveSocket()
        this.reconnectDelay = INITIAL_RECONNECT_DELAY_MS
        this.callbacks.onConnectionChange?.(false)
        void this.connect()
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
            if (requestId && !this.pongTimeoutTimer) {
                this.armPongTimeout(PONG_TIMEOUT_MS)
            }
            return true
        } catch {
            return false
        }
    }

    private closeActiveSocket() {
        const current = this.socket
        this.socket = null
        if (!current) return
        try {
            current.close()
        } catch {
            // Ignore close failures on already closing sockets
        }
    }

    private attachAppStateListener() {
        if (this.appStateSub) return
        this.appStateSub = AppState.addEventListener(
            'change',
            (nextState: AppStateStatus) => {
                const prevState = this.lastAppState
                this.lastAppState = nextState

                if (nextState === 'background') {
                    this.wasBackgrounded = true
                    return
                }

                if (nextState !== 'active' || this.closedManually) {
                    return
                }

                const returnedFromBackground =
                    this.wasBackgrounded || prevState === 'background'
                this.wasBackgrounded = false

                // Returning from background on mobile often leaves half-open zombie sockets
                // whose readyState is still OPEN; always establish a fresh connection so
                // the server sends a fresh party.snapshot and restores presence immediately.
                if (returnedFromBackground) {
                    this.reconnectNow()
                    return
                }

                if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
                    if (!this.isConnecting) {
                        this.reconnectNow()
                    }
                    return
                }

                // Returned from transient inactive state: probe liveness quickly.
                if (!this.send('ping')) {
                    this.reconnectNow()
                    return
                }
                this.armPongTimeout(RESUME_PROBE_TIMEOUT_MS)
            },
        )
    }

    private async connect() {
        if (this.closedManually || this.isConnecting) return

        const baseUrl = buildWebSocketBaseUrl()
        if (!baseUrl) return

        const attemptId = ++this.connectAttemptId
        this.isConnecting = true

        try {
            const ticket = await issueWSTicket()
            if (this.closedManually || attemptId !== this.connectAttemptId) {
                return
            }

            const url = `${baseUrl}${this.path}?ticket=${encodeURIComponent(ticket)}`
            const ws = new WebSocket(url)
            this.socket = ws

            this.armConnectTimeout(attemptId, ws)

            ws.onopen = () => {
                if (
                    this.closedManually ||
                    attemptId !== this.connectAttemptId ||
                    this.socket !== ws
                ) {
                    try {
                        ws.close()
                    } catch {
                        // Ignore stale socket close errors
                    }
                    return
                }
                this.clearConnectTimeout()
                this.isConnecting = false
                this.reconnectDelay = INITIAL_RECONNECT_DELAY_MS
                this.callbacks.onConnectionChange?.(true)
                this.startHeartbeat()
            }

            ws.onmessage = (event) => {
                if (
                    this.closedManually ||
                    attemptId !== this.connectAttemptId ||
                    this.socket !== ws
                ) {
                    return
                }
                this.clearPongTimeout()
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
                // Close event or connect timeout will handle reconnection
            }

            ws.onclose = () => {
                if (attemptId !== this.connectAttemptId || this.socket !== ws) {
                    return
                }
                this.isConnecting = false
                this.clearTimers()
                this.socket = null
                this.callbacks.onConnectionChange?.(false)
                if (!this.closedManually) {
                    this.scheduleReconnect()
                }
            }
        } catch {
            if (attemptId !== this.connectAttemptId) {
                return
            }
            this.isConnecting = false
            this.clearTimers()
            this.callbacks.onConnectionChange?.(false)
            if (!this.closedManually) {
                this.scheduleReconnect()
            }
        }
    }

    private armConnectTimeout(attemptId: number, ws: WebSocket) {
        this.clearConnectTimeout()
        this.connectTimeoutTimer = setTimeout(() => {
            this.connectTimeoutTimer = null
            if (
                this.closedManually ||
                attemptId !== this.connectAttemptId ||
                this.socket !== ws ||
                ws.readyState === WebSocket.OPEN
            ) {
                return
            }
            this.reconnectNow()
        }, CONNECT_TIMEOUT_MS)
    }

    private startHeartbeat() {
        this.clearHeartbeat()
        this.heartbeatTimer = setInterval(() => {
            if (!this.send('ping')) {
                this.reconnectNow()
                return
            }
            this.armPongTimeout(PONG_TIMEOUT_MS)
        }, HEARTBEAT_INTERVAL_MS)
    }

    private armPongTimeout(timeoutMs: number) {
        this.clearPongTimeout()
        this.pongTimeoutTimer = setTimeout(() => {
            this.pongTimeoutTimer = null
            if (!this.closedManually) {
                this.reconnectNow()
            }
        }, timeoutMs)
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

    private clearPongTimeout() {
        if (this.pongTimeoutTimer) {
            clearTimeout(this.pongTimeoutTimer)
            this.pongTimeoutTimer = null
        }
    }

    private clearConnectTimeout() {
        if (this.connectTimeoutTimer) {
            clearTimeout(this.connectTimeoutTimer)
            this.connectTimeoutTimer = null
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
        this.clearPongTimeout()
        this.clearConnectTimeout()
        this.clearReconnectTimer()
    }
}
