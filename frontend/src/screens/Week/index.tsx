import { useWorkouts } from '@/src/hooks/useWorkouts'
import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'
import { FlatList, Text, TouchableOpacity, View } from 'react-native'
import { AIWizard } from '../../components/AIWizard'
import { WizardData } from '../../components/AIWizard/types'
import { ConfirmModal } from '../../components/ConfirmModal'
import { CreditPurchaseModal } from '../../components/CreditPurchaseModal'
import { WorkoutFormModal } from '../../components/WorkoutFormModal'
import { useAuth } from '../../contexts/AuthContext'
import { useI18n } from '../../contexts/I18nContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useCreditCheckout } from '../../hooks/useCreditCheckout'
import { generateAIWorkout } from '../../services/aiWorkout'
import { EmptyWorkout } from './components/EmptyWorkout'
import { Workout } from './components/Workout'

export default function WeekScreen() {
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { user, setCredits } = useAuth()
    const { workouts, createWorkout, refresh } = useWorkouts()
    const {
        payment,
        creditQuantity,
        documentNumber,
        step,
        isModalVisible,
        isLoading,
        isCreatingCheckout,
        isRefreshingStatus,
        errorMessage,
        setCreditQuantity,
        setDocumentNumber,
        openModal,
        closeModal,
        goToDocumentStep,
        goBackStep,
        generateCheckout,
        refreshStatus,
    } = useCreditCheckout()

    const [wizardVisible, setWizardVisible] = useState(false)
    const [successVisible, setSuccessVisible] = useState(false)
    const [isCreateModalVisible, setIsCreateModalVisible] = useState(false)

    useFocusEffect(
        useCallback(() => {
            refresh()
        }, [refresh]),
    )

    const handleGenerateWorkout = useCallback(
        async (wizardData: WizardData) => {
            const response = await generateAIWorkout(wizardData)
            await setCredits(response.remainingCredits)
            await refresh({ forceSync: true })
            setSuccessVisible(true)
        },
        [refresh, setCredits],
    )

    const listHeader = (
        <View style={{ marginBottom: 14 }}>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 18,
                    fontWeight: '700',
                    marginBottom: 12,
                }}
            >
                {translate('week.routinesHeading')}
            </Text>

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() => setIsCreateModalVisible(true)}
                    style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        backgroundColor: t.surface,
                        borderRadius: 10,
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderWidth: 1,
                        borderColor: t.border,
                    }}
                >
                    <Ionicons
                        name='clipboard-outline'
                        size={18}
                        color={t.textPrimary}
                    />
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 14,
                            fontWeight: '600',
                        }}
                    >
                        {translate('week.newRoutineShort')}
                    </Text>
                </TouchableOpacity>

                {user ? (
                    <TouchableOpacity
                        activeOpacity={0.78}
                        onPress={() => setWizardVisible(true)}
                        style={{
                            flex: 1,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            backgroundColor: t.accentSoft,
                            borderRadius: 10,
                            paddingVertical: 12,
                            paddingHorizontal: 14,
                            borderWidth: 1,
                            borderColor: t.accent + '35',
                        }}
                    >
                        <Ionicons
                            name='sparkles-outline'
                            size={18}
                            color={t.accent}
                        />
                        <Text
                            style={{
                                color: t.accent,
                                fontSize: 14,
                                fontWeight: '600',
                            }}
                        >
                            {translate('week.aiShort')}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                }}
            >
                <Text
                    style={{
                        color: t.textMuted,
                        fontSize: 13,
                        fontWeight: '600',
                    }}
                >
                    {translate('week.myRoutines', { count: workouts.length })}
                </Text>
            </View>
        </View>
    )

    return (
        <View style={{ flex: 1, backgroundColor: t.bg }}>
            <FlatList
                data={workouts}
                keyExtractor={(item) => String(item.id)}
                ListHeaderComponent={listHeader}
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 16,
                    paddingBottom: 40,
                    gap: 12,
                }}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={<EmptyWorkout />}
                renderItem={({ item: workout, index }) => {
                    return <Workout index={index} workout={workout} />
                }}
            />

            <WorkoutFormModal
                visible={isCreateModalVisible}
                title={translate('workoutForm.createTitle')}
                submitLabel={translate('workoutForm.createAction')}
                onClose={() => setIsCreateModalVisible(false)}
                onSubmit={async (name, description) => {
                    await createWorkout(name, description)
                }}
            />

            <AIWizard
                visible={wizardVisible}
                onClose={() => setWizardVisible(false)}
                onRequestBuyCredits={openModal}
                onFinish={handleGenerateWorkout}
            />

            <CreditPurchaseModal
                visible={isModalVisible}
                step={step}
                payment={payment}
                creditQuantity={creditQuantity}
                documentNumber={documentNumber}
                isLoading={isLoading}
                isCreatingCheckout={isCreatingCheckout}
                isRefreshingStatus={isRefreshingStatus}
                errorMessage={errorMessage}
                onClose={closeModal}
                onCreditQuantityChange={setCreditQuantity}
                onDocumentNumberChange={setDocumentNumber}
                onContinue={goToDocumentStep}
                onBack={goBackStep}
                onGenerateCheckout={() => void generateCheckout()}
                onRefreshStatus={() => void refreshStatus()}
            />

            <ConfirmModal
                visible={successVisible}
                onClose={() => setSuccessVisible(false)}
                onConfirm={() => setSuccessVisible(false)}
                title={translate('week.generated.title')}
                message={translate('week.generated.message')}
                confirmLabel={translate('common.actions.close')}
                hideCancel
                confirmVariant='accent'
            />
        </View>
    )
}
