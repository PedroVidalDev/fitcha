import { useI18n } from '@/src/contexts/I18nContext'
import { FriendSummary } from '@/src/dtos/Friend'
import { getFriendSummary, removeFriend } from '@/src/services/friends'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert } from 'react-native'
import { buildFriendDashboardStats } from '../helpers'

export function useFriendProfileScreen(
    friendId: number,
    onRemoved: () => void,
) {
    const { locale, t } = useI18n()

    const [summary, setSummary] = useState<FriendSummary | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [errorMessage, setErrorMessage] = useState('')
    const [isRemoveModalVisible, setIsRemoveModalVisible] = useState(false)
    const [isRemoving, setIsRemoving] = useState(false)

    const loadSummary = useCallback(async () => {
        setIsLoading(true)
        setErrorMessage('')

        try {
            const response = await getFriendSummary(friendId)
            setSummary(response)
        } catch (error) {
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : t('friendProfile.errors.loadSummary'),
            )
        } finally {
            setIsLoading(false)
        }
    }, [friendId, t])

    useEffect(() => {
        void loadSummary()
    }, [loadSummary])

    const stats = useMemo(
        () => (summary ? buildFriendDashboardStats(summary, locale, t) : null),
        [locale, summary, t],
    )

    const confirmRemove = useCallback(async () => {
        if (isRemoving) return

        try {
            setIsRemoving(true)
            await removeFriend(friendId)
            setIsRemoveModalVisible(false)
            onRemoved()
        } catch (error) {
            Alert.alert(
                t('friends.remove.title'),
                error instanceof Error
                    ? error.message
                    : t('friends.errors.removeFriend'),
            )
        } finally {
            setIsRemoving(false)
        }
    }, [friendId, isRemoving, onRemoved, t])

    return {
        summary,
        stats,
        isLoading,
        errorMessage,
        reload: () => void loadSummary(),
        isRemoveModalVisible,
        isRemoving,
        openRemoveModal: () => setIsRemoveModalVisible(true),
        closeRemoveModal: () => setIsRemoveModalVisible(false),
        confirmRemove: () => void confirmRemove(),
    }
}
