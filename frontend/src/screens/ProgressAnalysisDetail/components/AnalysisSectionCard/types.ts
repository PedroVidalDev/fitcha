import { Ionicons } from '@expo/vector-icons'

export type AnalysisSectionCardProps = {
    title: string
    items: string[]
    icon: keyof typeof Ionicons.glyphMap
    tone: 'success' | 'danger' | 'accent'
}
