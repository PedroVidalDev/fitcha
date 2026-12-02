import { ConfirmModal } from '@/src/components/ConfirmModal'
import { WeeklyActivityCard } from '@/src/components/WeeklyActivityCard'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { RootStackParamList } from '@/src/router/types'
import { Ionicons } from '@expo/vector-icons'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useLayoutEffect } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { FriendHeaderCard } from './components/FriendHeaderCard'
import { FriendTopMachinesCard } from './components/FriendTopMachinesCard'
import { useFriendProfileScreen } from './hooks/useFriendProfileScreen'

type Route = RouteProp<RootStackParamList, 'FriendProfile'>
type Navigation = NativeStackNavigationProp<RootStackParamList, 'FriendProfile'>

export default function FriendProfileScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const route = useRoute<Route>()
    const navigation = useNavigation<Navigation>()
    const { friendId } = route.params

    const {
        summary,
        stats,
        isLoading,
        errorMessage,
        reload,
        isRemoveModalVisible,
        isRemoving,
        openRemoveModal,
        closeRemoveModal,
        confirmRemove,
    } = useFriendProfileScreen(friendId, () => navigation.goBack())

    useLayoutEffect(() => {
        if (summary?.friend.name) {
            navigation.setOptions({ title: summary.friend.name })
        }
    }, [navigation, summary?.friend.name])

    if (isLoading) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: t.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <ActivityIndicator size='large' color={t.accent} />
            </View>
        )
    }

    if (errorMessage || !summary || !stats) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: t.bg,
                    padding: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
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
                    {errorMessage ||
                        translate('friendProfile.errors.loadSummary')}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={reload}
                    style={{
                        backgroundColor: t.accent,
                        paddingHorizontal: 18,
                        paddingVertical: 11,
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
        )
    }

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 40,
                    gap: 16,
                }}
                showsVerticalScrollIndicator={false}
            >
                <FriendHeaderCard
                    name={summary.friend.name}
                    avatar={summary.friend.avatar}
                    friendsSinceLabel={stats.friendsSinceLabel}
                    lastWorkoutLabel={stats.lastWorkoutLabel}
                    streak={stats.streak}
                />

                <WeeklyActivityCard
                    days={stats.weekActivity}
                    stats={[
                        {
                            label: translate('home.stats.last7Title'),
                            value: `${stats.recentWorkoutDays}/7`,
                        },
                        {
                            label: translate('home.stats.monthTitle'),
                            value: `${stats.monthlyWorkoutDays}`,
                        },
                        {
                            label: translate(
                                'friendProfile.stats.sessionsTitle',
                            ),
                            value: `${summary.totalSessions}`,
                        },
                    ]}
                />

                <FriendTopMachinesCard machines={summary.topMachines} />

                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={openRemoveModal}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        borderRadius: 12,
                        paddingVertical: 13,
                        backgroundColor: t.dangerBg,
                        borderWidth: 1,
                        borderColor: t.danger + '35',
                    }}
                >
                    <Ionicons
                        name='person-remove-outline'
                        size={18}
                        color={t.danger}
                    />
                    <Text
                        style={{
                            color: t.danger,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {translate('friends.remove.title')}
                    </Text>
                </TouchableOpacity>
            </ScrollView>

            <ConfirmModal
                visible={isRemoveModalVisible}
                title={translate('friends.remove.title')}
                message={translate('friends.remove.message', {
                    name: summary.friend.name,
                })}
                confirmLabel={translate('friends.remove.confirm')}
                isBusy={isRemoving}
                onClose={closeRemoveModal}
                onConfirm={confirmRemove}
            />
        </View>
    )
}
