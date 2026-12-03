export type AvatarActionsModalProps = {
    visible: boolean
    hasAvatar: boolean
    isBusy: boolean
    onClose: () => void
    onTakePhoto: () => void
    onPickFromGallery: () => void
    onRemovePhoto: () => void
}
