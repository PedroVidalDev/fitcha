import { AddMachineSourceFilter } from '../../types'

export const FILTERS: Array<{
    key: AddMachineSourceFilter
    labelKey: 'customMachines.pickerMyMachines' | 'customMachines.pickerCatalog'
}> = [
    {
        key: 'catalog',
        labelKey: 'customMachines.pickerCatalog',
    },
    {
        key: 'custom',
        labelKey: 'customMachines.pickerMyMachines',
    },
]
