import { useEffect, useRef, useState } from 'react'
import { Keyboard, Platform, useWindowDimensions } from 'react-native'

export function useKeyboardHeight() {
    const { height: viewportHeight } = useWindowDimensions()
    const [rawKeyboardHeight, setRawKeyboardHeight] = useState(0)
    const baselineHeightRef = useRef(viewportHeight)

    useEffect(() => {
        if (rawKeyboardHeight === 0) {
            baselineHeightRef.current = viewportHeight
        }
    }, [rawKeyboardHeight, viewportHeight])

    useEffect(() => {
        if (Platform.OS === 'web') return

        const showEvent =
            Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
        const hideEvent =
            Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

        const showSub = Keyboard.addListener(showEvent, (event) => {
            const height = event.endCoordinates?.height ?? 0
            setRawKeyboardHeight(height > 0 ? height : 0)
        })
        const hideSub = Keyboard.addListener(hideEvent, () => {
            setRawKeyboardHeight(0)
        })

        return () => {
            showSub.remove()
            hideSub.remove()
        }
    }, [])

    if (rawKeyboardHeight <= 0) return 0

    const windowShrink = Math.max(0, baselineHeightRef.current - viewportHeight)
    return Math.max(0, rawKeyboardHeight - windowShrink)
}
