import { AppModal } from '@/src/components/AppModal'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useState } from 'react'
import {
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native'
import { type WorkoutFolderFormModalProps } from './types'

export function WorkoutFolderFormModal(props: WorkoutFolderFormModalProps) {
    const {
        visible,
        title,
        initialName = '',
        initialParentFolderId = null,
        parentFolderOptions = [],
        canChangeParent = true,
        submitLabel,
        onClose,
        onSubmit,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const [name, setName] = useState(initialName)
    const [selectedParentId, setSelectedParentId] = useState<number | null>(
        initialParentFolderId,
    )
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')

    useEffect(() => {
        if (!visible) return
        setName(initialName)
        setSelectedParentId(initialParentFolderId)
        setIsSubmitting(false)
        setErrorMessage('')
    }, [initialName, initialParentFolderId, visible])

    const handleSubmit = async () => {
        const trimmedName = name.trim()
        if (!trimmedName) {
            setErrorMessage(translate('week.folder.nameRequired'))
            return
        }

        try {
            setIsSubmitting(true)
            setErrorMessage('')
            await onSubmit(
                trimmedName,
                canChangeParent ? selectedParentId : null,
            )
            onClose()
        } catch (error) {
            setErrorMessage(
                error instanceof Error && error.message.trim()
                    ? error.message
                    : translate('week.folder.saveError'),
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    const showParentSection = parentFolderOptions.length > 0 || !canChangeParent

    return (
        <AppModal
            visible={visible}
            onClose={onClose}
            overlayPadding={16}
            compact
        >
            <Text
                style={{
                    color: t.accent,
                    fontSize: 20,
                    fontWeight: '800',
                    marginBottom: 16,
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
                {translate('week.folder.nameLabel')}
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
                }}
                placeholder={translate('week.folder.namePlaceholder')}
                placeholderTextColor={t.textDim}
                value={name}
                onChangeText={setName}
                maxLength={120}
                autoFocus
            />

            {showParentSection ? (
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
                        {translate('week.folder.parentLabel')}
                    </Text>

                    {!canChangeParent ? (
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 12,
                                lineHeight: 17,
                            }}
                        >
                            {translate('week.folder.parentLockedHint')}
                        </Text>
                    ) : (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ gap: 8 }}
                        >
                            <TouchableOpacity
                                activeOpacity={0.78}
                                onPress={() => setSelectedParentId(null)}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    paddingHorizontal: 12,
                                    paddingVertical: 8,
                                    borderRadius: 10,
                                    backgroundColor:
                                        selectedParentId === null
                                            ? t.accentSoft
                                            : t.inputBg,
                                    borderWidth: 1,
                                    borderColor:
                                        selectedParentId === null
                                            ? t.accent
                                            : t.border,
                                }}
                            >
                                <Text
                                    style={{
                                        color:
                                            selectedParentId === null
                                                ? t.accent
                                                : t.textMuted,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('week.folder.parentRoot')}
                                </Text>
                            </TouchableOpacity>

                            {parentFolderOptions.map((parentOption) => {
                                const isActive =
                                    selectedParentId === parentOption.id
                                return (
                                    <TouchableOpacity
                                        key={parentOption.id}
                                        activeOpacity={0.78}
                                        onPress={() =>
                                            setSelectedParentId(parentOption.id)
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
                                            maxWidth: 190,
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
                                            {parentOption.name}
                                        </Text>
                                    </TouchableOpacity>
                                )
                            })}
                        </ScrollView>
                    )}
                </View>
            ) : null}

            {errorMessage ? (
                <Text
                    style={{
                        color: t.danger,
                        fontSize: 12,
                        fontWeight: '600',
                        marginTop: 10,
                    }}
                >
                    {errorMessage}
                </Text>
            ) : null}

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
                                color: t.btnColor,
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
