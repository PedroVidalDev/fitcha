import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useMemo, useState } from 'react'
import {
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { flattenWorkoutFoldersWithPath } from '../../utils/workoutFolders'
import { AppModal } from '../AppModal'
import { WorkoutFormModalProps } from './types'

export function WorkoutFormModal(props: WorkoutFormModalProps) {
    const {
        visible,
        title,
        initialName = '',
        initialDescription = '',
        initialFolderId = null,
        folders = [],
        submitLabel,
        onClose,
        onSubmit,
    } = props

    const { t } = useTheme()
    const { t: translate } = useI18n()

    const [name, setName] = useState(initialName)
    const [description, setDescription] = useState(initialDescription)
    const [selectedFolderId, setSelectedFolderId] = useState<number | null>(
        initialFolderId,
    )
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')
    const btnColor = t.btnColor
    const folderOptions = useMemo(
        () => flattenWorkoutFoldersWithPath(folders),
        [folders],
    )

    useEffect(() => {
        if (!visible) return

        setName(initialName)
        setDescription(initialDescription)
        setSelectedFolderId(initialFolderId)
        setIsSubmitting(false)
        setErrorMessage('')
    }, [initialDescription, initialFolderId, initialName, visible])

    const handleSubmit = async () => {
        const trimmedName = name.trim()
        if (!trimmedName) {
            setErrorMessage(translate('workoutForm.nameRequired'))
            return
        }

        try {
            setIsSubmitting(true)
            setErrorMessage('')
            await onSubmit(trimmedName, description.trim(), selectedFolderId)
            onClose()
        } catch (error) {
            if (error instanceof Error && error.message.trim()) {
                setErrorMessage(error.message)
            } else {
                setErrorMessage(translate('workoutForm.genericError'))
            }
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <AppModal
            visible={visible}
            onClose={onClose}
            overlayPadding={16}
            compact
        >
            <ScrollView
                keyboardShouldPersistTaps='handled'
                contentContainerStyle={{ paddingBottom: 8 }}
                showsVerticalScrollIndicator={false}
            >
                <Text
                    style={{
                        color: t.accent,
                        fontSize: 20,
                        fontWeight: '800',
                        marginBottom: 18,
                    }}
                >
                    {title}
                </Text>

                <Text
                    style={{
                        color: t.textDim,
                        fontSize: 11,
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                        marginBottom: 6,
                    }}
                >
                    {translate('workoutForm.nameLabel')}
                </Text>
                <TextInput
                    style={{
                        backgroundColor: t.inputBg,
                        borderRadius: 12,
                        padding: 14,
                        color: t.textPrimary,
                        fontSize: 16,
                        borderWidth: 0.5,
                        borderColor: t.border,
                        marginBottom: 16,
                    }}
                    placeholder={translate('workoutForm.namePlaceholder')}
                    placeholderTextColor={t.textDim}
                    value={name}
                    onChangeText={setName}
                    autoFocus
                />

                <Text
                    style={{
                        color: t.textDim,
                        fontSize: 11,
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        letterSpacing: 1,
                        marginBottom: 6,
                    }}
                >
                    {translate('workoutForm.descriptionLabel')}
                </Text>
                <TextInput
                    style={{
                        backgroundColor: t.inputBg,
                        borderRadius: 12,
                        padding: 14,
                        color: t.textPrimary,
                        fontSize: 15,
                        borderWidth: 0.5,
                        borderColor: t.border,
                        minHeight: 112,
                        textAlignVertical: 'top',
                    }}
                    placeholder={translate(
                        'workoutForm.descriptionPlaceholder',
                    )}
                    placeholderTextColor={t.textDim}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                />

                {folders.length > 0 ? (
                    <View style={{ marginTop: 16 }}>
                        <Text
                            style={{
                                color: t.textDim,
                                fontSize: 11,
                                fontWeight: '700',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                                marginBottom: 8,
                            }}
                        >
                            {translate('workoutForm.folderLabel')}
                        </Text>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ gap: 8 }}
                        >
                            <TouchableOpacity
                                activeOpacity={0.78}
                                onPress={() => setSelectedFolderId(null)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    backgroundColor:
                                        selectedFolderId === null
                                            ? t.accentSoft
                                            : t.inputBg,
                                    borderWidth: 1,
                                    borderColor:
                                        selectedFolderId === null
                                            ? t.accent
                                            : t.border,
                                }}
                            >
                                <Text
                                    style={{
                                        color:
                                            selectedFolderId === null
                                                ? t.accent
                                                : t.textMuted,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('workoutForm.noFolder')}
                                </Text>
                            </TouchableOpacity>

                            {folderOptions.map(({ folder, label }) => {
                                const isActive = selectedFolderId === folder.id
                                return (
                                    <TouchableOpacity
                                        key={folder.id}
                                        activeOpacity={0.78}
                                        onPress={() =>
                                            setSelectedFolderId(folder.id)
                                        }
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            paddingHorizontal: 12,
                                            paddingVertical: 8,
                                            borderRadius: 10,
                                            backgroundColor: isActive
                                                ? t.accentSoft
                                                : t.inputBg,
                                            borderWidth: 1,
                                            borderColor: isActive
                                                ? t.accent
                                                : t.border,
                                            maxWidth: 220,
                                        }}
                                    >
                                        <Ionicons
                                            name='folder-outline'
                                            size={14}
                                            color={
                                                isActive
                                                    ? t.accent
                                                    : t.textMuted
                                            }
                                        />
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                color: isActive
                                                    ? t.accent
                                                    : t.textPrimary,
                                                fontSize: 13,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {label}
                                        </Text>
                                    </TouchableOpacity>
                                )
                            })}
                        </ScrollView>
                    </View>
                ) : null}

                {errorMessage ? (
                    <Text
                        style={{
                            color: '#EF5350',
                            fontSize: 12,
                            fontWeight: '600',
                            marginTop: 10,
                        }}
                    >
                        {errorMessage}
                    </Text>
                ) : null}
            </ScrollView>

            <View
                style={{
                    flexDirection: 'row',
                    justifyContent: 'flex-end',
                    gap: 12,
                    marginTop: 18,
                }}
            >
                <TouchableOpacity onPress={onClose} style={{ padding: 12 }}>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 15,
                            fontWeight: '600',
                        }}
                    >
                        {translate('common.actions.cancel')}
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={() => void handleSubmit()}
                    activeOpacity={0.75}
                    disabled={isSubmitting}
                    style={{ opacity: isSubmitting ? 0.7 : 1 }}
                >
                    <LinearGradient
                        colors={t.gradientAccent}
                        style={{
                            paddingHorizontal: 24,
                            paddingVertical: 12,
                            borderRadius: 12,
                        }}
                    >
                        <Text
                            style={{
                                color: btnColor,
                                fontSize: 15,
                                fontWeight: '800',
                            }}
                        >
                            {isSubmitting
                                ? translate('workoutForm.saving')
                                : submitLabel}
                        </Text>
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </AppModal>
    )
}
