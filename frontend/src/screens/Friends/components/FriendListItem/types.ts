import { Friend } from '@/src/dtos/Friend'

export type FriendListItemProps = {
    friend: Friend
    isLast: boolean
    onPress: (friend: Friend) => void
    onRequestRemove: (friend: Friend) => void
}
