import { ConfirmModal } from '@/src/components/ConfirmModal'
import { ExerciseImageGalleryModal } from '@/src/components/ExerciseImageGalleryModal'
import { resolveMachineImages } from '@/src/components/ExerciseImageGalleryModal/helpers'
import { MachineFriendsLeaderboard } from '@/src/components/MachineFriendsLeaderboard'
import { getCategoryByKey } from '@/src/constants/categories'
import { HistoryEntry } from '@/src/dtos/HistoryEntry'
import { RootStackParamList } from '@/src/router/types'
import { useMachineDetail } from '@/src/screens/Detail/hooks/useMachineDetail'
import { buildYouTubeTutorialUrl } from '@/src/screens/Workout/helpers'
import { Ionicons } from '@expo/vector-icons'
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as ImagePicker from 'expo-image-picker'
import { useCallback, useLayoutEffect, useState } from 'react'
import {
    Alert,
    Linking,
    Platform,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { HistoryTransferModal } from './components/HistoryTransferModal'
import { HistoryTransferTarget } from './components/HistoryTransferModal/types'
import { MachineHistorySection } from './components/MachineHistorySection'
import { MachinePhotoCard } from './components/MachinePhotoCard'
import { MachineRecordCard } from './components/MachineRecordCard'
import { PhotoModal } from './components/PhotoModal'
import { PhotoModalState } from './components/PhotoModal/types'
import { ProgressChartCard } from './components/ProgressChartCard'
import { TransferHistoryScopeModal } from './components/TransferHistoryScopeModal'

type Route = RouteProp<RootStackParamList, 'MachineDetail'>
type Navigation = NativeStackNavigationProp<RootStackParamList, 'MachineDetail'>
type DetailTab = 'summary' | 'history' | 'howto'

export default function MachineDetailScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { width } = useWindowDimensions()

    const route = useRoute<Route>()
    const navigation = useNavigation<Navigation>()
    const { machineId, catalogMachine } = route.params

    const {
        machine,
        isCatalogPreview,
        period,
        changePeriod,
        history,
        chartHistory,
        recordHistory,
        leaderboardEntries,
        historyPage,
        historyTotalPages,
        isHistoryLoading,
        isChartLoading,
        historyError,
        changeHistoryPage,
        updatePhoto,
        removePhoto,
        deleteHistoryEntry,
        transferHistory,
    } = useMachineDetail(machineId, catalogMachine)
    const photo = machine?.photo
    const galleryImages = resolveMachineImages(machine?.photo, machine?.images)
    const displayPhoto = galleryImages[0] ?? photo

    const [activeTab, setActiveTab] = useState<DetailTab>('summary')
    const [photoModal, setPhotoModal] = useState<PhotoModalState | null>(null)
    const [isImageGalleryVisible, setIsImageGalleryVisible] = useState(false)
    const [deleteTarget, setDeleteTarget] = useState<HistoryEntry | null>(null)
    const [deletingHistoryId, setDeletingHistoryId] = useState<string>()
    const [isTransferModalVisible, setIsTransferModalVisible] = useState(false)
    const [transferTarget, setTransferTarget] =
        useState<HistoryTransferTarget | null>(null)
    const [isTransferring, setIsTransferring] = useState(false)
    const [transferError, setTransferError] = useState('')

    const closePhotoModal = () => {
        setPhotoModal(null)
    }

    const openInfoModal = (title: string, message: string) => {
        setPhotoModal({
            title,
            message,
            hideCloseButton: true,
            actions: [
                {
                    label: translate('common.actions.close'),
                    icon: 'checkmark-circle-outline',
                    variant: 'accent',
                    onPress: closePhotoModal,
                },
            ],
        })
    }

    const pickFromGallery = async () => {
        const { status } =
            await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (status !== 'granted') {
            openInfoModal(
                translate('detail.permission.title'),
                translate('detail.permission.galleryMessage'),
            )
            return
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.7,
        })

        if (!result.canceled && result.assets[0]) {
            await updatePhoto(result.assets[0].uri)
        }
    }

    const takePhoto = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync()
        if (status !== 'granted') {
            openInfoModal(
                translate('detail.permission.title'),
                translate('detail.permission.cameraMessage'),
            )
            return
        }

        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.7,
        })

        if (!result.canceled && result.assets[0]) {
            await updatePhoto(result.assets[0].uri)
        }
    }

    const openSourceModal = () => {
        setPhotoModal({
            title: photo
                ? translate('detail.photo.change')
                : translate('detail.photo.add'),
            message: translate('detail.photo.sourceMessage'),
            actions: [
                {
                    label: translate('detail.photo.useCamera'),
                    icon: 'camera-outline',
                    variant: 'accent',
                    onPress: () => {
                        closePhotoModal()
                        void takePhoto()
                    },
                },
                {
                    label: translate('detail.photo.chooseGallery'),
                    icon: 'images-outline',
                    onPress: () => {
                        closePhotoModal()
                        void pickFromGallery()
                    },
                },
            ],
        })
    }

    const openRemovePhotoModal = () => {
        setPhotoModal({
            title: translate('detail.photo.removeTitle'),
            message: translate('detail.photo.removeMessage'),
            actions: [
                {
                    label: translate('detail.photo.removeAction'),
                    icon: 'trash-outline',
                    variant: 'danger',
                    onPress: () => {
                        closePhotoModal()
                        void removePhoto()
                    },
                },
            ],
        })
    }

    const openPhotoActionsModal = () => {
        if (!photo) {
            openSourceModal()
            return
        }

        setPhotoModal({
            title: translate('detail.photo.actionsTitle'),
            message: translate('detail.photo.actionsMessage'),
            actions: [
                {
                    label: translate('detail.photo.change'),
                    icon: 'swap-horizontal-outline',
                    onPress: openSourceModal,
                },
                {
                    label: translate('detail.photo.removeAction'),
                    icon: 'trash-outline',
                    variant: 'danger',
                    onPress: openRemovePhotoModal,
                },
            ],
        })
    }

    const handleOpenTransfer = useCallback(() => {
        if (history.length === 0 || isTransferring) return
        setTransferError('')
        setIsTransferModalVisible(true)
    }, [history.length, isTransferring])

    useLayoutEffect(() => {
        navigation.setOptions({
            ...(machine?.name ? { title: machine.name } : {}),
            headerRight: isCatalogPreview
                ? undefined
                : () => (
                      <TouchableOpacity
                          disabled={history.length === 0 || isTransferring}
                          accessibilityRole='button'
                          accessibilityLabel={translate(
                              'detail.transfer.headerAccessibilityLabel',
                          )}
                          onPress={handleOpenTransfer}
                          style={{
                              width: 34,
                              height: 34,
                              borderRadius: 10,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: t.surface,
                              marginRight: Platform.OS === 'web' ? 16 : 4,
                              opacity:
                                  history.length === 0 || isTransferring
                                      ? 0.4
                                      : 1,
                          }}
                      >
                          <Ionicons
                              name='swap-horizontal-outline'
                              size={19}
                              color={t.textPrimary}
                          />
                      </TouchableOpacity>
                  ),
        })
    }, [
        handleOpenTransfer,
        history.length,
        isCatalogPreview,
        isTransferring,
        machine?.name,
        navigation,
        t.surface,
        t.textPrimary,
        translate,
    ])

    const handleConfirmDelete = async () => {
        if (!deleteTarget || deletingHistoryId) return

        try {
            setDeletingHistoryId(deleteTarget.id)
            await deleteHistoryEntry(deleteTarget.id)
            setDeleteTarget(null)
        } catch (error) {
            Alert.alert(
                translate('detail.history.deleteErrorTitle'),
                error instanceof Error
                    ? error.message
                    : translate('services.history.deleteError'),
            )
        } finally {
            setDeletingHistoryId(undefined)
        }
    }

    const handleSelectTransferTarget = (target: HistoryTransferTarget) => {
        setIsTransferModalVisible(false)
        setTransferError('')
        setTransferTarget(target)
    }

    const handleTransfer = async (replaceInWorkouts: boolean) => {
        if (!transferTarget || isTransferring) return

        try {
            setIsTransferring(true)
            setTransferError('')
            const response = await transferHistory(
                transferTarget.kind === 'userMachine'
                    ? {
                          targetUserMachineId: transferTarget.id,
                          replaceInWorkouts,
                      }
                    : {
                          targetCatalogMachineId: transferTarget.id,
                          replaceInWorkouts,
                      },
            )

            setTransferTarget(null)
            navigation.replace('MachineDetail', {
                machineId: response.targetMachine.id,
            })
        } catch (error) {
            setTransferError(
                error instanceof Error
                    ? error.message
                    : translate('services.history.transferError'),
            )
        } finally {
            setIsTransferring(false)
        }
    }

    const handleOpenTutorial = async () => {
        if (!machine) return
        try {
            await Linking.openURL(buildYouTubeTutorialUrl(machine.name))
        } catch {
            Alert.alert(
                translate('workout.tutorial.errorTitle'),
                translate('workout.tutorial.errorMessage'),
            )
        }
    }

    if (!machine) return null

    const category = getCategoryByKey(machine.categoryKey)
    const chartWidth = Math.min(Math.max(width - 32, 260), 460)

    const tabs: { key: DetailTab; label: string }[] = [
        { key: 'summary', label: translate('detail.tabs.summary') },
        { key: 'history', label: translate('detail.tabs.history') },
        { key: 'howto', label: translate('detail.tabs.howTo') },
    ]

    return (
        <>
            <View style={{ flex: 1, backgroundColor: t.bg }}>
                <View
                    style={{
                        flexDirection: 'row',
                        backgroundColor: t.headerBg,
                        borderBottomWidth: 1,
                        borderBottomColor: t.border,
                    }}
                >
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                activeOpacity={0.75}
                                onPress={() => setActiveTab(tab.key)}
                                style={{
                                    flex: 1,
                                    alignItems: 'center',
                                    paddingVertical: 13,
                                    borderBottomWidth: 2,
                                    borderBottomColor: isActive
                                        ? t.accent
                                        : 'transparent',
                                }}
                            >
                                <Text
                                    style={{
                                        color: isActive
                                            ? t.accent
                                            : t.textMuted,
                                        fontSize: 14,
                                        fontWeight: isActive ? '700' : '500',
                                    }}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </View>

                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
                    showsVerticalScrollIndicator={false}
                >
                    {activeTab === 'summary' ? (
                        <>
                            {!isCatalogPreview || displayPhoto ? (
                                <MachinePhotoCard
                                    photo={displayPhoto}
                                    imageCount={galleryImages.length}
                                    machineName={machine.name}
                                    onPress={
                                        galleryImages.length > 0
                                            ? () =>
                                                  setIsImageGalleryVisible(true)
                                            : openPhotoActionsModal
                                    }
                                    onEditPhoto={
                                        isCatalogPreview
                                            ? undefined
                                            : openPhotoActionsModal
                                    }
                                />
                            ) : null}

                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 22,
                                    fontWeight: '700',
                                }}
                            >
                                {machine.name}
                            </Text>
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 13,
                                    marginTop: 4,
                                    marginBottom: 8,
                                }}
                            >
                                {translate('detail.muscleGroup')}:{' '}
                                {translate(category.labelKey)}
                            </Text>

                            <ProgressChartCard
                                machine={machine}
                                history={chartHistory}
                                period={period}
                                isLoading={isChartLoading}
                                onChangePeriod={(nextPeriod) =>
                                    void changePeriod(nextPeriod)
                                }
                                width={chartWidth}
                            />

                            <MachineRecordCard
                                machine={machine}
                                history={recordHistory}
                                width={chartWidth}
                            />

                            <MachineFriendsLeaderboard
                                entries={leaderboardEntries}
                                variant='card'
                                onPressFriend={(friendId) =>
                                    navigation.navigate('FriendProfile', {
                                        friendId,
                                    })
                                }
                            />
                        </>
                    ) : null}

                    {activeTab === 'history' ? (
                        <MachineHistorySection
                            machine={machine}
                            history={history}
                            period={period}
                            onChangePeriod={(nextPeriod) =>
                                void changePeriod(nextPeriod)
                            }
                            page={historyPage}
                            totalPages={historyTotalPages}
                            isLoading={isHistoryLoading}
                            errorMessage={historyError}
                            onChangePage={(page) =>
                                void changeHistoryPage(page)
                            }
                            deletingHistoryId={deletingHistoryId}
                            onRequestDelete={setDeleteTarget}
                        />
                    ) : null}

                    {activeTab === 'howto' ? (
                        <View style={{ gap: 14 }}>
                            {!isCatalogPreview || displayPhoto ? (
                                <MachinePhotoCard
                                    photo={displayPhoto}
                                    imageCount={galleryImages.length}
                                    machineName={machine.name}
                                    onPress={
                                        galleryImages.length > 0
                                            ? () =>
                                                  setIsImageGalleryVisible(true)
                                            : openPhotoActionsModal
                                    }
                                    onEditPhoto={
                                        isCatalogPreview
                                            ? undefined
                                            : openPhotoActionsModal
                                    }
                                />
                            ) : null}

                            <View
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    padding: 16,
                                    borderWidth: 1,
                                    borderColor: t.border,
                                    gap: 6,
                                }}
                            >
                                <Text
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 16,
                                        fontWeight: '700',
                                    }}
                                >
                                    {machine.name}
                                </Text>
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 14,
                                        lineHeight: 21,
                                    }}
                                >
                                    {machine.description?.trim() ||
                                        translate(
                                            'detail.howTo.emptyDescription',
                                        )}
                                </Text>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => void handleOpenTutorial()}
                                style={{
                                    backgroundColor: t.card,
                                    borderRadius: 14,
                                    padding: 16,
                                    borderWidth: 1,
                                    borderColor: t.border,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 14,
                                }}
                            >
                                <View
                                    style={{
                                        width: 44,
                                        height: 44,
                                        borderRadius: 12,
                                        backgroundColor: '#FF003318',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Ionicons
                                        name='logo-youtube'
                                        size={24}
                                        color='#FF0033'
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text
                                        style={{
                                            color: t.textPrimary,
                                            fontSize: 15,
                                            fontWeight: '700',
                                        }}
                                    >
                                        {translate('detail.howTo.watchVideo')}
                                    </Text>
                                    <Text
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 12,
                                            marginTop: 2,
                                        }}
                                    >
                                        {translate(
                                            'detail.howTo.watchVideoSubtitle',
                                        )}
                                    </Text>
                                </View>
                                <Ionicons
                                    name='open-outline'
                                    size={18}
                                    color={t.textDim}
                                />
                            </TouchableOpacity>

                            {machine.instructions &&
                            machine.instructions.length > 0 ? (
                                <View
                                    style={{
                                        backgroundColor: t.card,
                                        borderRadius: 14,
                                        padding: 16,
                                        borderWidth: 1,
                                        borderColor: t.border,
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
                                        {translate('detail.howTo.stepsTitle')}
                                    </Text>
                                    {machine.instructions.map((step, index) => (
                                        <View
                                            key={`${index}-${step.slice(0, 24)}`}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'flex-start',
                                                gap: 10,
                                            }}
                                        >
                                            <View
                                                style={{
                                                    width: 24,
                                                    height: 24,
                                                    borderRadius: 12,
                                                    backgroundColor:
                                                        t.accentSoft,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    marginTop: 1,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: t.accent,
                                                        fontSize: 12,
                                                        fontWeight: '800',
                                                    }}
                                                >
                                                    {index + 1}
                                                </Text>
                                            </View>
                                            <Text
                                                style={{
                                                    flex: 1,
                                                    color: t.textMuted,
                                                    fontSize: 14,
                                                    lineHeight: 20,
                                                }}
                                            >
                                                {step}
                                            </Text>
                                        </View>
                                    ))}
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                </ScrollView>
            </View>

            <PhotoModal
                photoModal={photoModal}
                closePhotoModal={closePhotoModal}
            />

            <ExerciseImageGalleryModal
                visible={isImageGalleryVisible}
                title={machine.name}
                images={galleryImages}
                onClose={() => setIsImageGalleryVisible(false)}
            />

            <ConfirmModal
                visible={!!deleteTarget}
                title={translate('detail.history.deleteTitle')}
                message={translate('detail.history.deleteMessage', {
                    date: deleteTarget?.label ?? '',
                })}
                confirmLabel={translate('detail.history.deleteConfirm')}
                isBusy={!!deletingHistoryId}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void handleConfirmDelete()}
            />

            <HistoryTransferModal
                visible={isTransferModalVisible}
                sourceMachine={machine}
                onClose={() => setIsTransferModalVisible(false)}
                onContinue={handleSelectTransferTarget}
            />

            <TransferHistoryScopeModal
                sourceName={machine.name}
                target={transferTarget}
                isBusy={isTransferring}
                errorMessage={transferError}
                onCancel={() => {
                    setTransferTarget(null)
                    setTransferError('')
                }}
                onTransfer={(replaceInWorkouts) =>
                    void handleTransfer(replaceInWorkouts)
                }
            />
        </>
    )
}
