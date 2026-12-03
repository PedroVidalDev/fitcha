import {
    FinishPartyWorkoutPayload,
    PartyExerciseSnapshot,
    PartyInvite,
    PartyLiveMemberState,
    PartyMember,
    PartyPrNotice,
    PartySnapshot,
    PartyWsEnvelope,
} from '@/src/dtos/Party'
import * as partyService from '@/src/services/party'
import { ManagedWebSocket } from '@/src/services/partySocket'
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { useAuth } from '../AuthContext'
import {
    PartyContextValue,
    PartyLogSetEventInput,
    PartySyncStateEventInput,
} from './types'

const PartyContext = createContext<PartyContextValue | undefined>(undefined)

export function PartyProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth()
    const [activeParty, setActiveParty] = useState<PartySnapshot | null>(null)
    const [pendingInvites, setPendingInvites] = useState<PartyInvite[]>([])
    const [isConnected, setIsConnected] = useState(false)
    const [isHydrating, setIsHydrating] = useState(false)
    const [latestPrNotice, setLatestPrNotice] = useState<PartyPrNotice | null>(
        null,
    )

    const partySocketRef = useRef<ManagedWebSocket | null>(null)
    const userSocketRef = useRef<ManagedWebSocket | null>(null)
    const prCounterRef = useRef(0)
    const activePartyId = activeParty?.id ?? null
    const activePartyStatus = activeParty?.status ?? null
    const shouldKeepPartySocket =
        Boolean(user && activePartyId) &&
        (activePartyStatus === 'lobby' || activePartyStatus === 'active')

    const clearPrNotice = useCallback(() => {
        setLatestPrNotice(null)
    }, [])

    const refreshActiveParty = useCallback(async () => {
        if (!user) {
            setActiveParty(null)
            return null
        }

        try {
            const party = await partyService.getActiveParty()
            setActiveParty(party)
            return party
        } catch {
            return null
        }
    }, [user])

    const refreshPendingInvites = useCallback(async () => {
        if (!user) {
            setPendingInvites([])
            return []
        }

        try {
            const invites = await partyService.listPendingPartyInvites()
            setPendingInvites(invites)
            return invites
        } catch {
            return []
        }
    }, [user])

    // Initial hydration on login / cleanup on logout
    useEffect(() => {
        if (!user) {
            setActiveParty(null)
            setPendingInvites([])
            setIsConnected(false)
            setLatestPrNotice(null)
            return
        }

        let mounted = true
        setIsHydrating(true)
        void Promise.all([
            partyService.getActiveParty().catch(() => null),
            partyService.listPendingPartyInvites().catch(() => []),
        ]).then(([party, invites]) => {
            if (!mounted) return
            setActiveParty(party)
            setPendingInvites(invites)
            setIsHydrating(false)
        })

        return () => {
            mounted = false
        }
    }, [user])

    // User-level WS for real-time invite reception
    useEffect(() => {
        if (!user) {
            userSocketRef.current?.stop()
            userSocketRef.current = null
            return
        }

        const socket = new ManagedWebSocket('/ws/me', {
            onMessage: (envelope: PartyWsEnvelope) => {
                if (envelope.type === 'party.invite_received') {
                    void refreshPendingInvites()
                }
            },
        })
        userSocketRef.current = socket
        socket.start()

        return () => {
            socket.stop()
            if (userSocketRef.current === socket) {
                userSocketRef.current = null
            }
        }
    }, [refreshPendingInvites, user])

    const handlePartyEnvelope = useCallback(
        (envelope: PartyWsEnvelope) => {
            switch (envelope.type) {
                case 'party.snapshot': {
                    const snapshot = envelope.payload as PartySnapshot
                    if (snapshot?.id) {
                        setActiveParty(snapshot)
                    }
                    break
                }

                case 'party.member_joined': {
                    const payload = envelope.payload as {
                        partyId: string
                        member: {
                            userId: number
                            name: string
                            avatar: string
                            role: 'host' | 'member'
                            status: 'joined' | 'training' | 'finished' | 'left'
                            joinedAt: string
                        }
                        liveState?: PartyLiveMemberState
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        const exists = prev.members.some(
                            (m) => m.userId === payload.member.userId,
                        )
                        const nextMember: PartyMember = {
                            userId: payload.member.userId,
                            name: payload.member.name,
                            avatar: payload.member.avatar,
                            role: payload.member.role,
                            status: payload.member.status,
                            online: payload.liveState?.online ?? true,
                            summaryVolume: 0,
                            summarySets: 0,
                            summaryDurationSeconds: 0,
                            joinedAt: payload.member.joinedAt,
                            liveState: payload.liveState,
                        }
                        return {
                            ...prev,
                            members: exists
                                ? prev.members.map((m) =>
                                      m.userId === nextMember.userId
                                          ? nextMember
                                          : m,
                                  )
                                : [...prev.members, nextMember],
                        }
                    })
                    break
                }

                case 'party.member_left': {
                    const payload = envelope.payload as {
                        partyId: string
                        userId: number
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            members: prev.members.filter(
                                (m) => m.userId !== payload.userId,
                            ),
                        }
                    })
                    break
                }

                case 'party.member_presence': {
                    const payload = envelope.payload as {
                        partyId: string
                        userId: number
                        online: boolean
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            members: prev.members.map((m) =>
                                m.userId === payload.userId
                                    ? {
                                          ...m,
                                          online: payload.online,
                                          liveState: m.liveState
                                              ? {
                                                    ...m.liveState,
                                                    online: payload.online,
                                                }
                                              : undefined,
                                      }
                                    : m,
                            ),
                        }
                    })
                    break
                }

                case 'party.workout_changed': {
                    const payload = envelope.payload as {
                        partyId: string
                        workoutTitle: string
                        exercises: PartyExerciseSnapshot[]
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            workoutTitle: payload.workoutTitle,
                            exercises: payload.exercises,
                        }
                    })
                    // Refresh full snapshot so guest personal history updates for new exercises
                    void partyService
                        .getPartyById(payload.partyId)
                        .then(setActiveParty)
                        .catch(() => {})
                    break
                }

                case 'party.started': {
                    const payload = envelope.payload as {
                        partyId: string
                        startedAt: string
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            status: 'active',
                            startedAt: payload.startedAt,
                            members: prev.members.map((m) =>
                                m.status === 'joined'
                                    ? { ...m, status: 'training' }
                                    : m,
                            ),
                        }
                    })
                    break
                }

                case 'party.member_progress_updated': {
                    const payload = envelope.payload as {
                        partyId: string
                        liveState: PartyLiveMemberState
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            members: prev.members.map((m) =>
                                m.userId === payload.liveState.userId
                                    ? {
                                          ...m,
                                          online: payload.liveState.online,
                                          liveState: payload.liveState,
                                      }
                                    : m,
                            ),
                        }
                    })
                    break
                }

                case 'party.member_pr': {
                    const payload = envelope.payload as {
                        userId: number
                        memberName: string
                        exerciseKey: string
                        exerciseName: string
                        weight: number
                        reps: number
                    }
                    if (user && payload.userId !== user.id) {
                        prCounterRef.current += 1
                        setLatestPrNotice({
                            id: prCounterRef.current,
                            ...payload,
                        })
                    }
                    break
                }

                case 'party.member_finished': {
                    const payload = envelope.payload as {
                        partyId: string
                        userId: number
                        summaryVolume: number
                        summarySets: number
                        summaryDurationSeconds: number
                        finishedAt?: string
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            members: prev.members.map((m) =>
                                m.userId === payload.userId
                                    ? {
                                          ...m,
                                          status: 'finished',
                                          summaryVolume: payload.summaryVolume,
                                          summarySets: payload.summarySets,
                                          summaryDurationSeconds:
                                              payload.summaryDurationSeconds,
                                          finishedAt: payload.finishedAt,
                                      }
                                    : m,
                            ),
                        }
                    })
                    break
                }

                case 'party.host_transferred': {
                    const payload = envelope.payload as {
                        partyId: string
                        newHostUserId: number
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            hostUserId: payload.newHostUserId,
                            members: prev.members.map((m) => ({
                                ...m,
                                role:
                                    m.userId === payload.newHostUserId
                                        ? 'host'
                                        : 'member',
                            })),
                        }
                    })
                    break
                }

                case 'party.completed': {
                    const payload = envelope.payload as {
                        partyId: string
                        endedAt?: string
                    }
                    setActiveParty((prev) => {
                        if (!prev || prev.id !== payload.partyId) return prev
                        return {
                            ...prev,
                            status: 'completed',
                            endedAt: payload.endedAt,
                        }
                    })
                    break
                }
            }
        },
        [user],
    )

    // Party room WS lifecycle
    useEffect(() => {
        if (!shouldKeepPartySocket || !activePartyId) {
            partySocketRef.current?.stop()
            partySocketRef.current = null
            setIsConnected(false)
            return
        }

        const socket = new ManagedWebSocket(`/ws/parties/${activePartyId}`, {
            onMessage: handlePartyEnvelope,
            onConnectionChange: setIsConnected,
        })
        partySocketRef.current = socket
        socket.start()

        return () => {
            socket.stop()
            if (partySocketRef.current === socket) {
                partySocketRef.current = null
            }
        }
    }, [activePartyId, handlePartyEnvelope, shouldKeepPartySocket])

    const createParty = useCallback(async (workoutId: number) => {
        const snapshot = await partyService.createParty(workoutId)
        setActiveParty(snapshot)
        return snapshot
    }, [])

    const updatePartyWorkout = useCallback(
        async (workoutId: number) => {
            if (!activePartyId) {
                throw new Error('Nenhuma party ativa')
            }
            const snapshot = await partyService.updatePartyWorkout(
                activePartyId,
                workoutId,
            )
            setActiveParty(snapshot)
            return snapshot
        },
        [activePartyId],
    )

    const inviteFriends = useCallback(
        async (friendIds: number[]) => {
            if (!activePartyId) {
                throw new Error('Nenhuma party ativa')
            }
            return partyService.inviteFriendsToParty(activePartyId, friendIds)
        },
        [activePartyId],
    )

    const joinParty = useCallback(async (partyId: string) => {
        const snapshot = await partyService.joinParty(partyId)
        setActiveParty(snapshot)
        setPendingInvites((prev) =>
            prev.filter((invite) => invite.partyId !== partyId),
        )
        return snapshot
    }, [])

    const joinPartyByCode = useCallback(async (code: string) => {
        const snapshot = await partyService.joinPartyByCode(code)
        setActiveParty(snapshot)
        setPendingInvites((prev) =>
            prev.filter((invite) => invite.partyId !== snapshot.id),
        )
        return snapshot
    }, [])

    const declineInvite = useCallback(async (inviteId: string) => {
        await partyService.declinePartyInvite(inviteId)
        setPendingInvites((prev) => prev.filter((item) => item.id !== inviteId))
    }, [])

    const startParty = useCallback(async () => {
        if (!activePartyId) {
            throw new Error('Nenhuma party ativa')
        }
        const snapshot = await partyService.startParty(activePartyId)
        setActiveParty(snapshot)
        return snapshot
    }, [activePartyId])

    const finishPartyWorkout = useCallback(
        async (payload: FinishPartyWorkoutPayload) => {
            if (!activePartyId) {
                throw new Error('Nenhuma party ativa')
            }
            const response = await partyService.finishPartyWorkout(
                activePartyId,
                payload,
            )
            setActiveParty(response.party)
            return response
        },
        [activePartyId],
    )

    const leaveParty = useCallback(async () => {
        if (!activePartyId) return
        await partyService.leaveParty(activePartyId)
        partySocketRef.current?.stop()
        partySocketRef.current = null
        setActiveParty(null)
        setIsConnected(false)
    }, [activePartyId])

    const clearFinishedParty = useCallback(() => {
        setActiveParty((prev) => {
            if (!prev) return null
            if (prev.status === 'completed' || prev.status === 'cancelled') {
                return null
            }
            if (user) {
                const me = prev.members.find((m) => m.userId === user.id)
                if (me?.status === 'finished') {
                    return null
                }
            }
            return prev
        })
    }, [user])

    const emitExerciseSelected = useCallback(
        (exerciseKey: string, index: number) => {
            partySocketRef.current?.send('workout.exercise_selected', {
                exerciseKey,
                index,
            })
        },
        [],
    )

    const emitSetLogged = useCallback((input: PartyLogSetEventInput) => {
        partySocketRef.current?.send('workout.set_logged', input)
    }, [])

    const emitSetUnconfirmed = useCallback(
        (exerciseKey: string, setKey: string) => {
            partySocketRef.current?.send('workout.set_unconfirmed', {
                exerciseKey,
                setKey,
            })
        },
        [],
    )

    const emitDurationLogged = useCallback(
        (exerciseKey: string, durationSeconds: number) => {
            partySocketRef.current?.send('workout.duration_logged', {
                exerciseKey,
                durationSeconds,
            })
        },
        [],
    )

    const emitRestTimerUpdated = useCallback((restEndsAt: number | null) => {
        partySocketRef.current?.send('workout.rest_timer_updated', {
            restEndsAt,
        })
    }, [])

    const emitSyncState = useCallback((input: PartySyncStateEventInput) => {
        partySocketRef.current?.send('workout.sync_state', input)
    }, [])

    const value = useMemo<PartyContextValue>(
        () => ({
            activeParty,
            pendingInvites,
            isConnected,
            isHydrating,
            latestPrNotice,
            clearPrNotice,
            refreshActiveParty,
            refreshPendingInvites,
            createParty,
            updatePartyWorkout,
            inviteFriends,
            joinParty,
            joinPartyByCode,
            declineInvite,
            startParty,
            finishPartyWorkout,
            leaveParty,
            clearFinishedParty,
            emitExerciseSelected,
            emitSetLogged,
            emitSetUnconfirmed,
            emitDurationLogged,
            emitRestTimerUpdated,
            emitSyncState,
        }),
        [
            activeParty,
            pendingInvites,
            isConnected,
            isHydrating,
            latestPrNotice,
            clearPrNotice,
            refreshActiveParty,
            refreshPendingInvites,
            createParty,
            updatePartyWorkout,
            inviteFriends,
            joinParty,
            joinPartyByCode,
            declineInvite,
            startParty,
            finishPartyWorkout,
            leaveParty,
            clearFinishedParty,
            emitExerciseSelected,
            emitSetLogged,
            emitSetUnconfirmed,
            emitDurationLogged,
            emitRestTimerUpdated,
            emitSyncState,
        ],
    )

    return (
        <PartyContext.Provider value={value}>{children}</PartyContext.Provider>
    )
}

export function useParty() {
    const context = useContext(PartyContext)
    if (!context) {
        throw new Error('useParty deve ser usado dentro de PartyProvider')
    }
    return context
}
