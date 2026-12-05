import { isAxiosError } from 'axios'
import { PageResponse } from '../dtos/Page'
import {
    GenerateProgressAnalysisResponse,
    ProgressAnalysis,
    ProgressAnalysisStatus,
} from '../dtos/ProgressAnalysis'
import { SupportedLocale } from '../translates'
import { translateRuntime } from '../translates/runtime'
import { axiosApp, ensureApiUrlConfigured } from './axios'

const generateProgressAnalysisTimeoutMs = 90000

function getProgressAnalysisErrorMessage(error: unknown, fallback: string) {
    if (isAxiosError(error)) {
        const responseData = error.response?.data

        if (
            responseData &&
            typeof responseData === 'object' &&
            'error' in responseData &&
            typeof responseData.error === 'string' &&
            responseData.error.trim()
        ) {
            return responseData.error
        }
    }

    if (error instanceof Error && error.message.trim()) {
        return error.message
    }

    return fallback
}

export async function getProgressAnalysisStatus(): Promise<ProgressAnalysisStatus> {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<ProgressAnalysisStatus>(
            '/me/progress-analyses/status',
        )
        return response.data
    } catch (error) {
        throw new Error(
            getProgressAnalysisErrorMessage(
                error,
                translateRuntime('services.progressAnalysis.loadStatusError'),
            ),
        )
    }
}

export async function generateProgressAnalysis(
    locale: SupportedLocale,
): Promise<GenerateProgressAnalysisResponse> {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.post<GenerateProgressAnalysisResponse>(
            '/me/progress-analyses',
            { locale },
            { timeout: generateProgressAnalysisTimeoutMs },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getProgressAnalysisErrorMessage(
                error,
                translateRuntime('services.progressAnalysis.generateError'),
            ),
        )
    }
}

export async function listProgressAnalyses(params?: {
    page?: number
    limit?: number
}): Promise<PageResponse<ProgressAnalysis>> {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<PageResponse<ProgressAnalysis>>(
            '/me/progress-analyses',
            { params },
        )
        return response.data
    } catch (error) {
        throw new Error(
            getProgressAnalysisErrorMessage(
                error,
                translateRuntime('services.progressAnalysis.loadHistoryError'),
            ),
        )
    }
}

export async function getProgressAnalysisById(
    analysisId: string,
): Promise<ProgressAnalysis> {
    ensureApiUrlConfigured()

    try {
        const response = await axiosApp.get<ProgressAnalysis>(
            `/me/progress-analyses/${analysisId}`,
        )
        return response.data
    } catch (error) {
        throw new Error(
            getProgressAnalysisErrorMessage(
                error,
                translateRuntime('services.progressAnalysis.loadDetailError'),
            ),
        )
    }
}
