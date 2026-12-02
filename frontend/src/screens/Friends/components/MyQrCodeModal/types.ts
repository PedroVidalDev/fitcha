import { FriendQR } from '@/src/dtos/Friend'

export type MyQrCodeModalProps = {
    visible: boolean
    qr: FriendQR | null
    isLoading: boolean
    errorMessage: string
    onClose: () => void
    onRetry: () => void
}
