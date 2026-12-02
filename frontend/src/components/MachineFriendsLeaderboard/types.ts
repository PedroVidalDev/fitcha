import { MachineLeaderboardEntry } from '@/src/dtos/Friend'

export type MachineFriendsLeaderboardProps = {
    entries: MachineLeaderboardEntry[]
    variant: 'card' | 'compact'
    onPressFriend?: (friendId: number) => void
}
