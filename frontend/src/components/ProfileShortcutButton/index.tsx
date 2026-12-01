import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Platform, Text, TouchableOpacity } from 'react-native'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { RootStackParamList } from '../../router/types'
import { getInitials } from './consts'

type Navigation = NativeStackNavigationProp<RootStackParamList>

export function ProfileShortcutButton() {
    const navigation = useNavigation<Navigation>()
    const { user } = useAuth()
    const { t } = useTheme()

    const btnColor = t.btnColor
    const initials = getInitials(user?.name ?? '')

    return (
        <TouchableOpacity
            onPress={() =>
                navigation.navigate('MainTabs', { screen: 'Profile' })
            }
            activeOpacity={0.78}
            style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: t.accent,
                justifyContent: 'center',
                alignItems: 'center',
                marginRight: Platform.OS === 'web' ? 16 : 4,
            }}
        >
            <Text style={{ color: btnColor, fontSize: 12, fontWeight: '700' }}>
                {initials}
            </Text>
        </TouchableOpacity>
    )
}
