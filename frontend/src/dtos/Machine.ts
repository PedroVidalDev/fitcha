import { MachineCategoryKey } from '../constants/categories'

export type MachineTrackingType = 'sets' | 'duration'

export type Machine = {
    id: string
    catalogMachineId?: string
    name: string
    description?: string
    instructions?: string[]
    photo?: string
    images?: string[]
    categoryKey: MachineCategoryKey
    substitutionGroup?: string
    trackingType: MachineTrackingType
    requiresWeight: boolean
}
