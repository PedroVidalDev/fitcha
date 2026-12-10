import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { Workout } from '../Workout'
import { type WorkoutFolderSectionProps } from './types'

export function WorkoutFolderSection(props: WorkoutFolderSectionProps) {
    const {
        folder,
        depth = 0,
        workouts,
        subfolders = [],
        workoutsByFolder = {},
        expandedFolderIds = {},
        isExpanded,
        isDropTargetActive = false,
        hoveredDropFolderId = null,
        isAnyWorkoutDragging = false,
        draggedWorkoutId = null,
        onLayout,
        onBodyLayout,
        onSubfolderLayout,
        onToggle,
        onToggleSubfolder,
        onAddWorkout,
        onAddWorkoutToSubfolder,
        onAddSubfolder,
        onRename,
        onRenameSubfolder,
        onDelete,
        onDeleteSubfolder,
        onDragWorkoutStart,
        onDragWorkoutMove,
        onDragWorkoutEnd,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const isSubfolder = depth === 1
    const nestedWorkoutCount = subfolders.reduce(
        (sum, sub) => sum + (workoutsByFolder[sub.id]?.length ?? 0),
        0,
    )
    const totalWorkoutCount = workouts.length + nestedWorkoutCount
    const isEmpty = workouts.length === 0 && subfolders.length === 0

    const subtitleText = isDropTargetActive
        ? translate('week.drag.dropHere')
        : subfolders.length > 0
          ? `${translate('week.folder.workoutCount', {
                count: totalWorkoutCount,
                pluralSuffix: totalWorkoutCount === 1 ? '' : 's',
            })} · ${translate('week.folder.subfolderCount', {
                count: subfolders.length,
                pluralSuffix: subfolders.length === 1 ? '' : 's',
            })}`
          : translate('week.folder.workoutCount', {
                count: totalWorkoutCount,
                pluralSuffix: totalWorkoutCount === 1 ? '' : 's',
            })

    return (
        <View
            onLayout={onLayout}
            style={{
                backgroundColor: isDropTargetActive
                    ? t.accentSoft
                    : isSubfolder
                      ? t.card
                      : t.surface,
                borderRadius: isSubfolder ? 13 : 16,
                borderWidth: isDropTargetActive ? 1.5 : 1,
                borderColor: isDropTargetActive
                    ? t.accent
                    : isAnyWorkoutDragging
                      ? t.accent + '45'
                      : t.border,
                ...(isSubfolder
                    ? {
                          borderLeftWidth: 3,
                          borderLeftColor: isDropTargetActive
                              ? t.accent
                              : t.accent + '70',
                      }
                    : null),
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
                    paddingHorizontal: isSubfolder ? 12 : 14,
                    paddingVertical: isSubfolder ? 10 : 13,
                    gap: 8,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: isSubfolder ? 8 : 10,
                        flex: 1,
                        minWidth: 0,
                    }}
                >
                    <View
                        style={{
                            width: isSubfolder ? 28 : 34,
                            height: isSubfolder ? 28 : 34,
                            borderRadius: isSubfolder ? 8 : 10,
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
                            size={isSubfolder ? 15 : 18}
                            color={isDropTargetActive ? t.btnColor : t.accent}
                        />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textPrimary,
                                fontSize: isSubfolder ? 14 : 15,
                                fontWeight: '800',
                            }}
                        >
                            {folder.name}
                        </Text>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: isDropTargetActive
                                    ? t.accent
                                    : t.textMuted,
                                fontSize: isSubfolder ? 11 : 12,
                                fontWeight: isDropTargetActive ? '700' : '400',
                                marginTop: 1,
                            }}
                        >
                            {subtitleText}
                        </Text>
                    </View>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 2,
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
                            size={isSubfolder ? 18 : 19}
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
                            size={isSubfolder ? 17 : 18}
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
                            size={isSubfolder ? 17 : 18}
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
                    onLayout={(event) => {
                        onBodyLayout?.(event.nativeEvent.layout.y)
                    }}
                    style={{
                        paddingHorizontal: isSubfolder ? 8 : 10,
                        paddingBottom: isSubfolder ? 8 : 10,
                        gap: 10,
                    }}
                >
                    {subfolders.map((subfolder) => (
                        <WorkoutFolderSection
                            key={subfolder.id}
                            folder={subfolder}
                            depth={1}
                            workouts={workoutsByFolder[subfolder.id] ?? []}
                            isExpanded={Boolean(
                                expandedFolderIds[subfolder.id],
                            )}
                            isDropTargetActive={
                                hoveredDropFolderId === subfolder.id
                            }
                            isAnyWorkoutDragging={isAnyWorkoutDragging}
                            draggedWorkoutId={draggedWorkoutId}
                            onLayout={(event) =>
                                onSubfolderLayout?.(subfolder.id, event)
                            }
                            onToggle={() => onToggleSubfolder?.(subfolder.id)}
                            onAddWorkout={() =>
                                onAddWorkoutToSubfolder?.(subfolder.id)
                            }
                            onRename={() => onRenameSubfolder?.(subfolder)}
                            onDelete={() => onDeleteSubfolder?.(subfolder)}
                            onDragWorkoutStart={onDragWorkoutStart}
                            onDragWorkoutMove={onDragWorkoutMove}
                            onDragWorkoutEnd={onDragWorkoutEnd}
                        />
                    ))}

                    {workouts.map((workout, index) => (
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
                    ))}

                    {isEmpty ? (
                        <View
                            style={{
                                backgroundColor: isSubfolder
                                    ? t.surface
                                    : t.card,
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
                            <View
                                style={{
                                    flexDirection: 'row',
                                    flexWrap: 'wrap',
                                    justifyContent: 'center',
                                    gap: 8,
                                }}
                            >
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
                                {!isSubfolder && onAddSubfolder ? (
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        onPress={onAddSubfolder}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                            backgroundColor: t.surface,
                                            borderWidth: 1,
                                            borderColor: t.border,
                                            borderRadius: 9,
                                            paddingHorizontal: 12,
                                            paddingVertical: 8,
                                        }}
                                    >
                                        <Ionicons
                                            name='folder-outline'
                                            size={14}
                                            color={t.textPrimary}
                                        />
                                        <Text
                                            style={{
                                                color: t.textPrimary,
                                                fontSize: 13,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {translate(
                                                'week.folder.addSubfolder',
                                            )}
                                        </Text>
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        </View>
                    ) : !isSubfolder && onAddSubfolder ? (
                        <TouchableOpacity
                            activeOpacity={0.78}
                            onPress={onAddSubfolder}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                paddingVertical: 8,
                                paddingHorizontal: 12,
                                borderRadius: 10,
                                borderWidth: 1,
                                borderStyle: 'dashed',
                                borderColor: t.border,
                                backgroundColor: t.card,
                            }}
                        >
                            <Ionicons
                                name='folder-outline'
                                size={14}
                                color={t.accent}
                            />
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('week.folder.addSubfolder')}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            ) : null}
        </View>
    )
}
