import { ProgressAnalysis } from '@/src/dtos/ProgressAnalysis'
import { RootStackParamList } from '@/src/router/types'
import { NativeStackScreenProps } from '@react-navigation/native-stack'

export type ProgressAnalysisDetailScreenProps = NativeStackScreenProps<
    RootStackParamList,
    'ProgressAnalysisDetail'
>

export type ProgressAnalysisDetailRouteParams = {
    analysisId: string
    initialAnalysis?: ProgressAnalysis
}
