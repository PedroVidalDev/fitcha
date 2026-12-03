import { CategoryBadge } from '@/src/components/CategoryBadge'
import { resolveMachineImages } from '@/src/components/ExerciseImageGalleryModal/helpers'
import { MachineImage } from '@/src/components/MachineImage'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { formatTime } from '../../helpers'
import { WORKOUT_SET_KEYS } from '../../types'
import { FriendLiveWorkoutViewProps } from './types'

export function FriendLiveWorkoutView(props: FriendLiveWorkoutViewProps) {
    const { member, exercises, onBackToMyWorkout } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const live = member.liveState
    const friendCurrentIdx = Math.max(
        0,
        Math.min(
            live?.currentExerciseIndex ?? 0,
            Math.max(0, exercises.length - 1),
        ),
    )
    const [selectedIdx, setSelectedIdx] = useState(friendCurrentIdx)
    const [pinnedManual, setPinnedManual] = useState(false)

    // Reset manual override when switching to a different friend
    useEffect(() => {
        setPinnedManual(false)
        setSelectedIdx(friendCurrentIdx)
    }, [member.userId, friendCurrentIdx])

    // Auto-follow the friend's current exercise unless user manually tapped another pill
    useEffect(() => {
        if (!pinnedManual) {
            setSelectedIdx(friendCurrentIdx)
        }
    }, [friendCurrentIdx, pinnedManual])

    const exercise = exercises[selectedIdx] ?? exercises[0] ?? null
    const progress = exercise
        ? live?.progressByExercise?.[exercise.exerciseKey]
        : undefined
    const heroPhoto = exercise
        ? resolveMachineImages(exercise.photo, exercise.images)[0]
        : undefined

    const isFinished = member.status === 'finished'
    const displayVolume = isFinished
        ? member.summaryVolume
        : (live?.totalVolume ?? 0)
    const displaySets = isFinished
        ? member.summarySets
        : (live?.totalConfirmedSets ?? 0)
    const kgUnit = translate('common.units.kg')

    return (
        <View style={{ flex: 1 }}>
            <View
                style={{
                    backgroundColor: t.headerBg,
                    borderBottomWidth: 1,
                    borderBottomColor: t.border,
                    paddingVertical: 10,
                }}
            >
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingHorizontal: 16,
                        gap: 8,
                        alignItems: 'center',
                    }}
                >
                    {exercises.map((item, index) => {
                        const isSelected = index === selectedIdx
                        const isFriendHere =
                            !isFinished && index === friendCurrentIdx
                        const itemComplete =
                            live?.progressByExercise?.[item.exerciseKey]
                                ?.isComplete ?? false

                        return (
                            <TouchableOpacity
                                key={item.exerciseKey}
                                activeOpacity={0.78}
                                onPress={() => {
                                    setPinnedManual(index !== friendCurrentIdx)
                                    setSelectedIdx(index)
                                }}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    paddingHorizontal: 12,
                                    paddingVertical: 7,
                                    borderRadius: 999,
                                    backgroundColor: isSelected
                                        ? t.accent
                                        : itemComplete
                                          ? t.successBg
                                          : t.surface,
                                    borderWidth: 1,
                                    borderColor: isSelected
                                        ? t.accent
                                        : itemComplete
                                          ? t.success + '55'
                                          : t.border,
                                    maxWidth: 185,
                                }}
                            >
                                {isFriendHere ? (
                                    <View
                                        style={{
                                            width: 6,
                                            height: 6,
                                            borderRadius: 999,
                                            backgroundColor: isSelected
                                                ? t.btnColor
                                                : t.accent,
                                        }}
                                    />
                                ) : null}
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        color: isSelected
                                            ? t.btnColor
                                            : itemComplete
                                              ? t.success
                                              : t.textPrimary,
                                        fontSize: 13,
                                        fontWeight: '600',
                                    }}
                                >
                                    {index + 1}. {item.name}
                                </Text>
                                {itemComplete ? (
                                    <Ionicons
                                        name='checkmark-circle'
                                        size={14}
                                        color={
                                            isSelected ? t.btnColor : t.success
                                        }
                                    />
                                ) : null}
                            </TouchableOpacity>
                        )
                    })}
                </ScrollView>
            </View>

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{
                    padding: 16,
                    paddingBottom: 32,
                    gap: 14,
                }}
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={{
                        backgroundColor: t.accentSoft,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: t.accent + '45',
                        padding: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            flex: 1,
                        }}
                    >
                        <UserAvatar
                            name={member.name}
                            avatar={member.avatar}
                            size={34}
                        />
                        <View style={{ flex: 1 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('party.spectator.bannerTitle', {
                                    name: member.name,
                                })}
                            </Text>
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    marginTop: 1,
                                }}
                            >
                                {translate('party.spectator.bannerStats', {
                                    volume: Math.round(
                                        displayVolume,
                                    ).toLocaleString(),
                                    sets: displaySets,
                                })}
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.82}
                        onPress={onBackToMyWorkout}
                        style={{
                            backgroundColor: t.accent,
                            borderRadius: 9,
                            paddingHorizontal: 11,
                            paddingVertical: 7,
                        }}
                    >
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 12,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.spectator.backButton')}
                        </Text>
                    </TouchableOpacity>
                </View>

                {exercise ? (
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
                            <MachineImage
                                uri={heroPhoto}
                                style={{ width: '100%', height: 152 }}
                            />
                        ) : null}

                        <View style={{ padding: 16, gap: 14 }}>
                            <View style={{ gap: 6 }}>
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                    }}
                                >
                                    <CategoryBadge
                                        categoryKey={exercise.categoryKey}
                                    />
                                    <Text
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 12,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {selectedIdx + 1} / {exercises.length}
                                    </Text>
                                </View>

                                <Text
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 18,
                                        fontWeight: '800',
                                    }}
                                >
                                    {exercise.name}
                                </Text>
                            </View>

                            {exercise.trackingType === 'duration' ? (
                                <View
                                    style={{
                                        backgroundColor: t.surface,
                                        borderRadius: 12,
                                        borderWidth: 1,
                                        borderColor: progress?.durationSeconds
                                            ? t.success + '55'
                                            : t.border,
                                        padding: 16,
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    <Text
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 12,
                                            fontWeight: '600',
                                        }}
                                    >
                                        {translate(
                                            'party.spectator.recordedDuration',
                                        )}
                                    </Text>
                                    <Text
                                        style={{
                                            color: progress?.durationSeconds
                                                ? t.success
                                                : t.textDim,
                                            fontSize: 28,
                                            fontWeight: '800',
                                            fontVariant: ['tabular-nums'],
                                        }}
                                    >
                                        {progress?.durationSeconds
                                            ? formatTime(
                                                  progress.durationSeconds,
                                              )
                                            : '--:--'}
                                    </Text>
                                </View>
                            ) : (
                                <View style={{ gap: 8 }}>
                                    {WORKOUT_SET_KEYS.map((setKey, idx) => {
                                        const recorded = progress?.sets?.find(
                                            (s) => s.key === setKey,
                                        )
                                        const isConfirmed = Boolean(
                                            recorded?.confirmed,
                                        )
                                        const valueLabel =
                                            isConfirmed && recorded
                                                ? exercise.requiresWeight
                                                    ? `${recorded.weight}${kgUnit} × ${recorded.reps} reps`
                                                    : `${recorded.reps} reps`
                                                : translate(
                                                      'party.spectator.pendingSet',
                                                  )

                                        return (
                                            <View
                                                key={setKey}
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    justifyContent:
                                                        'space-between',
                                                    paddingHorizontal: 14,
                                                    paddingVertical: 12,
                                                    borderRadius: 11,
                                                    backgroundColor: isConfirmed
                                                        ? t.successBg
                                                        : t.surface,
                                                    borderWidth: 1,
                                                    borderColor: isConfirmed
                                                        ? t.success + '55'
                                                        : t.border,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: t.textMuted,
                                                        fontSize: 13,
                                                        fontWeight: '700',
                                                    }}
                                                >
                                                    {translate(
                                                        'party.spectator.setLabel',
                                                        { number: idx + 1 },
                                                    )}
                                                </Text>

                                                <View
                                                    style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        gap: 8,
                                                    }}
                                                >
                                                    <Text
                                                        style={{
                                                            color: isConfirmed
                                                                ? t.textPrimary
                                                                : t.textDim,
                                                            fontSize: 15,
                                                            fontWeight: '700',
                                                            fontVariant: [
                                                                'tabular-nums',
                                                            ],
                                                        }}
                                                    >
                                                        {valueLabel}
                                                    </Text>
                                                    <Ionicons
                                                        name={
                                                            isConfirmed
                                                                ? 'checkmark-circle'
                                                                : 'ellipse-outline'
                                                        }
                                                        size={19}
                                                        color={
                                                            isConfirmed
                                                                ? t.success
                                                                : t.textDim
                                                        }
                                                    />
                                                </View>
                                            </View>
                                        )
                                    })}
                                </View>
                            )}
                        </View>
                    </View>
                ) : null}
            </ScrollView>
        </View>
    )
}
