import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import React from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass, layout, radii, space, type } from '../theme/tokens';
import type { Spot } from '../types';
import { lightImpact, mediumImpact } from '../utils/haptics';
import { GlassButton, GlassSurface } from './GlassSurface';

export interface SquadMemberVote {
  id: string;
  name: string;
  initial: string;
  tint: string;
  votedYes: boolean;
}

interface SquadRoomBarProps {
  members: SquadMemberVote[];
  spotName?: string;
}

/** Live room status pill shown at the top of Decide when Squad mode is active. */
export function SquadRoomBar({ members, spotName }: SquadRoomBarProps) {
  const yesCount = members.filter((m) => m.votedYes).length;

  const invite = () => {
    lightImpact();
    void Share.share({
      message: `Join our Rove Squad room to pick where to eat tonight${spotName ? ` (currently looking at ${spotName})` : ''}: rove://decide?mode=squad`,
    }).catch(() => undefined);
  };

  return (
    <GlassSurface variant="elevated" radius={radii.pill} style={styles.roomBar}>
      <View style={styles.roomLeft}>
        <View style={styles.liveDot} />
        <Text style={[styles.roomTitle, type.tabular]} numberOfLines={1}>
          Squad {'\u2022'} {members.length} in room
        </Text>
      </View>

      <View style={styles.roomRight}>
        <View style={styles.avatars}>
          {members.map((m, idx) => (
            <View
              key={m.id}
              style={[
                styles.avatar,
                { backgroundColor: m.tint, marginLeft: idx === 0 ? 0 : -8 },
                m.votedYes && styles.avatarVoted,
              ]}
            >
              <Text style={styles.avatarInitial}>{m.initial}</Text>
              {m.votedYes && (
                <View style={styles.voteTick}>
                  <Ionicons name="checkmark" size={8} color={colors.canvas} />
                </View>
              )}
            </View>
          ))}
        </View>
        {yesCount > 0 && (
          <Text style={[styles.voteCount, type.tabular]}>
            {yesCount}/{members.length}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Invite friends to Squad room"
          onPress={invite}
          hitSlop={6}
        >
          <GlassSurface variant="accent" radius={radii.pill} style={styles.invitePill}>
            <Text style={styles.inviteText}>Invite</Text>
          </GlassSurface>
        </Pressable>
      </View>
    </GlassSurface>
  );
}

interface SquadMatchOverlayProps {
  visible: boolean;
  spot: Spot | null;
  members: SquadMemberVote[];
  onGoTogether: (spot: Spot) => void;
  onKeepSwiping: () => void;
}

/** Full-screen glass celebration overlay shown when all 3/3 squad members swipe Yes. */
export function SquadMatchOverlay({
  visible,
  spot,
  members,
  onGoTogether,
  onKeepSwiping,
}: SquadMatchOverlayProps) {
  const insets = useSafeAreaInsets();

  if (!visible || !spot) return null;

  const score = spot.realScore ?? Math.round(spot.rating * 20);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onKeepSwiping}>
      <View style={styles.modalRoot}>
        <BlurView tint="systemChromeMaterialDark" intensity={56} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(5,9,16,0.72)' }]} />

        <ScrollView
          contentContainerStyle={[
            styles.modalScroll,
            {
              paddingTop: insets.top + space.lg,
              paddingBottom: Math.max(insets.bottom, space.lg) + space.md,
            },
          ]}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <GlassSurface variant="elevated" radius={radii.xl} intensity={glass.sheetBlurIntensity} style={styles.modalCard}>
            <GlassSurface variant="accent" glow radius={radii.pill} style={styles.matchBadge}>
              <Ionicons name="checkmark-done" size={16} color={colors.accent} />
              <Text style={[styles.matchBadgeText, type.tabular]}>
                {members.length}/{members.length} MATCH
              </Text>
            </GlassSurface>

            <Text style={styles.headline}>Everyone swiped Yes!</Text>

            <View style={styles.bigAvatars}>
              {members.map((m, idx) => (
                <View
                  key={m.id}
                  style={[
                    styles.bigAvatar,
                    { backgroundColor: m.tint, marginLeft: idx === 0 ? 0 : -10 },
                  ]}
                >
                  <Text style={styles.bigAvatarInitial}>{m.initial}</Text>
                </View>
              ))}
            </View>

            <View style={styles.photoWrap}>
              <Image
                source={{ uri: spot.photo }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </View>

            <Text style={styles.spotName} numberOfLines={1}>
              {spot.name}
            </Text>

            <GlassSurface variant="default" radius={radii.pill} style={styles.hypeChip}>
              <Ionicons name="shield-checkmark" size={14} color={colors.accent} />
              <Text style={[styles.hypeChipText, type.tabular]} numberOfLines={1}>
                {score}% Worth the Hype
                {spot.note ? ` \u2022 ${spot.note}` : ''}
              </Text>
            </GlassSurface>

            <View style={styles.modalActions}>
              <GlassButton
                variant="accent"
                glow
                label="Go Together"
                height={54}
                haptic="none"
                icon={<Ionicons name="navigate" size={18} color={colors.textPrimary} />}
                onPress={() => {
                  mediumImpact();
                  onGoTogether(spot);
                }}
              />
              <GlassButton
                variant="elevated"
                label="Keep Swiping"
                height={50}
                onPress={onKeepSwiping}
              />
            </View>
          </GlassSurface>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  roomBar: {
    height: 48,
    paddingHorizontal: space.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginTop: space.sm,
  },
  roomLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  roomTitle: {
    color: colors.textPrimary,
    ...type.caption,
    fontWeight: '600',
  },
  roomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  avatarVoted: { borderColor: colors.success },
  avatarInitial: { color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  voteTick: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voteCount: { color: colors.accent, ...type.caption, fontWeight: '700' },
  invitePill: {
    height: 30,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteText: { color: colors.textPrimary, ...type.caption, fontWeight: '600' },

  modalRoot: { flex: 1 },
  modalScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: layout.maxSheetWidth,
    padding: space.lg,
    alignItems: 'center',
  },
  matchBadge: {
    height: 34,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  matchBadgeText: {
    color: colors.textPrimary,
    ...type.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  headline: {
    color: colors.textPrimary,
    ...type.title,
    marginTop: space.md,
    textAlign: 'center',
  },
  bigAvatars: {
    flexDirection: 'row',
    marginTop: space.sm + 4,
  },
  bigAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  bigAvatarInitial: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  photoWrap: {
    width: '100%',
    height: 176,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    marginTop: space.md,
  },
  spotName: {
    color: colors.textPrimary,
    ...type.headline,
    marginTop: space.md,
  },
  hypeChip: {
    marginTop: space.sm,
    height: 34,
    paddingHorizontal: space.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  hypeChipText: {
    color: colors.textSecondary,
    ...type.caption,
    fontWeight: '500',
    flexShrink: 1,
  },
  modalActions: {
    width: '100%',
    gap: space.sm + 4,
    marginTop: space.lg,
  },
});
