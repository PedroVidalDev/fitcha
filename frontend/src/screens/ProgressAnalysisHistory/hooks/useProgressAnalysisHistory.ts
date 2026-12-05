import { ProgressAnalysis } from '@/src/dtos/ProgressAnalysis'
import { listProgressAnalyses } from '@/src/services/progressAnalysis'
import { useCallback, useRef, useState } from 'react'

const PAGE_LIMIT = 10

export function useProgressAnalysisHistory() {
    const [items, setItems] = useState<ProgressAnalysis[]>([])
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [total, setTotal] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const requestIdRef = useRef(0)

    const loadPage = useCallback(async (targetPage: number) => {
        const requestId = ++requestIdRef.current
        setIsLoading(true)
        setErrorMessage(null)

        try {
            const response = await listProgressAnalyses({
                page: targetPage,
                limit: PAGE_LIMIT,
            })

            if (requestId !== requestIdRef.current) return

            setItems(response.items)
            setPage(response.page)
            setTotalPages(Math.max(1, response.totalPages))
            setTotal(response.total)
        } catch (error) {
            if (requestId !== requestIdRef.current) return

            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : 'Erro ao carregar historico',
            )
        } finally {
            if (requestId === requestIdRef.current) {
                setIsLoading(false)
            }
        }
    }, [])

    return {
        items,
        page,
        totalPages,
        total,
        isLoading,
        errorMessage,
        loadPage,
    }
}
