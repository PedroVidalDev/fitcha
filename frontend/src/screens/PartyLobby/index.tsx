import { CategoryBadge } from '@/src/components/CategoryBadge'
import { ConfirmModal } from '@/src/components/ConfirmModal'
import { SelectPartyWorkoutModal } from '@/src/components/SelectPartyWorkoutModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { InviteFriendsModal } from './components/InviteFriendsModal'
import { PartyCodeModal } from './components/PartyCodeModal'
import { usePartyLobby } from './hooks/usePartyLobby'
import { PartyLobbyScreenProps } from './types'

export default function PartyLobbyScreen(props: PartyLobbyScreenProps) {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()
    const {
        user,
        activeParty,
        workouts,
        isHost,
        isConnected,
        isInviteModalVisible,
        isCodeModalVisible,
        isWorkoutPickerVisible,
        isLeaveConfirmVisible,
        isStarting,
        isLeaving,
        isUpdatingWorkout,
        isRefreshing,
        errorMessage,
        setIsInviteModalVisible,
        setIsCodeModalVisible,
        setIsWorkoutPickerVisible,
        setIsLeaveConfirmVisible,
        handleRefresh,
        handleStartParty,
        handleSelectWorkout,
        handleInviteFriends,
        handleConfirmLeave,
    } = usePartyLobby(props)

    if (!activeParty) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: t.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 24,
                    gap: 12,
                }}
            >
                <ActivityIndicator size='large' color={t.accent} />
                <Text style={{ color: t.textMuted, fontSize: 14 }}>
                    {translate('party.lobby.loading')}
                </Text>
            </View>
        )
    }

    const memberUserIds = activeParty.members.map((member) => member.userId)

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 28,
                    gap: 14,
                }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void handleRefresh()}
                        tintColor={t.accent}
                        colors={[t.accent]}
                    />
                }
            >
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: t.border,
                        padding: 16,
                        gap: 12,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                backgroundColor: isConnected
                                    ? t.successBg
                                    : t.surface,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 999,
                            }}
                        >
                            <View
                                style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: 999,
                                    backgroundColor: isConnected
                                        ? t.success
                                        : t.textDim,
                                }}
                            />
                            <Text
                                style={{
                                    color: isConnected
                                        ? t.success
                                        : t.textMuted,
                                    fontSize: 12,
                                    fontWeight: '700',
                                }}
                            >
                                {translate(
                                    isConnected
                                        ? 'party.lobby.connected'
                                        : 'party.lobby.reconnecting',
                                )}
                            </Text>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => setIsCodeModalVisible(true)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                backgroundColor: t.surface,
                                borderWidth: 1,
                                borderColor: t.border,
                                borderRadius: 9,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                            }}
                        >
                            <Ionicons
                                name='qr-code-outline'
                                size={15}
                                color={t.accent}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '700',
                                    letterSpacing: 1.2,
                                }}
                            >
                                {activeParty.code}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <View>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 12,
                                fontWeight: '600',
                            }}
                        >
                            {translate('party.lobby.mirroredWorkoutLabel')}
                        </Text>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 20,
                                fontWeight: '800',
                                marginTop: 2,
                            }}
                        >
                            {activeParty.workoutTitle}
                        </Text>
                    </View>

                    {isHost ? (
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={() => setIsWorkoutPickerVisible(true)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                backgroundColor: t.surface,
                                borderWidth: 1,
                                borderColor: t.border,
                                borderRadius: 10,
                                paddingVertical: 9,
                            }}
                        >
                            <Ionicons
                                name='swap-horizontal-outline'
                                size={16}
                                color={t.textPrimary}
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('party.lobby.changeWorkout')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                {errorMessage ? (
                    <View
                        style={{
                            backgroundColor: t.dangerBg,
                            borderRadius: 12,
                            padding: 12,
                        }}
                    >
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 13,
                                fontWeight: '600',
                            }}
                        >
                            {errorMessage}
                        </Text>
                    </View>
                ) : null}

                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: t.border,
                        padding: 16,
                        gap: 12,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 15,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.lobby.membersHeading', {
                                count: activeParty.members.length,
                                max: activeParty.maxMembers,
                            })}
                        </Text>

                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={() => setIsInviteModalVisible(true)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                backgroundColor: t.accentSoft,
                                borderRadius: 9,
                                paddingHorizontal: 11,
                                paddingVertical: 7,
                            }}
                        >
                            <Ionicons
                                name='person-add-outline'
                                size={15}
                                color={t.accent}
                            />
                            <Text
                                style={{
                                    color: t.accent,
                                    fontSize: 12,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('party.lobby.inviteButton')}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <View style={{ gap: 8 }}>
                        {activeParty.members.map((member) => {
                            const isMe = user?.id === member.userId
                            return (
                                <View
                                    key={member.userId}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: 10,
                                        borderRadius: 12,
                                        backgroundColor: t.surface,
                                        borderWidth: 1,
                                        borderColor: t.border,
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
                                        <View style={{ position: 'relative' }}>
                                            <UserAvatar
                                                name={member.name}
                                                avatar={member.avatar}
                                                size={36}
                                            />
                                            <View
                                                style={{
                                                    position: 'absolute',
                                                    right: 0,
                                                    bottom: 0,
                                                    width: 10,
                                                    height: 10,
                                                    borderRadius: 999,
                                                    backgroundColor:
                                                        member.online
                                                            ? t.success
                                                            : t.textDim,
                                                    borderWidth: 2,
                                                    borderColor: t.surface,
                                                }}
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    color: t.textPrimary,
                                                    fontSize: 14,
                                                    fontWeight: '700',
                                                }}
                                            >
                                                {member.name}
                                                {isMe
                                                    ? ` (${translate('party.common.you')})`
                                                    : ''}
                                            </Text>
                                            <Text
                                                style={{
                                                    color: t.textMuted,
                                                    fontSize: 12,
                                                }}
                                            >
                                                {translate(
                                                    member.role === 'host'
                                                        ? 'party.roles.host'
                                                        : 'party.roles.member',
                                                )}
                                            </Text>
                                        </View>
                                    </View>

                                    <Text
                                        style={{
                                            color: member.online
                                                ? t.success
                                                : t.textDim,
                                            fontSize: 12,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {translate(
                                            member.online
                                                ? 'party.presence.online'
                                                : 'party.presence.offline',
                                        )}
                                    </Text>
                                </View>
                            )
                        })}
                    </View>
                </View>

                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: t.border,
                        padding: 16,
                        gap: 10,
                    }}
                >
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {translate('party.lobby.exercisesHeading', {
                            count: activeParty.exercises.length,
                        })}
                    </Text>

                    <View style={{ gap: 8 }}>
                        {activeParty.exercises.map((exercise, index) => (
                            <View
                                key={exercise.exerciseKey}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 10,
                                    paddingHorizontal: 12,
                                    paddingVertical: 10,
                                    borderRadius: 11,
                                    backgroundColor: t.surface,
                                }}
                            >
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 13,
                                        fontWeight: '600',
                                        flex: 1,
                                    }}
                                >
                                    {index + 1}. {exercise.name}
                                </Text>
                                <CategoryBadge
                                    categoryKey={exercise.categoryKey}
                                />
                            </View>
                        ))}
                    </View>
                </View>
            </ScrollView>

            <View
                style={{
                    backgroundColor: t.headerBg,
                    borderTopWidth: 1,
                    borderTopColor: t.border,
                    paddingHorizontal: 16,
                    paddingTop: 12,
                    paddingBottom: Math.max(insets.bottom, 14),
                    gap: 10,
                }}
            >
                {isHost ? (
                    <TouchableOpacity
                        activeOpacity={0.82}
                        disabled={isStarting}
                        onPress={() => void handleStartParty()}
                        style={{
                            backgroundColor: t.accent,
                            borderRadius: 12,
                            paddingVertical: 14,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexDirection: 'row',
                            gap: 8,
                            opacity: isStarting ? 0.65 : 1,
                        }}
                    >
                        {isStarting ? (
                            <ActivityIndicator
                                size='small'
                                color={t.btnColor}
                            />
                        ) : (
                            <>
                                <Ionicons
                                    name='play'
                                    size={18}
                                    color={t.btnColor}
                                />
                                <Text
                                    style={{
                                        color: t.btnColor,
                                        fontSize: 15,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('party.lobby.startButton')}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                ) : (
                    <View
                        style={{
                            backgroundColor: t.surface,
                            borderRadius: 12,
                            paddingVertical: 13,
                            paddingHorizontal: 16,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                        }}
                    >
                        <ActivityIndicator size='small' color={t.accent} />
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 14,
                                fontWeight: '600',
                            }}
                        >
                            {translate('party.lobby.waitingHost')}
                        </Text>
                    </View>
                )}

                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() => setIsLeaveConfirmVisible(true)}
                    style={{
                        alignSelf: 'center',
                        paddingVertical: 6,
                        paddingHorizontal: 14,
                    }}
                >
                    <Text
                        style={{
                            color: t.danger,
                            fontSize: 13,
                            fontWeight: '600',
                        }}
                    >
                        {translate('party.lobby.leaveButton')}
                    </Text>
                </TouchableOpacity>
            </View>

            <InviteFriendsModal
                visible={isInviteModalVisible}
                excludedUserIds={memberUserIds}
                onClose={() => setIsInviteModalVisible(false)}
                onInvite={handleInviteFriends}
            />

            <PartyCodeModal
                visible={isCodeModalVisible}
                code={activeParty.code}
                deepLink={activeParty.deepLink}
                onClose={() => setIsCodeModalVisible(false)}
            />

            <SelectPartyWorkoutModal
                visible={isWorkoutPickerVisible}
                title={translate('party.lobby.changeWorkout')}
                subtitle={translate('party.selectWorkout.subtitle')}
                workouts={workouts}
                selectedWorkoutId={activeParty.hostWorkoutId}
                isBusy={isUpdatingWorkout}
                errorMessage={errorMessage}
                onClose={() => setIsWorkoutPickerVisible(false)}
                onSelect={(workoutId) => void handleSelectWorkout(workoutId)}
            />

            <ConfirmModal
                visible={isLeaveConfirmVisible}
                title={translate('party.leaveConfirm.title')}
                message={translate('party.leaveConfirm.message')}
                confirmLabel={translate('party.leaveConfirm.confirm')}
                confirmVariant='danger'
                isBusy={isLeaving}
                onClose={() => setIsLeaveConfirmVisible(false)}
                onConfirm={() => void handleConfirmLeave()}
            />
        </View>
    )
}
