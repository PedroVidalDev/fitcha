import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import {
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import { AppModal } from '../AppModal'
import { type ExerciseInstructionsModalProps } from './types'

export function ExerciseInstructionsModal(
    props: ExerciseInstructionsModalProps,
) {
    const { visible, exerciseName, description, instructions, onClose } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { height: viewportHeight } = useWindowDimensions()
    const maxListHeight = Math.max(
        Math.min(Math.round(viewportHeight * 0.52), 420),
        180,
    )

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 12,
                }}
            >
                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 11,
                            fontWeight: '800',
                            textTransform: 'uppercase',
                            letterSpacing: 0.6,
                        }}
                    >
                        {translate('exerciseInstructions.title')}
                    </Text>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                            marginTop: 3,
                        }}
                    >
                        {exerciseName}
                    </Text>
                </View>

                <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={onClose}
                    hitSlop={8}
                    accessibilityRole='button'
                    accessibilityLabel={translate('exerciseInstructions.close')}
                    style={{
                        width: 32,
                        height: 32,
                        borderRadius: 9,
                        backgroundColor: t.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons name='close' size={18} color={t.textPrimary} />
                </TouchableOpacity>
            </View>

            {description?.trim() ? (
                <View
                    style={{
                        backgroundColor: t.surface,
                        borderRadius: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        marginBottom: 14,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            lineHeight: 19,
                        }}
                    >
                        {description.trim()}
                    </Text>
                </View>
            ) : null}

            <ScrollView
                style={{ maxHeight: maxListHeight }}
                contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
                showsVerticalScrollIndicator={false}
                bounces={false}
            >
                {instructions.map((step, index) => (
                    <View
                        key={`${index}-${step.slice(0, 24)}`}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'flex-start',
                            gap: 10,
                            backgroundColor: t.surface,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: t.border,
                            padding: 12,
                        }}
                    >
                        <View
                            style={{
                                width: 24,
                                height: 24,
                                borderRadius: 12,
                                backgroundColor: t.accentSoft,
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
                                color: t.textPrimary,
                                fontSize: 14,
                                lineHeight: 20,
                            }}
                        >
                            {step}
                        </Text>
                    </View>
                ))}
            </ScrollView>

            <TouchableOpacity
                activeOpacity={0.82}
                onPress={onClose}
                style={{
                    marginTop: 16,
                    backgroundColor: t.accent,
                    borderRadius: 12,
                    paddingVertical: 12,
                    alignItems: 'center',
                }}
            >
                <Text
                    style={{
                        color: t.btnColor,
                        fontSize: 14,
                        fontWeight: '700',
                    }}
                >
                    {translate('exerciseInstructions.close')}
                </Text>
            </TouchableOpacity>
        </AppModal>
    )
}
