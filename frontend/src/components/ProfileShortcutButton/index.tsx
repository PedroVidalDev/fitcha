import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Platform, TouchableOpacity } from 'react-native'
import { useAuth } from '../../contexts/AuthContext'
import { RootStackParamList } from '../../router/types'
import { UserAvatar } from '../UserAvatar'

type Navigation = NativeStackNavigationProp<RootStackParamList>

export function ProfileShortcutButton() {
    const navigation = useNavigation<Navigation>()
    const { user } = useAuth()

    return (
        <TouchableOpacity
            onPress={() =>
                navigation.navigate('MainTabs', { screen: 'Profile' })
            }
            activeOpacity={0.78}
            style={{
                marginRight: Platform.OS === 'web' ? 16 : 4,
            }}
        >
            <UserAvatar
                name={user?.name ?? ''}
                avatar={user?.avatar}
                size={34}
            />
        </TouchableOpacity>
    )
}
