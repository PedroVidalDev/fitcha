import { FriendQRPreview } from '@/src/dtos/Friend'

export type ScanQrCodeModalProps = {
    visible: boolean
    preview: FriendQRPreview | null
    isLookingUp: boolean
    isAdding: boolean
    errorMessage: string
    onClose: () => void
    onLookupCode: (code: string) => void
    onConfirmAdd: () => void
    onResetScan: () => void
}
