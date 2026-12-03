import { UserAvatar } from '@/src/components/UserAvatar'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { PartyInviteBannerProps } from './types'

export function PartyInviteBanner(props: PartyInviteBannerProps) {
    const {
        activeParty,
        pendingInvites,
        busyInviteId,
        onOpenActiveParty,
        onAcceptInvite,
        onDeclineInvite,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const isOpenParty =
        activeParty &&
        (activeParty.status === 'lobby' || activeParty.status === 'active')

    if (!isOpenParty && pendingInvites.length === 0) {
        return null
    }

    return (
        <View style={{ gap: 10 }}>
            {isOpenParty ? (
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => onOpenActiveParty(activeParty)}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        backgroundColor: t.accentSoft,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: t.accent + '45',
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 10,
                            flex: 1,
                        }}
                    >
                        <View
                            style={{
                                width: 36,
                                height: 36,
                                borderRadius: 10,
                                backgroundColor: t.accent,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name='people'
                                size={18}
                                color={t.btnColor}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textPrimary,
                                    fontSize: 14,
                                    fontWeight: '700',
                                }}
                            >
                                {activeParty.workoutTitle ||
                                    translate('party.title')}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    marginTop: 2,
                                }}
                            >
                                {translate(
                                    activeParty.status === 'active'
                                        ? 'party.banner.activeSubtitle'
                                        : 'party.banner.lobbySubtitle',
                                    {
                                        count: activeParty.members.length,
                                        max: activeParty.maxMembers,
                                    },
                                )}
                            </Text>
                        </View>
                    </View>

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            backgroundColor: t.accent,
                            borderRadius: 9,
                            paddingHorizontal: 12,
                            paddingVertical: 7,
                        }}
                    >
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 12,
                                fontWeight: '700',
                            }}
                        >
                            {translate('party.banner.returnAction')}
                        </Text>
                        <Ionicons
                            name='arrow-forward'
                            size={14}
                            color={t.btnColor}
                        />
                    </View>
                </TouchableOpacity>
            ) : null}

            {!isOpenParty
                ? pendingInvites.map((invite) => {
                      const isBusy = busyInviteId === invite.id
                      return (
                          <View
                              key={invite.id}
                              style={{
                                  backgroundColor: t.card,
                                  borderRadius: 14,
                                  borderWidth: 1,
                                  borderColor: t.accent + '45',
                                  padding: 14,
                                  gap: 12,
                              }}
                          >
                              <View
                                  style={{
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                      gap: 10,
                                  }}
                              >
                                  <UserAvatar
                                      name={invite.inviter.name}
                                      avatar={invite.inviter.avatar}
                                      size={38}
                                  />
                                  <View style={{ flex: 1 }}>
                                      <Text
                                          numberOfLines={1}
                                          style={{
                                              color: t.textPrimary,
                                              fontSize: 14,
                                              fontWeight: '700',
                                          }}
                                      >
                                          {translate(
                                              'party.inviteBanner.title',
                                              {
                                                  name: invite.inviter.name,
                                              },
                                          )}
                                      </Text>
                                      <Text
                                          numberOfLines={1}
                                          style={{
                                              color: t.textMuted,
                                              fontSize: 12,
                                              marginTop: 2,
                                          }}
                                      >
                                          {invite.workoutTitle} •{' '}
                                          {translate(
                                              'party.inviteBanner.meta',
                                              {
                                                  exercises:
                                                      invite.exerciseCount,
                                                  members: invite.memberCount,
                                              },
                                          )}
                                      </Text>
                                  </View>
                              </View>

                              <View
                                  style={{
                                      flexDirection: 'row',
                                      gap: 8,
                                  }}
                              >
                                  <TouchableOpacity
                                      activeOpacity={0.78}
                                      disabled={isBusy}
                                      onPress={() => onDeclineInvite(invite)}
                                      style={{
                                          flex: 1,
                                          paddingVertical: 9,
                                          borderRadius: 9,
                                          backgroundColor: t.surface,
                                          borderWidth: 1,
                                          borderColor: t.border,
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                      }}
                                  >
                                      <Text
                                          style={{
                                              color: t.textMuted,
                                              fontSize: 13,
                                              fontWeight: '600',
                                          }}
                                      >
                                          {translate(
                                              'party.inviteBanner.decline',
                                          )}
                                      </Text>
                                  </TouchableOpacity>

                                  <TouchableOpacity
                                      activeOpacity={0.82}
                                      disabled={isBusy}
                                      onPress={() => onAcceptInvite(invite)}
                                      style={{
                                          flex: 1.4,
                                          paddingVertical: 9,
                                          borderRadius: 9,
                                          backgroundColor: t.accent,
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          flexDirection: 'row',
                                          gap: 6,
                                      }}
                                  >
                                      {isBusy ? (
                                          <ActivityIndicator
                                              size='small'
                                              color={t.btnColor}
                                          />
                                      ) : (
                                          <>
                                              <Ionicons
                                                  name='checkmark'
                                                  size={16}
                                                  color={t.btnColor}
                                              />
                                              <Text
                                                  style={{
                                                      color: t.btnColor,
                                                      fontSize: 13,
                                                      fontWeight: '700',
                                                  }}
                                              >
                                                  {translate(
                                                      'party.inviteBanner.accept',
                                                  )}
                                              </Text>
                                          </>
                                      )}
                                  </TouchableOpacity>
                              </View>
                          </View>
                      )
                  })
                : null}
        </View>
    )
}
