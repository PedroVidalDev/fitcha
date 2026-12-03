import { PartyInvite, PartySnapshot } from '@/src/dtos/Party'

export type PartyInviteBannerProps = {
    activeParty: PartySnapshot | null
    pendingInvites: PartyInvite[]
    busyInviteId: string | null
    onOpenActiveParty: (party: PartySnapshot) => void
    onAcceptInvite: (invite: PartyInvite) => void
    onDeclineInvite: (invite: PartyInvite) => void
}
