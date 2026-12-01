import { CategoryBadge } from '@/src/components/CategoryBadge'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import {
    type WorkoutDraftFieldKey,
    type WorkoutExerciseItem,
    type WorkoutSetKey,
} from '../../types'
import { WorkoutDurationCard } from '../WorkoutDurationCard'

export type WorkoutExerciseCardProps = {
    item: WorkoutExerciseItem
    onChangeField: (
        machineId: string,
        field: WorkoutSetKey,
        draftField: WorkoutDraftFieldKey,
        value: string,
    ) => void
    onToggleConfirm: (machineId: string, field: WorkoutSetKey) => void
    onFillPrevious: (machineId: string, field: WorkoutSetKey) => void
    onDurationAction: (machineId: string) => void
    onOpenMenu: (item: WorkoutExerciseItem) => void
}

export function WorkoutExerciseCard(props: WorkoutExerciseCardProps) {
    const {
        item,
        onChangeField,
        onToggleConfirm,
        onFillPrevious,
        onDurationAction,
        onOpenMenu,
    } = props
    const { machine, seriesFields, durationConfig } = item
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            style={{
                backgroundColor: t.card,
                paddingTop: 16,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: t.border,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 16,
                    marginBottom: 12,
                    gap: 12,
                }}
            >
                {machine.photo ? (
                    <MachineImage
                        uri={machine.photo}
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: t.border,
                        }}
                    />
                ) : (
                    <View
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            backgroundColor: t.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='barbell-outline'
                            size={19}
                            color={t.accent}
                        />
                    </View>
                )}

                <View style={{ flex: 1 }}>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.accent,
                            fontSize: 16,
                            fontWeight: '700',
                        }}
                    >
                        {machine.name}
                    </Text>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 3,
                        }}
                    >
                        <CategoryBadge categoryKey={machine.categoryKey} />
                        {item.isComplete ? (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 3,
                                }}
                            >
                                <Ionicons
                                    name='checkmark-circle'
                                    size={14}
                                    color={t.success}
                                />
                            </View>
                        ) : null}
                    </View>
                </View>

                <TouchableOpacity
                    onPress={() => onOpenMenu(item)}
                    hitSlop={8}
                    style={{
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons
                        name='ellipsis-vertical'
                        size={19}
                        color={t.textMuted}
                    />
                </TouchableOpacity>
            </View>

            {machine.trackingType === 'duration' && durationConfig ? (
                <View style={{ paddingHorizontal: 16 }}>
                    <WorkoutDurationCard
                        config={durationConfig}
                        onAction={() => onDurationAction(machine.id)}
                    />
                </View>
            ) : (
                <View>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 16,
                            paddingVertical: 6,
                        }}
                    >
                        <Text
                            style={{
                                width: 38,
                                textAlign: 'center',
                                color: t.textDim,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {translate('workout.table.set')}
                        </Text>
                        <Text
                            style={{
                                flex: 1,
                                textAlign: 'center',
                                color: t.textDim,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {translate('workout.table.previous')}
                        </Text>
                        {machine.requiresWeight ? (
                            <Text
                                style={{
                                    width: 72,
                                    textAlign: 'center',
                                    color: t.textDim,
                                    fontSize: 11,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('workout.table.kg')}
                            </Text>
                        ) : null}
                        <Text
                            style={{
                                width: 64,
                                textAlign: 'center',
                                color: t.textDim,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {translate('workout.table.reps')}
                        </Text>
                        <View
                            style={{
                                width: 42,
                                alignItems: 'center',
                            }}
                        >
                            <Ionicons
                                name='checkmark'
                                size={14}
                                color={t.textDim}
                            />
                        </View>
                    </View>

                    {seriesFields.map((field) => (
                        <View
                            key={`${machine.id}-${field.key}`}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 16,
                                paddingVertical: 6,
                                backgroundColor: field.isConfirmed
                                    ? t.successBg
                                    : field.index % 2 === 0
                                      ? t.mode === 'light'
                                          ? '#FAFAFB'
                                          : 'rgba(255,255,255,0.02)'
                                      : 'transparent',
                            }}
                        >
                            <Text
                                style={{
                                    width: 38,
                                    textAlign: 'center',
                                    color: t.textPrimary,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {field.label}
                            </Text>

                            <TouchableOpacity
                                activeOpacity={0.7}
                                disabled={
                                    field.previousLabel === '—' ||
                                    field.isConfirmed
                                }
                                onPress={() =>
                                    onFillPrevious(machine.id, field.key)
                                }
                                style={{
                                    flex: 1,
                                    alignItems: 'center',
                                    paddingVertical: 4,
                                }}
                            >
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: field.isConfirmed
                                            ? t.textMuted
                                            : t.textDim,
                                        fontSize: 13,
                                        fontWeight: '500',
                                    }}
                                >
                                    {field.previousLabel}
                                </Text>
                            </TouchableOpacity>

                            {field.requiresWeight ? (
                                <View
                                    style={{
                                        width: 72,
                                        paddingHorizontal: 4,
                                    }}
                                >
                                    <TextInput
                                        value={field.weightValue}
                                        placeholder={
                                            field.weightPlaceholder || '0'
                                        }
                                        placeholderTextColor={t.textDim}
                                        keyboardType='numeric'
                                        onChangeText={(value) =>
                                            onChangeField(
                                                machine.id,
                                                field.key,
                                                'weight',
                                                value,
                                            )
                                        }
                                        style={{
                                            height: 34,
                                            borderRadius: 8,
                                            backgroundColor: field.isConfirmed
                                                ? 'transparent'
                                                : t.inputBg,
                                            color: t.textPrimary,
                                            fontSize: 15,
                                            fontWeight: '700',
                                            textAlign: 'center',
                                            paddingHorizontal: 4,
                                        }}
                                    />
                                </View>
                            ) : null}

                            <View
                                style={{
                                    width: 64,
                                    paddingHorizontal: 4,
                                }}
                            >
                                <TextInput
                                    value={field.repsValue}
                                    placeholder={field.repsPlaceholder || '0'}
                                    placeholderTextColor={t.textDim}
                                    keyboardType='numeric'
                                    onChangeText={(value) =>
                                        onChangeField(
                                            machine.id,
                                            field.key,
                                            'reps',
                                            value,
                                        )
                                    }
                                    style={{
                                        height: 34,
                                        borderRadius: 8,
                                        backgroundColor: field.isConfirmed
                                            ? 'transparent'
                                            : t.inputBg,
                                        color: t.textPrimary,
                                        fontSize: 15,
                                        fontWeight: '700',
                                        textAlign: 'center',
                                        paddingHorizontal: 4,
                                    }}
                                />
                            </View>

                            <View
                                style={{
                                    width: 42,
                                    alignItems: 'center',
                                }}
                            >
                                <TouchableOpacity
                                    activeOpacity={0.75}
                                    disabled={
                                        !field.isConfirmed && !field.canConfirm
                                    }
                                    onPress={() =>
                                        onToggleConfirm(machine.id, field.key)
                                    }
                                    style={{
                                        width: 30,
                                        height: 28,
                                        borderRadius: 7,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: field.isConfirmed
                                            ? t.success
                                            : t.surface,
                                        opacity:
                                            field.isConfirmed ||
                                            field.canConfirm
                                                ? 1
                                                : 0.45,
                                    }}
                                >
                                    <Ionicons
                                        name='checkmark'
                                        size={17}
                                        color={
                                            field.isConfirmed
                                                ? '#FFFFFF'
                                                : t.textMuted
                                        }
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                </View>
            )}
        </View>
    )
}
