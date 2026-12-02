import { AppModal } from '@/src/components/AppModal'
import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useEffect, useRef, useState } from 'react'
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native'
import { type ScanQrCodeModalProps } from './types'

export function ScanQrCodeModal(props: ScanQrCodeModalProps) {
    const {
        visible,
        preview,
        isLookingUp,
        isAdding,
        errorMessage,
        onClose,
        onLookupCode,
        onConfirmAdd,
        onResetScan,
    } = props

    const { t } = useTheme()
    const { t: translate } = useI18n()
    const { height } = useWindowDimensions()
    const [permission, requestPermission] = useCameraPermissions()

    const isWeb = Platform.OS === 'web'
    const [useManualInput, setUseManualInput] = useState(isWeb)
    const [manualCode, setManualCode] = useState('')
    const hasScannedRef = useRef(false)

    useEffect(() => {
        if (!visible) {
            hasScannedRef.current = false
            setManualCode('')
            setUseManualInput(isWeb)
        }
    }, [isWeb, visible])

    const handleBarcodeScanned = (event: { data?: string }) => {
        if (hasScannedRef.current || isLookingUp || preview) return
        const scannedData = event.data?.trim()
        if (!scannedData) return

        hasScannedRef.current = true
        onLookupCode(scannedData)
    }

    const handleScanAnother = () => {
        hasScannedRef.current = false
        setManualCode('')
        onResetScan()
    }

    const handleSubmitManual = () => {
        if (!manualCode.trim()) return
        onLookupCode(manualCode.trim())
    }

    const cameraHeight = Math.min(280, Math.max(200, Math.round(height * 0.34)))

    return (
        <AppModal visible={visible} onClose={onClose} compact>
            <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps='handled'
                contentContainerStyle={{ gap: 14 }}
            >
                <View style={{ gap: 4 }}>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                        }}
                    >
                        {translate('friends.scanQr.title')}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            lineHeight: 19,
                        }}
                    >
                        {translate(
                            isWeb
                                ? 'friends.scanQr.webSubtitle'
                                : 'friends.scanQr.subtitle',
                        )}
                    </Text>
                </View>

                {preview ? (
                    <View
                        style={{
                            backgroundColor: t.surface,
                            borderRadius: 14,
                            padding: 18,
                            borderWidth: 1,
                            borderColor: t.border,
                            alignItems: 'center',
                            gap: 12,
                        }}
                    >
                        <UserAvatar
                            name={preview.name}
                            avatar={preview.avatar}
                            size={68}
                        />
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.textPrimary,
                                fontSize: 18,
                                fontWeight: '700',
                            }}
                        >
                            {preview.name}
                        </Text>

                        {preview.isSelf ? (
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 13,
                                    textAlign: 'center',
                                }}
                            >
                                {translate('friends.scanQr.isSelf')}
                            </Text>
                        ) : preview.alreadyFriend ? (
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                    backgroundColor: t.successBg,
                                    paddingHorizontal: 12,
                                    paddingVertical: 6,
                                    borderRadius: 999,
                                }}
                            >
                                <Ionicons
                                    name='checkmark-circle'
                                    size={16}
                                    color={t.success}
                                />
                                <Text
                                    style={{
                                        color: t.success,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('friends.scanQr.alreadyFriend')}
                                </Text>
                            </View>
                        ) : (
                            <TouchableOpacity
                                activeOpacity={0.82}
                                disabled={isAdding}
                                onPress={onConfirmAdd}
                                style={{
                                    width: '100%',
                                    backgroundColor: t.accent,
                                    borderRadius: 12,
                                    paddingVertical: 13,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                }}
                            >
                                {isAdding ? (
                                    <ActivityIndicator
                                        size='small'
                                        color={t.btnColor}
                                    />
                                ) : (
                                    <>
                                        <Ionicons
                                            name='person-add-outline'
                                            size={18}
                                            color={t.btnColor}
                                        />
                                        <Text
                                            style={{
                                                color: t.btnColor,
                                                fontSize: 15,
                                                fontWeight: '700',
                                            }}
                                        >
                                            {translate(
                                                'friends.scanQr.confirmAdd',
                                            )}
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity
                            activeOpacity={0.75}
                            disabled={isAdding}
                            onPress={handleScanAnother}
                            style={{ paddingVertical: 6 }}
                        >
                            <Text
                                style={{
                                    color: t.accent,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.scanAnother')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : isLookingUp ? (
                    <View
                        style={{
                            height: 180,
                            borderRadius: 14,
                            backgroundColor: t.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <ActivityIndicator size='large' color={t.accent} />
                    </View>
                ) : useManualInput || isWeb ? (
                    <View style={{ gap: 10 }}>
                        <TextInput
                            value={manualCode}
                            onChangeText={setManualCode}
                            placeholder={translate(
                                'friends.scanQr.codePlaceholder',
                            )}
                            placeholderTextColor={t.textDim}
                            autoCapitalize='none'
                            autoCorrect={false}
                            style={{
                                backgroundColor: t.inputBg,
                                color: t.textPrimary,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: t.border,
                                paddingHorizontal: 14,
                                paddingVertical: 12,
                                fontSize: 14,
                            }}
                        />

                        <TouchableOpacity
                            activeOpacity={0.82}
                            disabled={!manualCode.trim()}
                            onPress={handleSubmitManual}
                            style={{
                                backgroundColor: t.accent,
                                opacity: manualCode.trim() ? 1 : 0.5,
                                borderRadius: 12,
                                paddingVertical: 13,
                                alignItems: 'center',
                            }}
                        >
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.lookupButton')}
                            </Text>
                        </TouchableOpacity>

                        {!isWeb ? (
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={() => {
                                    hasScannedRef.current = false
                                    setUseManualInput(false)
                                }}
                                style={{
                                    paddingVertical: 8,
                                    alignItems: 'center',
                                }}
                            >
                                <Text
                                    style={{
                                        color: t.accent,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('friends.scanQr.toggleCamera')}
                                </Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ) : !permission?.granted ? (
                    <View
                        style={{
                            backgroundColor: t.surface,
                            borderRadius: 14,
                            padding: 18,
                            borderWidth: 1,
                            borderColor: t.border,
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <Ionicons
                            name='camera-outline'
                            size={30}
                            color={t.accent}
                        />
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 15,
                                fontWeight: '700',
                                textAlign: 'center',
                            }}
                        >
                            {translate('friends.scanQr.cameraPermissionTitle')}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 13,
                                textAlign: 'center',
                                lineHeight: 19,
                            }}
                        >
                            {translate(
                                'friends.scanQr.cameraPermissionDescription',
                            )}
                        </Text>
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={() => void requestPermission()}
                            style={{
                                backgroundColor: t.accent,
                                borderRadius: 10,
                                paddingHorizontal: 18,
                                paddingVertical: 11,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.btnColor,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.grantPermission')}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => setUseManualInput(true)}
                            style={{ paddingVertical: 6 }}
                        >
                            <Text
                                style={{
                                    color: t.accent,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.toggleManual')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={{ gap: 10 }}>
                        <View
                            style={{
                                width: '100%',
                                height: cameraHeight,
                                borderRadius: 14,
                                overflow: 'hidden',
                                backgroundColor: '#000000',
                                position: 'relative',
                            }}
                        >
                            <CameraView
                                style={{ flex: 1 }}
                                facing='back'
                                barcodeScannerSettings={{
                                    barcodeTypes: ['qr'],
                                }}
                                onBarcodeScanned={handleBarcodeScanned}
                            />
                            <View
                                pointerEvents='none'
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <View
                                    style={{
                                        width: 170,
                                        height: 170,
                                        borderRadius: 18,
                                        borderWidth: 2.5,
                                        borderColor: t.accent,
                                        backgroundColor: 'transparent',
                                    }}
                                />
                            </View>
                        </View>

                        <TouchableOpacity
                            activeOpacity={0.75}
                            onPress={() => setUseManualInput(true)}
                            style={{
                                paddingVertical: 8,
                                alignItems: 'center',
                            }}
                        >
                            <Text
                                style={{
                                    color: t.accent,
                                    fontSize: 13,
                                    fontWeight: '700',
                                }}
                            >
                                {translate('friends.scanQr.toggleManual')}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {errorMessage ? (
                    <View
                        style={{
                            backgroundColor: t.dangerBg,
                            borderRadius: 10,
                            padding: 12,
                            gap: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: t.danger,
                                fontSize: 13,
                                textAlign: 'center',
                            }}
                        >
                            {errorMessage}
                        </Text>
                        {!useManualInput && !isWeb ? (
                            <TouchableOpacity
                                activeOpacity={0.75}
                                onPress={handleScanAnother}
                                style={{ alignSelf: 'center' }}
                            >
                                <Text
                                    style={{
                                        color: t.danger,
                                        fontSize: 13,
                                        fontWeight: '700',
                                    }}
                                >
                                    {translate('friends.scanQr.scanAnother')}
                                </Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                ) : null}

                <TouchableOpacity
                    activeOpacity={0.75}
                    disabled={isAdding}
                    onPress={onClose}
                    style={{
                        paddingVertical: 10,
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 14,
                            fontWeight: '600',
                        }}
                    >
                        {translate('common.actions.close')}
                    </Text>
                </TouchableOpacity>
            </ScrollView>
        </AppModal>
    )
}
