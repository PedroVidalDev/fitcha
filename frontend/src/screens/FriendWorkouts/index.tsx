import { ConfirmModal } from '@/src/components/ConfirmModal'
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
import { FriendWorkoutCard } from './components/FriendWorkoutCard'
import { useFriendWorkoutsScreen } from './hooks/useFriendWorkoutsScreen'

type Route = RouteProp<RootStackParamList, 'FriendWorkouts'>
type Navigation = NativeStackNavigationProp<
    RootStackParamList,
    'FriendWorkouts'
>

export default function FriendWorkoutsScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const route = useRoute<Route>()
    const navigation = useNavigation<Navigation>()
    const { friendId, friendName: routeFriendName } = route.params

    const {
        friendName,
        workouts,
        isLoading,
        errorMessage,
        reload,
        copyingWorkoutId,
        copyError,
        clearCopyError,
        copiedResult,
        clearCopiedResult,
        copyAllWorkouts,
        copySingleWorkout,
    } = useFriendWorkoutsScreen(friendId, routeFriendName)

    useLayoutEffect(() => {
        navigation.setOptions({
            title: friendName
                ? translate('friendWorkouts.title', { name: friendName })
                : translate('friendWorkouts.navTitle'),
        })
    }, [friendName, navigation, translate])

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

    if (errorMessage) {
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
                    {errorMessage}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => void reload()}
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

    const isCopyingAny = copyingWorkoutId !== null
    const isCopyingAll = copyingWorkoutId === 'all'

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <ScrollView
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 40,
                    gap: 14,
                }}
                showsVerticalScrollIndicator={false}
            >
                {workouts.length === 0 ? (
                    <View
                        style={{
                            backgroundColor: t.card,
                            borderRadius: 16,
                            borderWidth: 1,
                            borderColor: t.border,
                            padding: 24,
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <Ionicons
                            name='barbell-outline'
                            size={32}
                            color={t.textDim}
                        />
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                                textAlign: 'center',
                            }}
                        >
                            {translate('friendWorkouts.emptyTitle')}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
                                textAlign: 'center',
                            }}
                        >
                            {translate('friendWorkouts.emptyDescription', {
                                name: friendName,
                            })}
                        </Text>
                    </View>
                ) : (
                    <>
                        <View
                            style={{
                                backgroundColor: t.card,
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: t.border,
                                padding: 14,
                                gap: 12,
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <Ionicons
                                    name='folder-outline'
                                    size={18}
                                    color={t.accent}
                                />
                                <Text
                                    style={{
                                        flex: 1,
                                        color: t.textMuted,
                                        fontSize: 13,
                                        lineHeight: 18,
                                    }}
                                >
                                    {translate('friendWorkouts.copyHint', {
                                        name: friendName,
                                    })}
                                </Text>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.82}
                                disabled={isCopyingAny}
                                onPress={copyAllWorkouts}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    backgroundColor: t.accent,
                                    borderRadius: 11,
                                    paddingVertical: 12,
                                    opacity:
                                        isCopyingAny && !isCopyingAll
                                            ? 0.65
                                            : 1,
                                }}
                            >
                                {isCopyingAll ? (
                                    <ActivityIndicator
                                        size='small'
                                        color={t.btnColor}
                                    />
                                ) : (
                                    <Ionicons
                                        name='copy-outline'
                                        size={17}
                                        color={t.btnColor}
                                    />
                                )}
                                <Text
                                    style={{
                                        color: t.btnColor,
                                        fontSize: 14,
                                        fontWeight: '700',
                                    }}
                                >
                                    {isCopyingAll
                                        ? translate('friendWorkouts.copying')
                                        : translate('friendWorkouts.copyAll', {
                                              count: workouts.length,
                                          })}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {workouts.map((workout) => (
                            <FriendWorkoutCard
                                key={workout.id}
                                workout={workout}
                                isCopying={copyingWorkoutId === workout.id}
                                disableCopy={isCopyingAny}
                                onPressOpen={() =>
                                    navigation.navigate('FriendWorkoutDetail', {
                                        friendId,
                                        friendName,
                                        workout,
                                    })
                                }
                                onPressCopy={() =>
                                    copySingleWorkout(workout.id)
                                }
                            />
                        ))}
                    </>
                )}
            </ScrollView>

            <ConfirmModal
                visible={!!copiedResult}
                title={translate('friendWorkouts.copiedTitle')}
                message={translate(
                    copiedResult && copiedResult.copiedCount === 1
                        ? 'friendWorkouts.copiedMessageSingle'
                        : 'friendWorkouts.copiedMessageMultiple',
                    {
                        count: copiedResult?.copiedCount ?? 0,
                        folderName: copiedResult?.folder.name ?? friendName,
                    },
                )}
                confirmLabel={translate('friendWorkouts.goToWorkouts')}
                cancelLabel={translate('common.actions.close')}
                confirmVariant='accent'
                onClose={clearCopiedResult}
                onConfirm={() => {
                    clearCopiedResult()
                    navigation.navigate('MainTabs', { screen: 'Week' })
                }}
            />

            <ConfirmModal
                visible={!!copyError}
                title={translate('friendWorkouts.navTitle')}
                message={copyError}
                confirmLabel={translate('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={clearCopyError}
                onConfirm={clearCopyError}
            />
        </View>
    )
}
