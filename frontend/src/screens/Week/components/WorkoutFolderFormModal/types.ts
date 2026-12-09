export type WorkoutFolderFormModalProps = {
    visible: boolean
    title: string
    initialName?: string
    submitLabel: string
    onClose: () => void
    onSubmit: (name: string) => Promise<void> | void
}
