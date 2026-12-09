import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'

export type WorkoutFormModalProps = {
    visible: boolean
    title: string
    initialName?: string
    initialDescription?: string
    initialFolderId?: number | null
    folders?: WorkoutFolder[]
    submitLabel: string
    onClose: () => void
    onSubmit: (
        name: string,
        description: string,
        folderId?: number | null,
    ) => Promise<void> | void
}
