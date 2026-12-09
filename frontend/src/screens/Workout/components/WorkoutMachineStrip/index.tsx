import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    buildAxisLayouts,
    computeDragTargetIndex,
    computeSiblingShift,
} from '@/src/utils/reorderList'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useCallback, useRef, useState } from 'react'
import {
    type LayoutChangeEvent,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { DraggableMachinePill } from './components/DraggableMachinePill'
import { type WorkoutMachineStripProps } from './types'

const PILL_GAP = 8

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

    const canDrag = !isPartyMode && exercises.length > 1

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
            const target = exercises[fromIndex]
            if (!target) return
            const nextState: DragState = {
                fromIndex,
                hoverIndex: fromIndex,
                draggedWidth: widthsByIdRef.current[target.machine.id] ?? 120,
            }
            dragStateRef.current = nextState
            setDragState(nextState)
        },
        [exercises],
    )

    const handleDragMove = useCallback(
        (fromIndex: number, translationX: number) => {
            const currentDrag = dragStateRef.current
            if (!currentDrag || currentDrag.fromIndex !== fromIndex) return

            const orderedLayouts = buildAxisLayouts(
                exercises.map((item) => item.machine.id),
                widthsByIdRef.current,
                120,
                PILL_GAP,
            )
            const origin = orderedLayouts[fromIndex]
            if (!origin) return

            const dragCenter = origin.start + origin.size / 2 + translationX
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
        [exercises],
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
                onReorderExercises(fromIndex, currentDrag.hoverIndex)
            }
        },
        [onReorderExercises],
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
                horizontal
                scrollEnabled={dragState === null}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                    paddingHorizontal: 16,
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
