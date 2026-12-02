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
import { Text, TouchableOpacity, View } from 'react-native'
import { WorkoutProps } from './types'

type Nav = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Week'>,
    NativeStackNavigationProp<RootStackParamList>
>

export const Workout = (props: WorkoutProps) => {
    const { index, workout } = props

    const navigation = useNavigation<Nav>()
    const { t: translate } = useI18n()
    const { t } = useTheme()

    const isEmpty = workout.machines.length === 0
    const machinePreview = workout.machines.map((m) => m.name).join(', ')

    const handleOpenDay = () => {
        navigation.navigate('Day', {
            workoutId: workout.id,
        })
    }

    const handleStartWorkout = () => {
        navigation.navigate('Workout', {
            workoutId: workout.id,
        })
    }

    return (
        <AnimatedCard index={index}>
            <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleOpenDay}
                style={{
                    backgroundColor: t.card,
                    borderRadius: 14,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: t.border,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                    }}
                >
                    <Text
                        numberOfLines={1}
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
                        style={{
                            color: t.textDim,
                            fontSize: 13,
                            lineHeight: 19,
                            marginTop: 6,
                        }}
                    >
                        {workout.description || translate('day.emptyMachines')}
                    </Text>
                ) : (
                    <Text
                        numberOfLines={2}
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
            </TouchableOpacity>
        </AnimatedCard>
    )
}
