import { AppModal } from '@/src/components/AppModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Friend } from '@/src/dtos/Friend'
import { listFriends } from '@/src/services/friends'
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useRef, useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native'
import { InviteFriendsModalProps } from './types'

export function InviteFriendsModal(props: InviteFriendsModalProps) {
    const { visible, excludedUserIds, onClose, onInvite } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { height } = useWindowDimensions()
    const maxListHeight = Math.min(
        340,
        Math.max(180, Math.floor(height * 0.42)),
    )

    const [searchInput, setSearchInput] = useState('')
    const [debouncedQuery, setDebouncedQuery] = useState('')
    const [friends, setFriends] = useState<Friend[]>([])
    const [selectedIds, setSelectedIds] = useState<number[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const [isSending, setIsSending] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const requestIdRef = useRef(0)

    useEffect(() => {
        if (!visible) {
            setSearchInput('')
            setDebouncedQuery('')
            setSelectedIds([])
            setErrorMessage(null)
            return
        }
    }, [visible])

    useEffect(() => {
        if (!visible) return
        const timer = setTimeout(() => {
            setDebouncedQuery(searchInput.trim())
        }, 300)
        return () => clearTimeout(timer)
    }, [searchInput, visible])

    useEffect(() => {
        if (!visible) return

        const currentRequestId = ++requestIdRef.current
        setIsLoading(true)
        setErrorMessage(null)

        void listFriends({
            q: debouncedQuery || undefined,
            page: 1,
            limit: 30,
        })
            .then((page) => {
                if (requestIdRef.current !== currentRequestId) return
                setFriends(page.items)
            })
            .catch((error: unknown) => {
                if (requestIdRef.current !== currentRequestId) return
                setErrorMessage(
                    error instanceof Error
                        ? error.message
                        : translate('friends.errors.loadList'),
                )
            })
            .finally(() => {
                if (requestIdRef.current === currentRequestId) {
                    setIsLoading(false)
                }
            })
    }, [debouncedQuery, translate, visible])

    const toggleSelection = (friendId: number) => {
        setSelectedIds((prev) =>
            prev.includes(friendId)
                ? prev.filter((id) => id !== friendId)
                : [...prev, friendId],
        )
    }

    const handleSubmit = async () => {
        if (selectedIds.length === 0 || isSending) return
        setIsSending(true)
        setErrorMessage(null)
        try {
            await onInvite(selectedIds)
            onClose()
        } catch (error) {
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : translate('party.errors.invite'),
            )
        } finally {
            setIsSending(false)
        }
    }

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                }}
            >
                {translate('party.inviteModal.title')}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    marginTop: 4,
                    marginBottom: 12,
                }}
            >
                {translate('party.inviteModal.subtitle')}
            </Text>

            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: t.surface,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: t.border,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    marginBottom: 12,
                }}
            >
                <Ionicons name='search-outline' size={17} color={t.textDim} />
                <TextInput
                    value={searchInput}
                    onChangeText={setSearchInput}
                    placeholder={translate('friends.searchPlaceholder')}
                    placeholderTextColor={t.textDim}
                    style={{
                        flex: 1,
                        color: t.textPrimary,
                        fontSize: 14,
                        paddingVertical: 0,
                    }}
                />
            </View>

            {errorMessage ? (
                <Text
                    style={{
                        color: t.danger,
                        fontSize: 13,
                        fontWeight: '600',
                        marginBottom: 10,
                    }}
                >
                    {errorMessage}
                </Text>
            ) : null}

            {isLoading ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                    <ActivityIndicator size='small' color={t.accent} />
                </View>
            ) : friends.length === 0 ? (
                <View
                    style={{
                        backgroundColor: t.surface,
                        borderRadius: 12,
                        padding: 18,
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            textAlign: 'center',
                        }}
                    >
                        {translate('party.inviteModal.empty')}
                    </Text>
                </View>
            ) : (
                <ScrollView
                    style={{ maxHeight: maxListHeight }}
                    contentContainerStyle={{ gap: 8 }}
                    showsVerticalScrollIndicator={false}
                >
                    {friends.map((friend) => {
                        const alreadyInParty = excludedUserIds.includes(
                            friend.id,
                        )
                        const isSelected = selectedIds.includes(friend.id)
                        return (
                            <TouchableOpacity
                                key={friend.id}
                                activeOpacity={0.78}
                                disabled={alreadyInParty}
                                onPress={() => toggleSelection(friend.id)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    paddingHorizontal: 12,
                                    paddingVertical: 10,
                                    borderRadius: 11,
                                    backgroundColor: isSelected
                                        ? t.accentSoft
                                        : t.surface,
                                    borderWidth: 1,
                                    borderColor: isSelected
                                        ? t.accent
                                        : t.border,
                                    opacity: alreadyInParty ? 0.55 : 1,
                                }}
                            >
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 10,
                                        flex: 1,
                                    }}
                                >
                                    <UserAvatar
                                        name={friend.name}
                                        avatar={friend.avatar}
                                        size={34}
                                    />
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: t.textPrimary,
                                            fontSize: 14,
                                            fontWeight: '600',
                                            flex: 1,
                                        }}
                                    >
                                        {friend.name}
                                    </Text>
                                </View>

                                {alreadyInParty ? (
                                    <Text
                                        style={{
                                            color: t.textDim,
                                            fontSize: 12,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {translate(
                                            'party.inviteModal.alreadyJoined',
                                        )}
                                    </Text>
                                ) : (
                                    <Ionicons
                                        name={
                                            isSelected
                                                ? 'checkbox'
                                                : 'square-outline'
                                        }
                                        size={21}
                                        color={
                                            isSelected ? t.accent : t.textDim
                                        }
                                    />
                                )}
                            </TouchableOpacity>
                        )
                    })}
                </ScrollView>
            )}

            <TouchableOpacity
                activeOpacity={0.82}
                disabled={selectedIds.length === 0 || isSending}
                onPress={() => void handleSubmit()}
                style={{
                    marginTop: 14,
                    backgroundColor: t.accent,
                    borderRadius: 10,
                    paddingVertical: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: selectedIds.length === 0 || isSending ? 0.55 : 1,
                }}
            >
                {isSending ? (
                    <ActivityIndicator size='small' color={t.btnColor} />
                ) : (
                    <Text
                        style={{
                            color: t.btnColor,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {translate('party.inviteModal.sendAction', {
                            count: selectedIds.length,
                        })}
                    </Text>
                )}
            </TouchableOpacity>
        </AppModal>
    )
}
