import { CategoryBadge } from '@/src/components/CategoryBadge'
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, type LayoutChangeEvent, Text, View } from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { DraggableDayMachineItem } from './components/DraggableDayMachineItem'
import { type DayMachineListProps } from './types'

const CARD_GAP = 12
const FALLBACK_CARD_HEIGHT = 78

type DragState = {
    fromIndex: number
    hoverIndex: number
    draggedHeight: number
}

export function DayMachineList(props: DayMachineListProps) {
    const { machines, onPressMachine, onDeleteMachine, onReorderMachines } =
        props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const [dragState, setDragState] = useState<DragState | null>(null)
    const dragStateRef = useRef<DragState | null>(null)
    const heightsByIdRef = useRef<Record<string, number>>({})
    const machinesRef = useRef(machines)

    const scrollViewRef = useRef<ScrollView>(null)
    const scrollOffsetRef = useRef(0)
    const scrollStartOffsetRef = useRef(0)
    const viewportHeightRef = useRef(0)
    const contentHeightRef = useRef(0)
    const listStartYRef = useRef(0)
    const lastTranslationYRef = useRef(0)
    const autoScrollRafRef = useRef<number | null>(null)
    const dragOffsetAnim = useRef(new Animated.Value(0)).current

    useEffect(() => {
        machinesRef.current = machines
    }, [machines])

    const stopAutoScroll = useCallback(() => {
        if (autoScrollRafRef.current !== null) {
            cancelAnimationFrame(autoScrollRafRef.current)
            autoScrollRafRef.current = null
        }
    }, [])

    useEffect(() => stopAutoScroll, [stopAutoScroll])

    const categories = useMemo(
        () => [...new Set(machines.map((machine) => machine.categoryKey))],
        [machines],
    )
    const canDrag = machines.length > 1

    const updateDragPosition = useCallback(
        (fromIndex: number, translationY: number) => {
            const currentDrag = dragStateRef.current
            if (!currentDrag || currentDrag.fromIndex !== fromIndex) return

            const currentMachines = machinesRef.current
            const scrollDelta =
                scrollOffsetRef.current - scrollStartOffsetRef.current
            const totalOffset = translationY + scrollDelta
            dragOffsetAnim.setValue(totalOffset)

            const orderedLayouts = buildAxisLayouts(
                currentMachines.map((item) => item.id),
                heightsByIdRef.current,
                FALLBACK_CARD_HEIGHT,
                CARD_GAP,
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

            const currentMachines = machinesRef.current
            const orderedLayouts = buildAxisLayouts(
                currentMachines.map((item) => item.id),
                heightsByIdRef.current,
                FALLBACK_CARD_HEIGHT,
                CARD_GAP,
            )
            const origin = orderedLayouts[currentDrag.fromIndex]
            if (origin) {
                const viewportY =
                    listStartYRef.current +
                    origin.start +
                    origin.size / 2 +
                    lastTranslationYRef.current -
                    scrollStartOffsetRef.current

                const step = computeEdgeAutoScrollStep(
                    viewportY,
                    viewportHeightRef.current,
                    scrollOffsetRef.current,
                    contentHeightRef.current,
                    64,
                    9,
                )

                if (step !== 0) {
                    const maxScroll = Math.max(
                        0,
                        contentHeightRef.current - viewportHeightRef.current,
                    )
                    const nextOffset = Math.min(
                        maxScroll,
                        Math.max(0, scrollOffsetRef.current + step),
                    )
                    if (nextOffset !== scrollOffsetRef.current) {
                        scrollOffsetRef.current = nextOffset
                        scrollViewRef.current?.scrollTo({
                            y: nextOffset,
                            animated: false,
                        })
                        updateDragPosition(
                            currentDrag.fromIndex,
                            lastTranslationYRef.current,
                        )
                    }
                }
            }

            autoScrollRafRef.current = requestAnimationFrame(tick)
        }

        autoScrollRafRef.current = requestAnimationFrame(tick)
    }, [stopAutoScroll, updateDragPosition])

    const handleCardLayout = useCallback(
        (machineId: string, event: LayoutChangeEvent) => {
            if (dragStateRef.current !== null) return
            const { height } = event.nativeEvent.layout
            if (height > 0) {
                heightsByIdRef.current[machineId] = height
            }
        },
        [],
    )

    const handleDragStart = useCallback(
        (fromIndex: number) => {
            const target = machinesRef.current[fromIndex]
            if (!target) return
            scrollStartOffsetRef.current = scrollOffsetRef.current
            lastTranslationYRef.current = 0
            dragOffsetAnim.setValue(0)

            const nextState: DragState = {
                fromIndex,
                hoverIndex: fromIndex,
                draggedHeight:
                    heightsByIdRef.current[target.id] ?? FALLBACK_CARD_HEIGHT,
            }
            dragStateRef.current = nextState
            setDragState(nextState)
            startAutoScrollLoop()
        },
        [dragOffsetAnim, startAutoScrollLoop],
    )

    const handleDragMove = useCallback(
        (fromIndex: number, translationY: number) => {
            lastTranslationYRef.current = translationY
            updateDragPosition(fromIndex, translationY)
        },
        [updateDragPosition],
    )

    const handleDragEnd = useCallback(
        (fromIndex: number) => {
            stopAutoScroll()
            const currentDrag = dragStateRef.current
            dragStateRef.current = null
            lastTranslationYRef.current = 0
            dragOffsetAnim.stopAnimation()
            dragOffsetAnim.setValue(0)
            setDragState(null)

            if (
                currentDrag &&
                currentDrag.fromIndex === fromIndex &&
                currentDrag.hoverIndex !== fromIndex
            ) {
                onReorderMachines(fromIndex, currentDrag.hoverIndex)
            }
        },
        [dragOffsetAnim, onReorderMachines, stopAutoScroll],
    )

    return (
        <ScrollView
            ref={scrollViewRef}
            style={{ flex: 1 }}
            scrollEnabled={dragState === null}
            scrollEventThrottle={16}
            onLayout={(event) => {
                viewportHeightRef.current = event.nativeEvent.layout.height
            }}
            onContentSizeChange={(_width, height) => {
                contentHeightRef.current = height
            }}
            onScroll={(event) => {
                scrollOffsetRef.current = event.nativeEvent.contentOffset.y
            }}
            contentContainerStyle={{ paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
        >
            {categories.length > 0 ? (
                <View
                    style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 8,
                        marginBottom: canDrag ? 10 : 14,
                    }}
                >
                    {categories.map((categoryKey) => (
                        <CategoryBadge
                            key={categoryKey}
                            categoryKey={categoryKey}
                        />
                    ))}
                </View>
            ) : null}

            {canDrag ? (
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 12,
                    }}
                >
                    <Ionicons
                        name='swap-vertical-outline'
                        size={14}
                        color={t.textDim}
                    />
                    <Text
                        style={{
                            color: t.textDim,
                            fontSize: 12,
                            fontWeight: '600',
                        }}
                    >
                        {translate('day.reorderHint')}
                    </Text>
                </View>
            ) : null}

            {machines.length === 0 ? (
                <View
                    style={{
                        backgroundColor: t.inputBg,
                        borderRadius: 18,
                        borderWidth: 0.5,
                        borderColor: t.border,
                        padding: 18,
                    }}
                >
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 16,
                            fontWeight: '800',
                        }}
                    >
                        {translate('day.emptyMachines')}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            lineHeight: 19,
                            marginTop: 6,
                        }}
                    >
                        {translate('day.emptyMachinesHint')}
                    </Text>
                </View>
            ) : (
                <View
                    onLayout={(event) => {
                        if (dragStateRef.current === null) {
                            listStartYRef.current = event.nativeEvent.layout.y
                        }
                    }}
                    style={{ gap: CARD_GAP }}
                >
                    {machines.map((item, index) => {
                        const isDragged = dragState?.fromIndex === index
                        const shiftOffset = dragState
                            ? computeSiblingShift(
                                  index,
                                  dragState.fromIndex,
                                  dragState.hoverIndex,
                                  dragState.draggedHeight,
                                  CARD_GAP,
                              )
                            : 0

                        return (
                            <DraggableDayMachineItem
                                key={item.id}
                                item={item}
                                index={index}
                                canDrag={canDrag}
                                isDragged={isDragged}
                                isAnyDragging={dragState !== null}
                                dragOffsetAnim={dragOffsetAnim}
                                shiftOffset={shiftOffset}
                                onLayout={(event) =>
                                    handleCardLayout(item.id, event)
                                }
                                onPress={() => onPressMachine(item.id)}
                                onDelete={() => onDeleteMachine(item)}
                                onDragStart={handleDragStart}
                                onDragMove={handleDragMove}
                                onDragEnd={handleDragEnd}
                            />
                        )
                    })}
                </View>
            )}
        </ScrollView>
    )
}
