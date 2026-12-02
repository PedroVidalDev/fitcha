import { useAuth } from '@/src/contexts/AuthContext'
import { useI18n } from '@/src/contexts/I18nContext'
import { deleteUserAvatar, uploadUserAvatar } from '@/src/services/userProfile'
import * as ImagePicker from 'expo-image-picker'
import { useCallback, useState } from 'react'
import { Alert } from 'react-native'

export function useProfileAvatar() {
    const { setAvatar } = useAuth()
    const { t } = useI18n()

    const [isModalVisible, setIsModalVisible] = useState(false)
    const [isUpdating, setIsUpdating] = useState(false)

    const openModal = useCallback(() => {
        setIsModalVisible(true)
    }, [])

    const closeModal = useCallback(() => {
        if (isUpdating) return
        setIsModalVisible(false)
    }, [isUpdating])

    const uploadFromUri = useCallback(
        async (uri: string) => {
            try {
                setIsUpdating(true)
                const updatedUser = await uploadUserAvatar(uri)
                await setAvatar(updatedUser.avatar ?? '')
            } catch (error) {
                Alert.alert(
                    t('profile.avatar.errorTitle'),
                    error instanceof Error
                        ? error.message
                        : t('profile.avatar.uploadError'),
                )
            } finally {
                setIsUpdating(false)
            }
        },
        [setAvatar, t],
    )

    const pickFromGallery = useCallback(async () => {
        setIsModalVisible(false)

        const { status } =
            await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (status !== 'granted') {
            Alert.alert(
                t('detail.permission.title'),
                t('detail.permission.galleryMessage'),
            )
            return
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.75,
        })

        if (!result.canceled && result.assets[0]) {
            await uploadFromUri(result.assets[0].uri)
        }
    }, [t, uploadFromUri])

    const takePhoto = useCallback(async () => {
        setIsModalVisible(false)

        const { status } = await ImagePicker.requestCameraPermissionsAsync()
        if (status !== 'granted') {
            Alert.alert(
                t('detail.permission.title'),
                t('detail.permission.cameraMessage'),
            )
            return
        }

        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.75,
        })

        if (!result.canceled && result.assets[0]) {
            await uploadFromUri(result.assets[0].uri)
        }
    }, [t, uploadFromUri])

    const removePhoto = useCallback(async () => {
        setIsModalVisible(false)

        try {
            setIsUpdating(true)
            await deleteUserAvatar()
            await setAvatar('')
        } catch (error) {
            Alert.alert(
                t('profile.avatar.errorTitle'),
                error instanceof Error
                    ? error.message
                    : t('profile.avatar.deleteError'),
            )
        } finally {
            setIsUpdating(false)
        }
    }, [setAvatar, t])

    return {
        isAvatarModalVisible: isModalVisible,
        isUpdatingAvatar: isUpdating,
        openAvatarModal: openModal,
        closeAvatarModal: closeModal,
        takeAvatarPhoto: takePhoto,
        pickAvatarFromGallery: pickFromGallery,
        removeAvatarPhoto: removePhoto,
    }
}
