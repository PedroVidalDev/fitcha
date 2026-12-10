import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'

export type WorkoutFolderFormModalProps = {
    visible: boolean
    title: string
    initialName?: string
    initialParentFolderId?: number | null
    parentFolderOptions?: WorkoutFolder[]
    canChangeParent?: boolean
    submitLabel: string
    onClose: () => void
    onSubmit: (
        name: string,
        parentFolderId: number | null,
    ) => Promise<void> | void
}
