import { useI18n } from '@/src/contexts/I18nContext'
import { Friend, FriendQR, FriendQRPreview } from '@/src/dtos/Friend'
import {
    addFriendByCode,
    getMyFriendQR,
    listFriends,
    previewFriendQR,
    removeFriend,
} from '@/src/services/friends'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FRIENDS_PAGE_LIMIT, FRIENDS_SEARCH_DEBOUNCE_MS } from '../consts'
import { RemoveFriendTarget } from '../types'

export function useFriendsScreen() {
    const { t } = useI18n()

    const [friends, setFriends] = useState<Friend[]>([])
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(0)
    const [total, setTotal] = useState(0)
    const [searchInput, setSearchInput] = useState('')
    const [debouncedQuery, setDebouncedQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [errorMessage, setErrorMessage] = useState('')

    const [isMyQrVisible, setIsMyQrVisible] = useState(false)
    const [myQr, setMyQr] = useState<FriendQR | null>(null)
    const [isLoadingMyQr, setIsLoadingMyQr] = useState(false)
    const [myQrError, setMyQrError] = useState('')

    const [isScanQrVisible, setIsScanQrVisible] = useState(false)
    const [scannedCode, setScannedCode] = useState('')
    const [scanPreview, setScanPreview] = useState<FriendQRPreview | null>(null)
    const [isLookingUpQr, setIsLookingUpQr] = useState(false)
    const [isAddingFriend, setIsAddingFriend] = useState(false)
    const [scanError, setScanError] = useState('')

    const [removeTarget, setRemoveTarget] = useState<RemoveFriendTarget | null>(
        null,
    )
    const [isRemoving, setIsRemoving] = useState(false)
    const [addedFriend, setAddedFriend] = useState<Friend | null>(null)
    const [removeErrorMessage, setRemoveErrorMessage] = useState<string | null>(
        null,
    )

    const requestIdRef = useRef(0)

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedQuery(searchInput.trim())
            setPage(1)
        }, FRIENDS_SEARCH_DEBOUNCE_MS)

        return () => clearTimeout(timer)
    }, [searchInput])

    const loadFriendsPage = useCallback(
        async (targetPage: number, targetQuery: string) => {
            const requestId = ++requestIdRef.current
            setIsLoading(true)
            setErrorMessage('')

            try {
                const response = await listFriends({
                    q: targetQuery || undefined,
                    page: targetPage,
                    limit: FRIENDS_PAGE_LIMIT,
                })
                if (requestId !== requestIdRef.current) return
                setFriends(response.items)
                setPage(response.page)
                setTotalPages(response.totalPages)
                setTotal(response.total)
            } catch (error) {
                if (requestId !== requestIdRef.current) return
                setErrorMessage(
                    error instanceof Error
                        ? error.message
                        : t('friends.errors.loadList'),
                )
            } finally {
                if (requestId === requestIdRef.current) {
                    setIsLoading(false)
                }
            }
        },
        [t],
    )

    useFocusEffect(
        useCallback(() => {
            void loadFriendsPage(page, debouncedQuery)
        }, [debouncedQuery, loadFriendsPage, page]),
    )

    const openMyQrModal = useCallback(async () => {
        setIsMyQrVisible(true)
        setMyQrError('')
        if (myQr) return

        try {
            setIsLoadingMyQr(true)
            const qrData = await getMyFriendQR()
            setMyQr(qrData)
        } catch (error) {
            setMyQrError(
                error instanceof Error
                    ? error.message
                    : t('friends.errors.loadQr'),
            )
        } finally {
            setIsLoadingMyQr(false)
        }
    }, [myQr, t])

    const closeMyQrModal = useCallback(() => {
        setIsMyQrVisible(false)
    }, [])

    const resetScanState = useCallback(() => {
        setScannedCode('')
        setScanPreview(null)
        setScanError('')
        setIsLookingUpQr(false)
        setIsAddingFriend(false)
    }, [])

    const openScanQrModal = useCallback(() => {
        resetScanState()
        setIsScanQrVisible(true)
    }, [resetScanState])

    const closeScanQrModal = useCallback(() => {
        if (isAddingFriend) return
        setIsScanQrVisible(false)
        resetScanState()
    }, [isAddingFriend, resetScanState])

    const lookupFriendCode = useCallback(
        async (rawCode: string) => {
            const trimmed = rawCode.trim()
            if (!trimmed || isLookingUpQr) return

            setScannedCode(trimmed)
            setScanError('')
            setIsLookingUpQr(true)

            try {
                const preview = await previewFriendQR(trimmed)
                setScanPreview(preview)
            } catch (error) {
                setScanPreview(null)
                setScanError(
                    error instanceof Error
                        ? error.message
                        : t('friends.errors.invalidQr'),
                )
            } finally {
                setIsLookingUpQr(false)
            }
        },
        [isLookingUpQr, t],
    )

    const confirmAddScannedFriend = useCallback(async () => {
        if (!scannedCode || !scanPreview || isAddingFriend) return
        if (scanPreview.isSelf || scanPreview.alreadyFriend) return

        try {
            setIsAddingFriend(true)
            setScanError('')
            const added = await addFriendByCode(scannedCode)
            setIsScanQrVisible(false)
            resetScanState()
            setAddedFriend(added)
            setPage(1)
            await loadFriendsPage(1, debouncedQuery)
        } catch (error) {
            setScanError(
                error instanceof Error
                    ? error.message
                    : t('friends.errors.addFriend'),
            )
        } finally {
            setIsAddingFriend(false)
        }
    }, [
        debouncedQuery,
        isAddingFriend,
        loadFriendsPage,
        resetScanState,
        scanPreview,
        scannedCode,
        t,
    ])

    const confirmRemoveFriend = useCallback(async () => {
        if (!removeTarget || isRemoving) return

        try {
            setIsRemoving(true)
            await removeFriend(removeTarget.id)
            setRemoveTarget(null)
            const nextPage = friends.length === 1 && page > 1 ? page - 1 : page
            setPage(nextPage)
            await loadFriendsPage(nextPage, debouncedQuery)
        } catch (error) {
            setRemoveTarget(null)
            setRemoveErrorMessage(
                error instanceof Error
                    ? error.message
                    : t('friends.errors.removeFriend'),
            )
        } finally {
            setIsRemoving(false)
        }
    }, [
        debouncedQuery,
        friends.length,
        isRemoving,
        loadFriendsPage,
        page,
        removeTarget,
        t,
    ])

    return {
        friends,
        page,
        totalPages,
        total,
        searchInput,
        debouncedQuery,
        isLoading,
        errorMessage,
        setSearchInput,
        changePage: setPage,
        reload: () => void loadFriendsPage(page, debouncedQuery),
        isMyQrVisible,
        myQr,
        isLoadingMyQr,
        myQrError,
        openMyQrModal: () => void openMyQrModal(),
        closeMyQrModal,
        isScanQrVisible,
        scanPreview,
        isLookingUpQr,
        isAddingFriend,
        scanError,
        openScanQrModal,
        closeScanQrModal,
        resetScanState,
        lookupFriendCode: (code: string) => void lookupFriendCode(code),
        confirmAddScannedFriend: () => void confirmAddScannedFriend(),
        removeTarget,
        isRemoving,
        addedFriend,
        closeAddedFriendModal: () => setAddedFriend(null),
        removeErrorMessage,
        closeRemoveErrorModal: () => setRemoveErrorMessage(null),
        requestRemoveFriend: setRemoveTarget,
        cancelRemoveFriend: () => setRemoveTarget(null),
        confirmRemoveFriend: () => void confirmRemoveFriend(),
    }
}
