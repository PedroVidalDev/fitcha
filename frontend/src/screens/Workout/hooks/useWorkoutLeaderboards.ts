import { MachineLeaderboardEntry } from '@/src/dtos/Friend'
import { getBatchMachineLeaderboards } from '@/src/services/friends'
import { useEffect, useMemo, useRef, useState } from 'react'

export function useWorkoutLeaderboards(catalogMachineIds: string[]) {
    const [byCatalogMachine, setByCatalogMachine] = useState<
        Record<string, MachineLeaderboardEntry[]>
    >({})
    const fetchedIdsRef = useRef<Set<string>>(new Set())

    const idsKey = useMemo(
        () =>
            Array.from(
                new Set(
                    catalogMachineIds.map((id) => id.trim()).filter(Boolean),
                ),
            )
                .sort()
                .join(','),
        [catalogMachineIds],
    )

    useEffect(() => {
        if (!idsKey) return

        const allIds = idsKey.split(',')
        const missingIds = allIds.filter((id) => !fetchedIdsRef.current.has(id))
        if (missingIds.length === 0) return

        let isActive = true

        void getBatchMachineLeaderboards(missingIds)
            .then((response) => {
                if (!isActive) return
                for (const id of missingIds) {
                    fetchedIdsRef.current.add(id)
                }
                setByCatalogMachine((prev) => ({
                    ...prev,
                    ...response.byCatalogMachine,
                }))
            })
            .catch(() => {
                // Keep workout uninterrupted if leaderboard fails to load
            })

        return () => {
            isActive = false
        }
    }, [idsKey])

    return byCatalogMachine
}
