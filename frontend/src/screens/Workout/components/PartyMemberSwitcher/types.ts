import { PartyMember } from '@/src/dtos/Party'

export type PartyMemberSwitcherProps = {
    members: PartyMember[]
    currentUserId: number
    selectedUserId: number
    totalExercises: number
    isConnected: boolean
    onSelectMember: (userId: number) => void
}
