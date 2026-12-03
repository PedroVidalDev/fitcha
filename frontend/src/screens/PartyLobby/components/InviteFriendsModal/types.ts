export type InviteFriendsModalProps = {
    visible: boolean
    excludedUserIds: number[]
    onClose: () => void
    onInvite: (friendIds: number[]) => Promise<void>
}
