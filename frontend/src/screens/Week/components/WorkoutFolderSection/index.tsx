import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { Workout } from '../Workout'
import { type WorkoutFolderSectionProps } from './types'

export function WorkoutFolderSection(props: WorkoutFolderSectionProps) {
    const {
        folder,
        workouts,
        isExpanded,
        isDropTargetActive = false,
        isAnyWorkoutDragging = false,
        draggedWorkoutId = null,
        onLayout,
        onToggle,
        onAddWorkout,
        onRename,
        onDelete,
        onDragWorkoutStart,
        onDragWorkoutMove,
        onDragWorkoutEnd,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            onLayout={onLayout}
            style={{
                backgroundColor: isDropTargetActive ? t.accentSoft : t.surface,
                borderRadius: 16,
                borderWidth: isDropTargetActive ? 1.5 : 1,
                borderColor: isDropTargetActive
                    ? t.accent
                    : isAnyWorkoutDragging
                      ? t.accent + '45'
                      : t.border,
                overflow: 'hidden',
            }}
        >
            <TouchableOpacity
                activeOpacity={0.78}
                onPress={onToggle}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 14,
                    paddingVertical: 13,
                    gap: 10,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        flex: 1,
                        minWidth: 0,
                    }}
                >
                    <View
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: isDropTargetActive
                                ? t.accent
                                : t.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name={
                                isExpanded || isDropTargetActive
                                    ? 'folder-open-outline'
                                    : 'folder-outline'
                            }
                            size={18}
                            color={isDropTargetActive ? t.btnColor : t.accent}
                        />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textPrimary,
                                fontSize: 15,
                                fontWeight: '800',
                            }}
                        >
                            {folder.name}
                        </Text>
                        <Text
                            style={{
                                color: isDropTargetActive
                                    ? t.accent
                                    : t.textMuted,
                                fontSize: 12,
                                fontWeight: isDropTargetActive ? '700' : '400',
                                marginTop: 1,
                            }}
                        >
                            {isDropTargetActive
                                ? translate('week.drag.dropHere')
                                : translate('week.folder.workoutCount', {
                                      count: workouts.length,
                                      pluralSuffix:
                                          workouts.length === 1 ? '' : 's',
                                  })}
                        </Text>
                    </View>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                    }}
                >
                    <TouchableOpacity
                        hitSlop={6}
                        onPress={(event) => {
                            event.stopPropagation?.()
                            onAddWorkout()
                        }}
                        style={{ padding: 6 }}
                    >
                        <Ionicons
                            name='add-circle-outline'
                            size={19}
                            color={t.accent}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        hitSlop={6}
                        onPress={(event) => {
                            event.stopPropagation?.()
                            onRename()
                        }}
                        style={{ padding: 6 }}
                    >
                        <Ionicons
                            name='create-outline'
                            size={18}
                            color={t.textMuted}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        hitSlop={6}
                        onPress={(event) => {
                            event.stopPropagation?.()
                            onDelete()
                        }}
                        style={{ padding: 6 }}
                    >
                        <Ionicons
                            name='trash-outline'
                            size={18}
                            color={t.textDim}
                        />
                    </TouchableOpacity>
                    <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={t.textMuted}
                        style={{ marginLeft: 2 }}
                    />
                </View>
            </TouchableOpacity>

            {isExpanded ? (
                <View
                    style={{
                        paddingHorizontal: 12,
                        paddingBottom: 12,
                        gap: 10,
                    }}
                >
                    {workouts.length === 0 ? (
                        <View
                            style={{
                                backgroundColor: t.card,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: t.border,
                                padding: 14,
                                alignItems: 'center',
                                gap: 10,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 13,
                                    textAlign: 'center',
                                }}
                            >
                                {translate('week.folder.empty')}
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={onAddWorkout}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    backgroundColor: t.accentSoft,
                                    borderRadius: 9,
                                    paddingHorizontal: 14,
                                    paddingVertical: 8,
                                }}
                            >
                                <Ionicons
                                    name='add'
                                    size={16}
                                    color={t.accent}
                                />
                                <Text
                                    style={{
                                        color: t.accent,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('week.folder.addWorkout')}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        workouts.map((workout, index) => (
                            <Workout
                                key={workout.id}
                                index={index}
                                workout={workout}
                                canDrag
                                isBeingDragged={draggedWorkoutId === workout.id}
                                onDragStart={onDragWorkoutStart}
                                onDragMove={onDragWorkoutMove}
                                onDragEnd={onDragWorkoutEnd}
                            />
                        ))
                    )}
                </View>
            ) : null}
        </View>
    )
}
