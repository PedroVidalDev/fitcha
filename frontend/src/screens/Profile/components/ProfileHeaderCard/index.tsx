import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { getUserInitial } from '../../helpers'
import { ProfileCard } from '../ProfileCard'
import { type ProfileHeaderCardProps } from './types'

export function ProfileHeaderCard(props: ProfileHeaderCardProps) {
    const { name } = props
    const { t: theme } = useTheme()
    const { t } = useI18n()

    return (
        <ProfileCard>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    marginBottom: 12,
                }}
            >
                <View
                    style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                        backgroundColor: theme.accent,
                        justifyContent: 'center',
                        alignItems: 'center',
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 19,
                            fontWeight: '700',
                        }}
                    >
                        {getUserInitial(name)}
                    </Text>
                </View>

                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            color: theme.textPrimary,
                            fontSize: 20,
                            fontWeight: '700',
                        }}
                    >
                        {name}
                    </Text>
                    <Text
                        style={{
                            color: theme.textMuted,
                            fontSize: 13,
                            marginTop: 2,
                        }}
                    >
                        {t('navigation.profile')}
                    </Text>
                </View>
            </View>

            <Text
                style={{
                    color: theme.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                }}
            >
                {t('profile.header.description')}
            </Text>
        </ProfileCard>
    )
}
