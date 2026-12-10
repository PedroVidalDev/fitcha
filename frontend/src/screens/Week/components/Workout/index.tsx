import { AnimatedCard } from '@/src/components/AnimatedCard'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { MainTabParamList, RootStackParamList } from '@/src/router/types'
import { Ionicons } from '@expo/vector-icons'
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs'
import {
    CompositeNavigationProp,
    useNavigation,
} from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as Haptics from 'expo-haptics'
import { useEffect, useMemo, useRef } from 'react'
import { Pressable, Text, TouchableOpacity, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { WorkoutProps } from './types'

const LONG_PRESS_DRAG_MS = 550

type Nav = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Week'>,
    NativeStackNavigationProp<RootStackParamList>
>

export const Workout = (props: WorkoutProps) => {
    const {
        index,
        workout,
        canDrag = false,
        isBeingDragged = false,
        onDragStart,
        onDragMove,
        onDragEnd,
    } = props

    const navigation = useNavigation<Nav>()
    const { t: translate } = useI18n()
    const { t } = useTheme()

    const isDraggingRef = useRef(false)
    const suppressNextPressRef = useRef(false)
    const workoutRef = useRef(workout)
    const onDragStartRef = useRef(onDragStart)
    const onDragMoveRef = useRef(onDragMove)
    const onDragEndRef = useRef(onDragEnd)

    useEffect(() => {
        workoutRef.current = workout
    }, [workout])

    useEffect(() => {
        onDragStartRef.current = onDragStart
        onDragMoveRef.current = onDragMove
        onDragEndRef.current = onDragEnd
    }, [onDragEnd, onDragMove, onDragStart])

    const panGesture = useMemo(
        () =>
            Gesture.Pan()
                .enabled(canDrag)
                .activateAfterLongPress(LONG_PRESS_DRAG_MS)
                .minDistance(99999)
                .runOnJS(true)
                .onStart((event) => {
                    isDraggingRef.current = true
                    suppressNextPressRef.current = true
                    void Haptics.impactAsync(
                        Haptics.ImpactFeedbackStyle.Medium,
                    ).catch(() => {})
                    onDragStartRef.current?.(
                        workoutRef.current,
                        event.absoluteY,
                    )
                })
                .onUpdate((event) => {
                    if (!isDraggingRef.current) return
                    onDragMoveRef.current?.(event.absoluteY)
                })
                .onFinalize(() => {
                    if (!isDraggingRef.current) return
                    isDraggingRef.current = false
                    onDragEndRef.current?.()
                    setTimeout(() => {
                        suppressNextPressRef.current = false
                    }, 60)
                }),
        [canDrag],
    )

    const isEmpty = workout.machines.length === 0
    const machinePreview = workout.machines.map((m) => m.name).join(', ')

    const handleOpenDay = () => {
        if (suppressNextPressRef.current) return
        navigation.navigate('Day', {
            workoutId: workout.id,
        })
    }

    const handleStartWorkout = () => {
        if (suppressNextPressRef.current) return
        navigation.navigate('Workout', {
            workoutId: workout.id,
        })
    }

    return (
        <AnimatedCard index={index}>
            <GestureDetector gesture={panGesture}>
                <Pressable
                    onPress={handleOpenDay}
                    style={({ pressed }) => ({
                        backgroundColor: t.card,
                        borderRadius: 14,
                        padding: 16,
                        borderWidth: 1,
                        borderColor: isBeingDragged ? t.accent : t.border,
                        opacity: isBeingDragged ? 0.28 : pressed ? 0.85 : 1,
                    })}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                        }}
                    >
                        {canDrag ? (
                            <Ionicons
                                name='reorder-three-outline'
                                size={18}
                                color={t.textDim}
                            />
                        ) : null}
                        <Text
                            numberOfLines={1}
                            selectable={false}
                            style={{
                                flex: 1,
                                color: t.textPrimary,
                                fontSize: 17,
                                fontWeight: '700',
                            }}
                        >
                            {workout.title}
                        </Text>
                        <TouchableOpacity
                            onPress={handleOpenDay}
                            hitSlop={8}
                            style={{ padding: 2 }}
                        >
                            <Ionicons
                                name='ellipsis-horizontal'
                                size={20}
                                color={t.textMuted}
                            />
                        </TouchableOpacity>
                    </View>

                    {isEmpty ? (
                        <Text
                            selectable={false}
                            style={{
                                color: t.textDim,
                                fontSize: 13,
                                lineHeight: 19,
                                marginTop: 6,
                            }}
                        >
                            {workout.description ||
                                translate('day.emptyMachines')}
                        </Text>
                    ) : (
                        <Text
                            numberOfLines={2}
                            selectable={false}
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                lineHeight: 19,
                                marginTop: 6,
                            }}
                        >
                            {machinePreview}
                        </Text>
                    )}

                    {!isEmpty ? (
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={handleStartWorkout}
                            style={{
                                marginTop: 14,
                                backgroundColor: t.accent,
                                borderRadius: 10,
                                paddingVertical: 11,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Text
                                selectable={false}
                                style={{
                                    color: t.btnColor,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('common.actions.startWorkout')}
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={handleOpenDay}
                            style={{
                                marginTop: 14,
                                backgroundColor: t.surface,
                                borderRadius: 10,
                                paddingVertical: 10,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Text
                                selectable={false}
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 14,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('day.addButton')}
                            </Text>
                        </TouchableOpacity>
                    )}
                </Pressable>
            </GestureDetector>
        </AnimatedCard>
    )
}
