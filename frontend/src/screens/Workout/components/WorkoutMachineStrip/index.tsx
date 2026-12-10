import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    buildAxisLayouts,
    computeDragTargetIndex,
    computeEdgeAutoScrollStep,
    computeSiblingShift,
} from '@/src/utils/reorderList'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
    Animated,
    type LayoutChangeEvent,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { DraggableMachinePill } from './components/DraggableMachinePill'
import { type WorkoutMachineStripProps } from './types'

const PILL_GAP = 8
const STRIP_PADDING_X = 16
const FALLBACK_PILL_WIDTH = 120

type DragState = {
    fromIndex: number
    hoverIndex: number
    draggedWidth: number
}

export function WorkoutMachineStrip(props: WorkoutMachineStripProps) {
    const {
        exercises,
        currentIdx,
        isPartyMode,
        onSelectExercise,
        onReorderExercises,
        onPressAddMachine,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const [dragState, setDragState] = useState<DragState | null>(null)
    const dragStateRef = useRef<DragState | null>(null)
    const widthsByIdRef = useRef<Record<string, number>>({})
    const exercisesRef = useRef(exercises)

    const scrollViewRef = useRef<ScrollView>(null)
    const scrollOffsetRef = useRef(0)
    const scrollStartOffsetRef = useRef(0)
    const viewportWidthRef = useRef(0)
    const contentWidthRef = useRef(0)
    const lastTranslationXRef = useRef(0)
    const autoScrollRafRef = useRef<number | null>(null)
    const dragOffsetAnim = useRef(new Animated.Value(0)).current

    useEffect(() => {
        exercisesRef.current = exercises
    }, [exercises])

    const stopAutoScroll = useCallback(() => {
        if (autoScrollRafRef.current !== null) {
            cancelAnimationFrame(autoScrollRafRef.current)
            autoScrollRafRef.current = null
        }
    }, [])

    useEffect(() => stopAutoScroll, [stopAutoScroll])

    const canDrag = !isPartyMode && exercises.length > 1

    const updateDragPosition = useCallback(
        (fromIndex: number, translationX: number) => {
            const currentDrag = dragStateRef.current
            if (!currentDrag || currentDrag.fromIndex !== fromIndex) return

            const currentExercises = exercisesRef.current
            const scrollDelta =
                scrollOffsetRef.current - scrollStartOffsetRef.current
            const totalOffset = translationX + scrollDelta
            dragOffsetAnim.setValue(totalOffset)

            const orderedLayouts = buildAxisLayouts(
                currentExercises.map((item) => item.machine.id),
                widthsByIdRef.current,
                FALLBACK_PILL_WIDTH,
                PILL_GAP,
            )
            const origin = orderedLayouts[fromIndex]
            if (!origin) return

            const dragCenter = origin.start + origin.size / 2 + totalOffset
            const nextHoverIndex = computeDragTargetIndex(
                dragCenter,
                orderedLayouts,
                fromIndex,
            )

            if (nextHoverIndex !== currentDrag.hoverIndex) {
                void Haptics.selectionAsync().catch(() => {})
                const nextState: DragState = {
                    ...currentDrag,
                    hoverIndex: nextHoverIndex,
                }
                dragStateRef.current = nextState
                setDragState(nextState)
            }
        },
        [dragOffsetAnim],
    )

    const startAutoScrollLoop = useCallback(() => {
        stopAutoScroll()

        const tick = () => {
            const currentDrag = dragStateRef.current
            if (!currentDrag) {
                autoScrollRafRef.current = null
                return
            }

            const currentExercises = exercisesRef.current
            const orderedLayouts = buildAxisLayouts(
                currentExercises.map((item) => item.machine.id),
                widthsByIdRef.current,
                FALLBACK_PILL_WIDTH,
                PILL_GAP,
            )
            const origin = orderedLayouts[currentDrag.fromIndex]
            if (origin) {
                const viewportX =
                    STRIP_PADDING_X +
                    origin.start +
                    origin.size / 2 +
                    lastTranslationXRef.current -
                    scrollStartOffsetRef.current

                const step = computeEdgeAutoScrollStep(
                    viewportX,
                    viewportWidthRef.current,
                    scrollOffsetRef.current,
                    contentWidthRef.current,
                    56,
                    9,
                )

                if (step !== 0) {
                    const maxScroll = Math.max(
                        0,
                        contentWidthRef.current - viewportWidthRef.current,
                    )
                    const nextOffset = Math.min(
                        maxScroll,
                        Math.max(0, scrollOffsetRef.current + step),
                    )
                    if (nextOffset !== scrollOffsetRef.current) {
                        scrollOffsetRef.current = nextOffset
                        scrollViewRef.current?.scrollTo({
                            x: nextOffset,
                            animated: false,
                        })
                        updateDragPosition(
                            currentDrag.fromIndex,
                            lastTranslationXRef.current,
                        )
                    }
                }
            }

            autoScrollRafRef.current = requestAnimationFrame(tick)
        }

        autoScrollRafRef.current = requestAnimationFrame(tick)
    }, [stopAutoScroll, updateDragPosition])

    const handlePillLayout = useCallback(
        (machineId: string, event: LayoutChangeEvent) => {
            if (dragStateRef.current !== null) return
            const { width } = event.nativeEvent.layout
            if (width > 0) {
                widthsByIdRef.current[machineId] = width
            }
        },
        [],
    )

    const handleDragStart = useCallback(
        (fromIndex: number) => {
            const target = exercisesRef.current[fromIndex]
            if (!target) return
            scrollStartOffsetRef.current = scrollOffsetRef.current
            lastTranslationXRef.current = 0
            dragOffsetAnim.setValue(0)

            const nextState: DragState = {
                fromIndex,
                hoverIndex: fromIndex,
                draggedWidth:
                    widthsByIdRef.current[target.machine.id] ??
                    FALLBACK_PILL_WIDTH,
            }
            dragStateRef.current = nextState
            setDragState(nextState)
            startAutoScrollLoop()
        },
        [dragOffsetAnim, startAutoScrollLoop],
    )

    const handleDragMove = useCallback(
        (fromIndex: number, translationX: number) => {
            lastTranslationXRef.current = translationX
            updateDragPosition(fromIndex, translationX)
        },
        [updateDragPosition],
    )

    const handleDragEnd = useCallback(
        (fromIndex: number) => {
            stopAutoScroll()
            const currentDrag = dragStateRef.current
            dragStateRef.current = null
            lastTranslationXRef.current = 0
            dragOffsetAnim.stopAnimation()
            dragOffsetAnim.setValue(0)
            setDragState(null)

            if (
                currentDrag &&
                currentDrag.fromIndex === fromIndex &&
                currentDrag.hoverIndex !== fromIndex
            ) {
                onReorderExercises(fromIndex, currentDrag.hoverIndex)
            }
        },
        [dragOffsetAnim, onReorderExercises, stopAutoScroll],
    )

    return (
        <View
            style={{
                backgroundColor: t.headerBg,
                borderBottomWidth: 1,
                borderBottomColor: t.border,
                paddingVertical: 10,
            }}
        >
            <ScrollView
                ref={scrollViewRef}
                horizontal
                scrollEnabled={dragState === null}
                scrollEventThrottle={16}
                onLayout={(event) => {
                    viewportWidthRef.current = event.nativeEvent.layout.width
                }}
                onContentSizeChange={(width) => {
                    contentWidthRef.current = width
                }}
                onScroll={(event) => {
                    scrollOffsetRef.current = event.nativeEvent.contentOffset.x
                }}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                    paddingHorizontal: STRIP_PADDING_X,
                    gap: PILL_GAP,
                    alignItems: 'center',
                }}
            >
                {exercises.map((item, index) => {
                    const isDragged = dragState?.fromIndex === index
                    const shiftOffset = dragState
                        ? computeSiblingShift(
                              index,
                              dragState.fromIndex,
                              dragState.hoverIndex,
                              dragState.draggedWidth,
                              PILL_GAP,
                          )
                        : 0

                    return (
                        <DraggableMachinePill
                            key={item.machine.id}
                            item={item}
                            index={index}
                            isCurrent={index === currentIdx}
                            canDrag={canDrag}
                            isDragged={isDragged}
                            isAnyDragging={dragState !== null}
                            dragOffsetAnim={dragOffsetAnim}
                            shiftOffset={shiftOffset}
                            onLayout={(event) =>
                                handlePillLayout(item.machine.id, event)
                            }
                            onPress={() => onSelectExercise(index)}
                            onDragStart={handleDragStart}
                            onDragMove={handleDragMove}
                            onDragEnd={handleDragEnd}
                        />
                    )
                })}

                {!isPartyMode ? (
                    <TouchableOpacity
                        activeOpacity={0.78}
                        onPress={onPressAddMachine}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 12,
                            paddingVertical: 7,
                            borderRadius: 999,
                            backgroundColor: t.accentSoft,
                            borderWidth: 1,
                            borderColor: t.accent + '40',
                        }}
                    >
                        <Ionicons name='add' size={16} color={t.accent} />
                        <Text
                            style={{
                                color: t.accent,
                                fontSize: 13,
                                fontWeight: '600',
                            }}
                        >
                            {translate('common.actions.add')}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </ScrollView>
        </View>
    )
}
