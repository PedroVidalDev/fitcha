import { WorkoutFolder } from '../dtos/WorkoutFolder'

export type WorkoutFolderTree = {
    rootFolders: WorkoutFolder[]
    subfoldersByParentId: Record<number, WorkoutFolder[]>
    folderById: Record<number, WorkoutFolder>
}

export type FlattenedWorkoutFolderOption = {
    folder: WorkoutFolder
    label: string
    isSubfolder: boolean
}

export function buildWorkoutFolderTree(
    folders: WorkoutFolder[],
): WorkoutFolderTree {
    const folderById: Record<number, WorkoutFolder> = {}
    for (const folder of folders) {
        folderById[folder.id] = folder
    }

    const rootFolders: WorkoutFolder[] = []
    const subfoldersByParentId: Record<number, WorkoutFolder[]> = {}

    for (const folder of folders) {
        const parentId = folder.parentFolderId ?? null
        const parent =
            parentId && parentId !== folder.id ? folderById[parentId] : null

        if (parent && !parent.parentFolderId) {
            if (!subfoldersByParentId[parent.id]) {
                subfoldersByParentId[parent.id] = []
            }
            subfoldersByParentId[parent.id].push(folder)
        } else {
            rootFolders.push(folder)
        }
    }

    return {
        rootFolders,
        subfoldersByParentId,
        folderById,
    }
}

export function getWorkoutFolderPathLabel(
    folderId: number,
    folderById: Record<number, WorkoutFolder>,
): string | null {
    const folder = folderById[folderId]
    if (!folder) return null

    if (folder.parentFolderId) {
        const parent = folderById[folder.parentFolderId]
        if (parent) {
            return `${parent.name} / ${folder.name}`
        }
    }

    return folder.name
}

export function flattenWorkoutFoldersWithPath(
    folders: WorkoutFolder[],
): FlattenedWorkoutFolderOption[] {
    const { rootFolders, subfoldersByParentId } =
        buildWorkoutFolderTree(folders)
    const flattened: FlattenedWorkoutFolderOption[] = []

    for (const root of rootFolders) {
        flattened.push({
            folder: root,
            label: root.name,
            isSubfolder: false,
        })

        const children = subfoldersByParentId[root.id] ?? []
        for (const child of children) {
            flattened.push({
                folder: child,
                label: `${root.name} / ${child.name}`,
                isSubfolder: true,
            })
        }
    }

    return flattened
}
