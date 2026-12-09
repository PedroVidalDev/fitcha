import { ConfirmModal } from '@/src/components/ConfirmModal'
import { PaginationControls } from '@/src/components/PaginationControls'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { useKeyboardHeight } from '@/src/hooks/useKeyboardHeight'
import { RootStackParamList } from '@/src/router/types'
import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native'
import { FriendAddedModal } from './components/FriendAddedModal'
import { FriendListItem } from './components/FriendListItem'
import { FriendsActionBar } from './components/FriendsActionBar'
import { MyQrCodeModal } from './components/MyQrCodeModal'
import { ScanQrCodeModal } from './components/ScanQrCodeModal'
import { useFriendsScreen } from './hooks/useFriendsScreen'

type Navigation = NativeStackNavigationProp<RootStackParamList, 'Friends'>

export default function FriendsScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const keyboardHeight = useKeyboardHeight()
    const navigation = useNavigation<Navigation>()

    const {
        friends,
        page,
        totalPages,
        searchInput,
        debouncedQuery,
        isLoading,
        errorMessage,
        setSearchInput,
        changePage,
        reload,
        isMyQrVisible,
        myQr,
        isLoadingMyQr,
        myQrError,
        openMyQrModal,
        closeMyQrModal,
        isScanQrVisible,
        scanPreview,
        isLookingUpQr,
        isAddingFriend,
        scanError,
        openScanQrModal,
        closeScanQrModal,
        resetScanState,
        lookupFriendCode,
        confirmAddScannedFriend,
        removeTarget,
        isRemoving,
        addedFriend,
        closeAddedFriendModal,
        removeErrorMessage,
        closeRemoveErrorModal,
        requestRemoveFriend,
        cancelRemoveFriend,
        confirmRemoveFriend,
    } = useFriendsScreen()

    const isSearching = debouncedQuery.length > 0

    return (
        <View
            style={{
                flex: 1,
                backgroundColor: t.bg,
                paddingBottom: keyboardHeight,
            }}
        >
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 40,
                    gap: 14,
                }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps='handled'
            >
                <FriendsActionBar
                    onOpenMyQr={openMyQrModal}
                    onOpenScanQr={openScanQrModal}
                />

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        backgroundColor: t.card,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: t.border,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                    }}
                >
                    <Ionicons
                        name='search-outline'
                        size={18}
                        color={t.textDim}
                    />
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
                    {searchInput.length > 0 ? (
                        <TouchableOpacity
                            onPress={() => setSearchInput('')}
                            hitSlop={8}
                        >
                            <Ionicons
                                name='close-circle'
                                size={18}
                                color={t.textDim}
                            />
                        </TouchableOpacity>
                    ) : null}
                </View>

                {isLoading ? (
                    <View
                        style={{
                            paddingVertical: 48,
                            alignItems: 'center',
                        }}
                    >
                        <ActivityIndicator size='large' color={t.accent} />
                    </View>
                ) : errorMessage ? (
                    <View
                        style={{
                            backgroundColor: t.card,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: t.border,
                            padding: 20,
                            alignItems: 'center',
                            gap: 12,
                        }}
                    >
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 14,
                                textAlign: 'center',
                            }}
                        >
                            {errorMessage}
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={reload}
                            style={{
                                backgroundColor: t.accent,
                                paddingHorizontal: 18,
                                paddingVertical: 10,
                                borderRadius: 10,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('common.actions.tryAgain')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : friends.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: t.card,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: t.border,
                            paddingVertical: 36,
                            paddingHorizontal: 22,
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <View
                            style={{
                                width: 52,
                                height: 52,
                                borderRadius: 16,
                                backgroundColor: t.accentSoft,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='people-outline'
                                size={26}
                                color={t.accent}
                            />
                        </View>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                                textAlign: 'center',
                            }}
                        >
                            {translate(
                                isSearching
                                    ? 'friends.empty.searchTitle'
                                    : 'friends.empty.title',
                            )}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                textAlign: 'center',
                                lineHeight: 19,
                            }}
                        >
                            {translate(
                                isSearching
                                    ? 'friends.empty.searchDescription'
                                    : 'friends.empty.description',
                            )}
                        </Text>
                    </View>
                ) : (
                    <>
                        <View
                            style={{
                                backgroundColor: t.card,
                                borderRadius: 14,
                                borderWidth: 1,
                                borderColor: t.border,
                                overflow: 'hidden',
                            }}
                        >
                            {friends.map((friend, index) => (
                                <FriendListItem
                                    key={friend.id}
                                    friend={friend}
                                    isLast={index === friends.length - 1}
                                    onPress={(selected) =>
                                        navigation.navigate('FriendProfile', {
                                            friendId: selected.id,
                                        })
                                    }
                                    onRequestRemove={(selected) =>
                                        requestRemoveFriend({
                                            id: selected.id,
                                            name: selected.name,
                                        })
                                    }
                                />
                            ))}
                        </View>

                        <PaginationControls
                            page={page}
                            totalPages={totalPages}
                            disabled={isLoading}
                            onChangePage={changePage}
                        />
                    </>
                )}
            </ScrollView>

            <MyQrCodeModal
                visible={isMyQrVisible}
                qr={myQr}
                isLoading={isLoadingMyQr}
                errorMessage={myQrError}
                onClose={closeMyQrModal}
                onRetry={openMyQrModal}
            />

            <ScanQrCodeModal
                visible={isScanQrVisible}
                preview={scanPreview}
                isLookingUp={isLookingUpQr}
                isAdding={isAddingFriend}
                errorMessage={scanError}
                onClose={closeScanQrModal}
                onLookupCode={lookupFriendCode}
                onConfirmAdd={confirmAddScannedFriend}
                onResetScan={resetScanState}
            />

            <ConfirmModal
                visible={Boolean(removeTarget)}
                title={translate('friends.remove.title')}
                message={translate('friends.remove.message', {
                    name: removeTarget?.name ?? '',
                })}
                confirmLabel={translate('friends.remove.confirm')}
                isBusy={isRemoving}
                onClose={cancelRemoveFriend}
                onConfirm={confirmRemoveFriend}
            />

            <FriendAddedModal
                friend={addedFriend}
                onClose={closeAddedFriendModal}
                onViewProfile={(friend) => {
                    closeAddedFriendModal()
                    navigation.navigate('FriendProfile', {
                        friendId: friend.id,
                    })
                }}
            />

            <ConfirmModal
                visible={Boolean(removeErrorMessage)}
                title={translate('friends.remove.title')}
                message={removeErrorMessage ?? ''}
                confirmLabel={translate('common.actions.close')}
                hideCancel
                confirmVariant='accent'
                onClose={closeRemoveErrorModal}
                onConfirm={closeRemoveErrorModal}
            />
        </View>
    )
}
