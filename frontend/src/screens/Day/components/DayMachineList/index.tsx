import { CategoryBadge } from '@/src/components/CategoryBadge'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    buildAxisLayouts,
    computeDragTargetIndex,
    computeSiblingShift,
} from '@/src/utils/reorderList'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useCallback, useMemo, useRef, useState } from 'react'
import { type LayoutChangeEvent, Text, View } from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { DraggableDayMachineItem } from './components/DraggableDayMachineItem'
import { type DayMachineListProps } from './types'

const CARD_GAP = 12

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

    const categories = useMemo(
        () => [...new Set(machines.map((machine) => machine.categoryKey))],
        [machines],
    )
    const canDrag = machines.length > 1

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
            const target = machines[fromIndex]
            if (!target) return
            const nextState: DragState = {
                fromIndex,
                hoverIndex: fromIndex,
                draggedHeight: heightsByIdRef.current[target.id] ?? 78,
            }
            dragStateRef.current = nextState
            setDragState(nextState)
        },
        [machines],
    )

    const handleDragMove = useCallback(
        (fromIndex: number, translationY: number) => {
            const currentDrag = dragStateRef.current
            if (!currentDrag || currentDrag.fromIndex !== fromIndex) return

            const orderedLayouts = buildAxisLayouts(
                machines.map((item) => item.id),
                heightsByIdRef.current,
                78,
                CARD_GAP,
            )
            const origin = orderedLayouts[fromIndex]
            if (!origin) return

            const dragCenter = origin.start + origin.size / 2 + translationY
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
        [machines],
    )

    const handleDragEnd = useCallback(
        (fromIndex: number) => {
            const currentDrag = dragStateRef.current
            dragStateRef.current = null
            setDragState(null)

            if (
                currentDrag &&
                currentDrag.fromIndex === fromIndex &&
                currentDrag.hoverIndex !== fromIndex
            ) {
                onReorderMachines(fromIndex, currentDrag.hoverIndex)
            }
        },
        [onReorderMachines],
    )

    return (
        <ScrollView
            style={{ flex: 1 }}
            scrollEnabled={dragState === null}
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
                <View style={{ gap: CARD_GAP }}>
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
