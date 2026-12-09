import { Ionicons } from '@expo/vector-icons'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import {
    NavigationContainer,
    useNavigationContainerRef,
} from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import * as Notifications from 'expo-notifications'
import { useCallback, useEffect, useState } from 'react'
import {
    ActivityIndicator,
    Alert,
    Linking,
    Platform,
    TouchableOpacity,
    View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ConfirmModal } from '../components/ConfirmModal'
import { ProfileShortcutButton } from '../components/ProfileShortcutButton'
import { useAuth } from '../contexts/AuthContext'
import { useI18n } from '../contexts/I18nContext'
import { useTheme } from '../contexts/ThemeContext'
import { getInstalledAppVersion } from '../services/appRelease'
import {
    applyOtaUpdate,
    AvailableAppUpdate,
    resolveAvailableAppUpdate,
} from '../services/appUpdate'
import {
    acknowledgeRestReadyFromNotification,
    configureWorkoutNotificationChannelsAndCategories,
    REST_ACTION_READY_ID,
} from '../services/workoutNotifications'

import DayScreen from '../screens/Day'
import CustomMachinesScreen from '../screens/CustomMachines'
import FriendProfileScreen from '../screens/FriendProfile'
import FriendWorkoutDetailScreen from '../screens/FriendWorkoutDetail'
import FriendWorkoutsScreen from '../screens/FriendWorkouts'
import FriendsScreen from '../screens/Friends'
import HomeScreen from '../screens/Home'
import LoginScreen from '../screens/Login'
import PartyLobbyScreen from '../screens/PartyLobby'
import PartySummaryScreen from '../screens/PartySummary'
import ProfileScreen from '../screens/Profile'
import ProfilePermissionsScreen from '../screens/ProfilePermissions'
import ProfilePreferencesScreen from '../screens/ProfilePreferences'
import ProfileSecurityScreen from '../screens/ProfileSecurity'
import ProgressAnalysisDetailScreen from '../screens/ProgressAnalysisDetail'
import ProgressAnalysisHistoryScreen from '../screens/ProgressAnalysisHistory'
import RegisterScreen from '../screens/Register'
import WeekScreen from '../screens/Week'
import WorkoutScreen from '../screens/Workout'

import MachineDetailScreen from '../screens/Detail'
import { MainTabParamList, RootStackParamList } from './types'
import { TAB_ICONS } from './consts'

const Stack = createNativeStackNavigator<RootStackParamList>()
const Tab = createBottomTabNavigator<MainTabParamList>()

function MainTabsNavigator() {
    const { t, toggle } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()
    const tabBarBottomPadding = Math.max(insets.bottom, 8)

    const renderThemeToggle = () => (
        <TouchableOpacity
            onPress={toggle}
            activeOpacity={0.7}
            accessibilityRole='button'
            accessibilityLabel={translate('profile.theme.title')}
            style={{
                marginRight: 16,
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: t.surface,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <Ionicons
                name={t.mode === 'dark' ? 'sunny-outline' : 'moon-outline'}
                size={18}
                color={t.textPrimary}
            />
        </TouchableOpacity>
    )

    return (
        <Tab.Navigator
            screenOptions={({ route }) => ({
                headerStyle: {
                    backgroundColor: t.headerBg,
                    borderBottomColor: t.border,
                    borderBottomWidth: 1,
                },
                headerTintColor: t.textPrimary,
                headerTitleStyle: {
                    fontWeight: '700',
                    fontSize: 17,
                    color: t.textPrimary,
                },
                headerTitleAlign: 'center',
                headerShadowVisible: false,
                headerRight: renderThemeToggle,
                sceneStyle: { backgroundColor: t.bg },
                tabBarShowLabel: true,
                tabBarHideOnKeyboard: true,
                tabBarActiveTintColor: t.accent,
                tabBarInactiveTintColor: t.textDim,
                tabBarLabelStyle: {
                    fontSize: 11,
                    fontWeight: '600',
                    marginTop: 2,
                },
                tabBarStyle: {
                    backgroundColor: t.headerBg,
                    borderTopColor: t.border,
                    borderTopWidth: 1,
                    paddingTop: 6,
                    paddingBottom: tabBarBottomPadding,
                    height: 54 + tabBarBottomPadding,
                },
                tabBarIcon: ({ color, focused }) => {
                    const icon = TAB_ICONS[route.name]

                    return (
                        <Ionicons
                            name={focused ? icon.active : icon.inactive}
                            size={22}
                            color={color}
                        />
                    )
                },
            })}
        >
            <Tab.Screen
                name='Home'
                component={HomeScreen}
                options={{
                    title: 'Fitcha',
                    tabBarLabel: translate('navigation.home'),
                    tabBarAccessibilityLabel: translate('navigation.home'),
                }}
            />
            <Tab.Screen
                name='Week'
                component={WeekScreen}
                options={{
                    title: translate('navigation.workouts'),
                    tabBarLabel: translate('navigation.workouts'),
                    tabBarAccessibilityLabel: translate('navigation.workouts'),
                }}
            />
            <Tab.Screen
                name='CustomMachines'
                component={CustomMachinesScreen}
                options={{
                    title: translate('navigation.machines'),
                    tabBarLabel: translate('navigation.machines'),
                    tabBarAccessibilityLabel: translate('navigation.machines'),
                }}
            />
            <Tab.Screen
                name='Profile'
                component={ProfileScreen}
                options={{
                    title: translate('navigation.profile'),
                    tabBarLabel: translate('navigation.profile'),
                    tabBarAccessibilityLabel: translate('navigation.account'),
                }}
            />
        </Tab.Navigator>
    )
}

export function AppNavigator() {
    const {
        user,
        isLoading,
        isSessionExpiredNoticeVisible,
        dismissSessionExpiredNotice,
    } = useAuth()
    const { t } = useTheme()
    const { locale, t: translate } = useI18n()
    const navigationRef = useNavigationContainerRef<RootStackParamList>()
    const [availableUpdate, setAvailableUpdate] =
        useState<AvailableAppUpdate | null>(null)
    const [isApplyingUpdate, setIsApplyingUpdate] = useState(false)
    const currentVersion = getInstalledAppVersion()

    const handleNotificationResponse = useCallback(
        (response: Notifications.NotificationResponse | null) => {
            if (!response) return

            if (response.actionIdentifier === REST_ACTION_READY_ID) {
                void acknowledgeRestReadyFromNotification()
                return
            }

            const data = response.notification.request.content.data as
                | {
                      type?: string
                      workoutId?: number
                      partyId?: string | null
                  }
                | undefined

            if (
                !data ||
                (data.type !== 'ongoing_workout' &&
                    data.type !== 'rest_finished')
            ) {
                return
            }

            if (!user || !navigationRef.isReady()) return

            const currentRouteName = navigationRef.getCurrentRoute()?.name
            if (currentRouteName === 'Workout') return

            const workoutId =
                typeof data.workoutId === 'number' ? data.workoutId : 0
            const partyId =
                typeof data.partyId === 'string' && data.partyId.trim()
                    ? data.partyId
                    : undefined

            if (workoutId > 0 || partyId) {
                navigationRef.navigate('Workout', {
                    workoutId,
                    ...(partyId ? { partyId } : { resume: true }),
                })
            }
        },
        [navigationRef, user],
    )

    useEffect(() => {
        if (Platform.OS === 'web') return
        void configureWorkoutNotificationChannelsAndCategories()
    }, [locale])

    useEffect(() => {
        if (Platform.OS === 'web') return

        void Notifications.getLastNotificationResponseAsync()
            .then((lastResponse) => {
                handleNotificationResponse(lastResponse)
            })
            .catch(() => {})

        const subscription =
            Notifications.addNotificationResponseReceivedListener(
                (response) => {
                    handleNotificationResponse(response)
                },
            )

        return () => {
            subscription.remove()
        }
    }, [handleNotificationResponse])

    useEffect(() => {
        let isMounted = true

        const checkForAppUpdate = async () => {
            try {
                const nextUpdate = await resolveAvailableAppUpdate()
                if (!isMounted) return

                setAvailableUpdate(nextUpdate)
            } catch {
                if (!isMounted) return
                setAvailableUpdate(null)
            }
        }

        void checkForAppUpdate()

        return () => {
            isMounted = false
        }
    }, [currentVersion])

    const isUpdateRequired =
        availableUpdate?.kind === 'native' && availableUpdate.required

    const closeAvailableUpdate = () => {
        if (isUpdateRequired || isApplyingUpdate) return
        setAvailableUpdate(null)
    }

    const handleConfirmUpdate = async () => {
        if (!availableUpdate || isApplyingUpdate) return

        if (availableUpdate.kind === 'ota') {
            try {
                setIsApplyingUpdate(true)
                const didApplyUpdate = await applyOtaUpdate()
                if (!didApplyUpdate) {
                    setAvailableUpdate(null)
                }
            } catch (error) {
                Alert.alert(
                    translate('appUpdate.errorTitle'),
                    translate('appUpdate.otaErrorMessage'),
                )
                console.warn(
                    'Nao foi possivel aplicar a atualizacao OTA.',
                    error,
                )
            } finally {
                setIsApplyingUpdate(false)
            }

            return
        }

        if (!availableUpdate.release.releaseUrl) return

        try {
            await Linking.openURL(availableUpdate.release.releaseUrl)
            if (!availableUpdate.required) {
                setAvailableUpdate(null)
            }
        } catch (error) {
            console.warn('Nao foi possivel abrir a pagina de release.', error)
        }
    }

    const updateNoticeModal = (
        <ConfirmModal
            visible={!!availableUpdate}
            title={translate(
                availableUpdate?.kind === 'ota'
                    ? 'appUpdate.otaTitle'
                    : 'appUpdate.title',
            )}
            message={
                availableUpdate?.kind === 'ota'
                    ? translate('appUpdate.otaMessage')
                    : translate(
                          isUpdateRequired
                              ? 'appUpdate.requiredMessage'
                              : 'appUpdate.message',
                          {
                              latestVersion:
                                  availableUpdate?.kind === 'native'
                                      ? availableUpdate.release.latestVersion
                                      : currentVersion,
                              currentVersion,
                          },
                      )
            }
            confirmLabel={translate(
                availableUpdate?.kind === 'ota' && isApplyingUpdate
                    ? 'appUpdate.otaApplying'
                    : availableUpdate?.kind === 'ota'
                      ? 'appUpdate.otaConfirm'
                      : 'appUpdate.confirm',
            )}
            cancelLabel={translate('appUpdate.cancel')}
            hideCancel={isUpdateRequired}
            isBusy={isApplyingUpdate}
            confirmVariant='accent'
            onClose={closeAvailableUpdate}
            onConfirm={() => void handleConfirmUpdate()}
        />
    )

    if (isLoading) {
        return (
            <>
                <View
                    style={{
                        flex: 1,
                        justifyContent: 'center',
                        alignItems: 'center',
                        backgroundColor: t.bg,
                    }}
                >
                    <ActivityIndicator size='large' color={t.accent} />
                </View>

                {updateNoticeModal}
            </>
        )
    }

    const HeaderActions = () => <ProfileShortcutButton />

    return (
        <>
            <NavigationContainer
                ref={navigationRef}
                theme={{
                    dark: t.mode === 'dark',
                    colors: {
                        primary: t.accent,
                        background: t.bg,
                        card: t.headerBg,
                        text: t.textPrimary,
                        border: t.border,
                        notification: t.accent,
                    },
                    fonts: {
                        regular: { fontFamily: 'System', fontWeight: '400' },
                        medium: { fontFamily: 'System', fontWeight: '500' },
                        bold: { fontFamily: 'System', fontWeight: '700' },
                        heavy: { fontFamily: 'System', fontWeight: '900' },
                    },
                }}
            >
                <Stack.Navigator
                    screenOptions={{
                        headerStyle: { backgroundColor: t.headerBg },
                        headerTintColor: t.textPrimary,
                        headerTitleStyle: {
                            fontWeight: '700',
                            fontSize: 17,
                            color: t.textPrimary,
                        },
                        headerTitleAlign: 'center',
                        headerShadowVisible: false,
                        contentStyle: { backgroundColor: t.bg },
                        animation: 'slide_from_right',
                    }}
                >
                    {user ? (
                        <>
                            <Stack.Screen
                                name='MainTabs'
                                component={MainTabsNavigator}
                                options={{ headerShown: false }}
                            />

                            <Stack.Screen
                                name='Day'
                                component={DayScreen}
                                options={{
                                    title: translate('day.title'),
                                    headerRight: HeaderActions,
                                }}
                            />

                            <Stack.Screen
                                name='MachineDetail'
                                component={MachineDetailScreen}
                                options={{
                                    title: translate(
                                        'navigation.machineDetail',
                                    ),
                                    headerRight: HeaderActions,
                                }}
                            />

                            <Stack.Screen
                                name='Workout'
                                component={WorkoutScreen}
                                options={{
                                    headerShown: false,
                                    animation: 'slide_from_bottom',
                                    gestureEnabled: false,
                                }}
                            />

                            <Stack.Screen
                                name='PartyLobby'
                                component={PartyLobbyScreen}
                                options={{
                                    title: translate('party.lobby.title'),
                                }}
                            />

                            <Stack.Screen
                                name='PartySummary'
                                component={PartySummaryScreen}
                                options={{
                                    title: translate('party.summary.navTitle'),
                                    headerBackVisible: false,
                                    gestureEnabled: false,
                                }}
                            />

                            <Stack.Screen
                                name='ProfilePreferences'
                                component={ProfilePreferencesScreen}
                                options={{
                                    title: translate(
                                        'profile.preferences.title',
                                    ),
                                }}
                            />

                            <Stack.Screen
                                name='ProfilePermissions'
                                component={ProfilePermissionsScreen}
                                options={{
                                    title: translate(
                                        'profile.permissions.title',
                                    ),
                                }}
                            />

                            <Stack.Screen
                                name='ProfileSecurity'
                                component={ProfileSecurityScreen}
                                options={{
                                    title: translate('profile.form.title'),
                                }}
                            />

                            <Stack.Screen
                                name='Friends'
                                component={FriendsScreen}
                                options={{
                                    title: translate('friends.title'),
                                }}
                            />

                            <Stack.Screen
                                name='FriendProfile'
                                component={FriendProfileScreen}
                                options={{
                                    title: translate('friendProfile.title'),
                                }}
                            />

                            <Stack.Screen
                                name='FriendWorkouts'
                                component={FriendWorkoutsScreen}
                                options={{
                                    title: translate('friendWorkouts.navTitle'),
                                }}
                            />

                            <Stack.Screen
                                name='FriendWorkoutDetail'
                                component={FriendWorkoutDetailScreen}
                                options={{
                                    title: translate(
                                        'friendWorkoutDetail.navTitle',
                                    ),
                                }}
                            />

                            <Stack.Screen
                                name='ProgressAnalysisHistory'
                                component={ProgressAnalysisHistoryScreen}
                                options={{
                                    title: translate(
                                        'progressAnalysis.history.title',
                                    ),
                                }}
                            />

                            <Stack.Screen
                                name='ProgressAnalysisDetail'
                                component={ProgressAnalysisDetailScreen}
                                options={{
                                    title: translate(
                                        'progressAnalysis.detail.navTitle',
                                    ),
                                }}
                            />
                        </>
                    ) : (
                        <>
                            <Stack.Screen
                                name='Login'
                                component={LoginScreen}
                                options={{ headerShown: false }}
                            />
                            <Stack.Screen
                                name='Register'
                                component={RegisterScreen}
                                options={{ headerShown: false }}
                            />
                        </>
                    )}
                </Stack.Navigator>
            </NavigationContainer>

            <ConfirmModal
                visible={!user && isSessionExpiredNoticeVisible}
                title={translate('auth.sessionExpired.title')}
                message={translate('auth.sessionExpired.message')}
                confirmLabel={translate('common.actions.understand')}
                hideCancel
                confirmVariant='accent'
                onClose={dismissSessionExpiredNotice}
                onConfirm={dismissSessionExpiredNotice}
            />

            {updateNoticeModal}
        </>
    )
}
