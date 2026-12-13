import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarClearance } from '../../components/FloatingTabBar';
import { GlassButton, GlassSurface } from '../../components/GlassSurface';
import { ScreenBackground, ScreenHeader } from '../../components/ScreenBackground';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../../theme/tokens';
import { lightImpact } from '../../utils/haptics';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance(space.md);

  const user = useRoveStore((s) => s.user);
  const prefs = useRoveStore((s) => s.prefs);
  const setPref = useRoveStore((s) => s.setPref);
  const isPro = useRoveStore((s) => s.isPro);
  const spots = useRoveStore((s) => s.spots);

  const stats = useMemo(() => {
    const visited = spots.filter((s) => s.visited || s.userVote != null).length;
    const cities = new Set(spots.map((s) => s.city)).size;
    return [
      { label: 'Saved', value: spots.length },
      { label: 'Visited', value: visited },
      { label: 'Cities', value: cities },
    ];
  }, [spots]);

  const confirmResetOnboarding = () => {
    Alert.alert('Settings', 'Choose an action:', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset Onboarding',
        onPress: () => {
          useRoveStore.getState().resetOnboarding();
          router.replace('/onboarding');
        },
      },
    ]);
  };

  const toggleMapsApp = () => {
    lightImpact();
    setPref('mapsApp', prefs.mapsApp === 'apple' ? 'google' : 'apple');
  };

  const bannerGap = prefs.islandAlerts ? 56 : 0;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + layout.headerTopGap + bannerGap,
            paddingBottom: tabClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <ScreenHeader
            title="Profile"
            right={
              <GlassButton
                size={42}
                accessibilityLabel="Settings and reset onboarding"
                onPress={confirmResetOnboarding}
                icon={<Ionicons name="settings-outline" size={20} color={colors.textPrimary} />}
              />
            }
          />

          {/* Identity + hairline-divided stats */}
          <GlassSurface radius={radii.lg} style={styles.profileCard}>
            <View style={styles.identityRow}>
              <View style={styles.avatar}>
                <Text style={styles.initial}>{user.name[0]?.toUpperCase() || 'A'}</Text>
              </View>
              <View style={styles.identityText}>
                <Text style={styles.name} numberOfLines={1}>
                  {user.name}
                </Text>
                <Text style={styles.handle} numberOfLines={1}>
                  {user.handle}
                </Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.statsRow}>
              {stats.map((stat, i) => (
                <React.Fragment key={stat.label}>
                  {i > 0 && <View style={styles.statDivider} />}
                  <View style={styles.statCell}>
                    <Text style={[styles.statValue, type.tabular]}>{stat.value}</Text>
                    <Text style={styles.statLabel}>{stat.label}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </GlassSurface>

          {/* Rove Pro upgrade banner */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Rove Pro"
            onPress={() => {
              lightImpact();
              router.push('/paywall');
            }}
            style={styles.proPressable}
          >
            <GlassSurface variant="accent" glow radius={radii.lg} style={styles.proCard}>
              <GlassSurface variant="accent" radius={radii.sm} style={styles.proBadge}>
                <Ionicons name="compass-outline" size={20} color={colors.accent} />
              </GlassSurface>
              <View style={styles.proText}>
                <Text style={styles.proTitle}>{isPro ? 'Rove Pro Active' : 'Rove Pro'}</Text>
                <Text style={styles.proSub} numberOfLines={1}>
                  {isPro
                    ? 'Unlimited imports & live proximity radar'
                    : 'Unlimited imports & live proximity radar'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </GlassSurface>
          </Pressable>

          <Text style={styles.sectionLabel}>PREFERENCES</Text>
          <GlassSurface radius={radii.lg} style={styles.group}>
            <View style={styles.prefRow}>
              <View style={styles.prefIcon}>
                <Ionicons name="radio-outline" size={18} color={colors.textPrimary} />
              </View>
              <View style={styles.prefBody}>
                <Text style={styles.prefTitle}>Proximity Radar</Text>
                <Text style={styles.prefSub}>Highlight saved spots within walking range</Text>
              </View>
              <Switch
                value={prefs.proximityRadar}
                onValueChange={(v) => {
                  lightImpact();
                  setPref('proximityRadar', v);
                }}
                trackColor={{ false: 'rgba(255,255,255,0.16)', true: colors.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.rowDivider} />
            <View style={styles.prefRow}>
              <View style={styles.prefIcon}>
                <Ionicons name="notifications-outline" size={18} color={colors.textPrimary} />
              </View>
              <View style={styles.prefBody}>
                <Text style={styles.prefTitle}>Dynamic Island Alerts</Text>
                <Text style={styles.prefSub}>Live proximity pill for nearby spots & squad</Text>
              </View>
              <Switch
                value={prefs.islandAlerts}
                onValueChange={(v) => {
                  lightImpact();
                  setPref('islandAlerts', v);
                }}
                trackColor={{ false: 'rgba(255,255,255,0.16)', true: colors.accent }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.rowDivider} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Default Maps App"
              onPress={toggleMapsApp}
              style={styles.prefRow}
            >
              <View style={styles.prefIcon}>
                <Ionicons name="map-outline" size={18} color={colors.textPrimary} />
              </View>
              <View style={styles.prefBody}>
                <Text style={styles.prefTitle}>Default Maps App</Text>
              </View>
              <Text style={styles.prefValue}>
                {prefs.mapsApp === 'apple' ? 'Apple Maps' : 'Google Maps'}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
            </Pressable>
          </GlassSurface>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: layout.screenX,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
  },
  profileCard: {
    marginTop: space.md,
    overflow: 'hidden',
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.iceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: '700',
  },
  identityText: { flex: 1, gap: 2 },
  name: { color: colors.textPrimary, ...type.headline },
  handle: { color: colors.textSecondary, ...type.subhead },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: colors.hairline,
  },
  statValue: { color: colors.textPrimary, ...type.headline },
  statLabel: { color: colors.textSecondary, ...type.caption },
  proPressable: { marginTop: space.md },
  proCard: {
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
  },
  proBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  proText: { flex: 1, gap: 2 },
  proTitle: { color: colors.textPrimary, ...type.callout, fontWeight: '600' },
  proSub: { color: colors.textSecondary, ...type.caption },
  sectionLabel: {
    color: colors.textTertiary,
    ...type.overline,
    marginTop: space.lg,
    marginBottom: space.sm,
    marginLeft: space.xs,
  },
  group: { paddingHorizontal: space.md },
  prefRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    paddingVertical: space.sm,
  },
  prefIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.xs,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefBody: { flex: 1, gap: 2 },
  prefTitle: { color: colors.textPrimary, ...type.callout },
  prefSub: { color: colors.textSecondary, ...type.caption },
  prefValue: { color: colors.textSecondary, ...type.subhead },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginLeft: 44,
  },
});
