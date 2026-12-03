import { PartySnapshot } from '@/src/dtos/Party'

export type PartyEntryCardProps = {
    activeParty: PartySnapshot | null
    pendingInvitesCount: number
    onCreateParty: () => void
    onJoinByCode: () => void
    onOpenActiveParty: (party: PartySnapshot) => void
}
