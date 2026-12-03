import { Friend } from '@/src/dtos/Friend'

export type FriendAddedModalProps = {
    friend: Friend | null
    onClose: () => void
    onViewProfile: (friend: Friend) => void
}
