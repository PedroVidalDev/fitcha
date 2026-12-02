import { CategoryBadge } from '@/src/components/CategoryBadge'
import { resolveMachineImages } from '@/src/components/ExerciseImageGalleryModal/helpers'
import { MachineFriendsLeaderboard } from '@/src/components/MachineFriendsLeaderboard'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { MachineLeaderboardEntry } from '@/src/dtos/Friend'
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
    position: number
    total: number
    leaderboardEntries?: MachineLeaderboardEntry[]
    onChangeField: (
        machineId: string,
        field: WorkoutSetKey,
        draftField: WorkoutDraftFieldKey,
        value: string,
    ) => void
    onToggleConfirm: (machineId: string, field: WorkoutSetKey) => void
    onFillPrevious: (machineId: string, field: WorkoutSetKey) => void
    onDurationAction: (machineId: string) => void
    onOpenImages: (machine: WorkoutExerciseItem['machine']) => void
    onOpenInstructions: (machine: WorkoutExerciseItem['machine']) => void
    onOpenTutorial: (machineName: string) => void
    onOpenMenu: (item: WorkoutExerciseItem) => void
}

export function WorkoutExerciseCard(props: WorkoutExerciseCardProps) {
    const {
        item,
        position,
        total,
        leaderboardEntries = [],
        onChangeField,
        onToggleConfirm,
        onFillPrevious,
        onDurationAction,
        onOpenImages,
        onOpenInstructions,
        onOpenTutorial,
        onOpenMenu,
    } = props
    const { machine, seriesFields, durationConfig } = item
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const hasInstructions = Boolean(
        machine.instructions && machine.instructions.length > 0,
    )
    const galleryImages = resolveMachineImages(machine.photo, machine.images)
    const heroPhoto = galleryImages[0]

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: t.border,
                overflow: 'hidden',
            }}
        >
            {heroPhoto ? (
                <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => onOpenImages(machine)}
                    accessibilityRole='button'
                    accessibilityLabel={translate(
                        'imageGallery.expandAccessibility',
                        { name: machine.name },
                    )}
                    style={{
                        borderBottomWidth: 1,
                        borderBottomColor: t.border,
                        position: 'relative',
                    }}
                >
                    <MachineImage
                        uri={heroPhoto}
                        priority='high'
                        style={{
                            width: '100%',
                            height: 164,
                        }}
                    />
                    <View
                        style={{
                            position: 'absolute',
                            right: 10,
                            bottom: 10,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 9,
                            paddingVertical: 5,
                            borderRadius: 999,
                            backgroundColor: 'rgba(0, 0, 0, 0.65)',
                        }}
                    >
                        <Ionicons
                            name='expand-outline'
                            size={13}
                            color='#FFFFFF'
                        />
                        {galleryImages.length > 1 ? (
                            <Text
                                style={{
                                    color: '#FFFFFF',
                                    fontSize: 11,
                                    fontWeight: '700',
                                }}
                            >
                                1/{galleryImages.length}
                            </Text>
                        ) : null}
                    </View>
                </TouchableOpacity>
            ) : null}

            <View
                style={{
                    paddingHorizontal: 16,
                    paddingTop: 16,
                    paddingBottom: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: t.border,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 12,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 12,
                            flex: 1,
                        }}
                    >
                        {!heroPhoto ? (
                            <View
                                style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 12,
                                    backgroundColor: t.accentSoft,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Ionicons
                                    name='barbell-outline'
                                    size={22}
                                    color={t.accent}
                                />
                            </View>
                        ) : null}

                        <View style={{ flex: 1 }}>
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('workout.exerciseProgress', {
                                    current: position,
                                    total,
                                })}
                            </Text>
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 19,
                                    fontWeight: '700',
                                    marginTop: 2,
                                }}
                            >
                                {machine.name}
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        onPress={() => onOpenMenu(item)}
                        hitSlop={8}
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 9,
                            backgroundColor: t.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='ellipsis-horizontal'
                            size={19}
                            color={t.textPrimary}
                        />
                    </TouchableOpacity>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 12,
                        gap: 10,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                        }}
                    >
                        <CategoryBadge categoryKey={machine.categoryKey} />
                        {item.isComplete ? (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 4,
                                    backgroundColor: t.successBg,
                                    paddingHorizontal: 8,
                                    paddingVertical: 3,
                                    borderRadius: 6,
                                }}
                            >
                                <Ionicons
                                    name='checkmark-circle'
                                    size={13}
                                    color={t.success}
                                />
                                <Text
                                    style={{
                                        color: t.success,
                                        fontSize: 11,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('workout.series.confirmedState')}
                                </Text>
                            </View>
                        ) : null}
                    </View>

                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 8,
                        }}
                    >
                        {hasInstructions ? (
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => onOpenInstructions(machine)}
                                accessibilityRole='button'
                                accessibilityLabel={translate(
                                    'exerciseInstructions.accessibilityLabel',
                                    { name: machine.name },
                                )}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 5,
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: 8,
                                    backgroundColor: t.surface,
                                }}
                            >
                                <Ionicons
                                    name='list-outline'
                                    size={15}
                                    color={t.accent}
                                />
                                <Text
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 12,
                                        fontWeight: '600',
                                    }}
                                >
                                    {translate('exerciseInstructions.cta')}
                                </Text>
                            </TouchableOpacity>
                        ) : null}

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => onOpenTutorial(machine.name)}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: 8,
                                backgroundColor: t.surface,
                            }}
                        >
                            <Ionicons
                                name='logo-youtube'
                                size={15}
                                color='#FF0033'
                            />
                            <Text
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 12,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('workout.tutorial.cta')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {machine.description?.trim() ? (
                    <View
                        style={{
                            marginTop: 12,
                            backgroundColor: t.surface,
                            borderRadius: 10,
                            paddingHorizontal: 12,
                            paddingVertical: 10,
                        }}
                    >
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
                            }}
                        >
                            {machine.description.trim()}
                        </Text>
                    </View>
                ) : null}

                <MachineFriendsLeaderboard
                    entries={leaderboardEntries}
                    variant='compact'
                />
            </View>

            {machine.trackingType === 'duration' && durationConfig ? (
                <View style={{ padding: 16 }}>
                    <WorkoutDurationCard
                        config={durationConfig}
                        onAction={() => onDurationAction(machine.id)}
                    />
                </View>
            ) : (
                <View style={{ paddingTop: 10, paddingBottom: 10 }}>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingHorizontal: 14,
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
                                paddingHorizontal: 14,
                                paddingVertical: 8,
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
                                    fontSize: 15,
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
                                            height: 36,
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
                                        height: 36,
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
                                        width: 32,
                                        height: 30,
                                        borderRadius: 8,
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
                                        size={18}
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
