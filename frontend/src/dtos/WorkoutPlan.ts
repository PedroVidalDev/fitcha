export type WorkoutPlan = {
    id: number
    folderId?: number | null
    title: string
    description?: string
    machineIds: string[]
}
