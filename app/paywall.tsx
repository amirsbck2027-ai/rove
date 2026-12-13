import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '../components/BottomSheet';
import { GlassButton, GlassSurface } from '../components/GlassSurface';
import { useRoveStore } from '../store/useRoveStore';
import { colors, layout, radii, space, type } from '../theme/tokens';
import { lightImpact } from '../utils/haptics';
import { dismissModal } from '../utils/nav';

type Plan = 'monthly' | 'yearly';

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; detail: string }[] = [
  {
    icon: 'link-outline',
    title: 'Unlimited TikTok & IG auto-imports',
    detail: 'Extract and map places from any link',
  },
  {
    icon: 'radio-outline',
    title: 'Live proximity radar',
    detail: 'Spot saved places as you walk nearby',
  },
  {
    icon: 'people-outline',
    title: 'Shared trip maps with friends',
    detail: 'Build lists and decide together',
  },
];

export default function PaywallScreen() {
  const isPro = useRoveStore((s) => s.isPro);
  const setPro = useRoveStore((s) => s.setPro);
  const [plan, setPlan] = useState<Plan>('yearly');

  const activate = (close: () => void) => {
    setPro(true);
    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      // Haptics unavailable on device.
    }
    close();
  };

  return (
    <BottomSheet onClose={dismissModal} fullHeight>
      {(close) => (
        <View style={styles.body}>
          <GlassButton
            size={40}
            haptic="none"
            accessibilityLabel="Close"
            onPress={() => close()}
            icon={<Ionicons name="close" size={20} color={colors.textPrimary} />}
            style={styles.closeBtn}
          />

          <View style={styles.hero}>
            <GlassSurface variant="accent" glow radius={32} style={styles.emblem}>
              <Ionicons name="compass-outline" size={32} color={colors.accent} />
            </GlassSurface>
            <Text style={styles.title}>Unlock Rove Pro</Text>
            <Text style={styles.subtitle}>Never lose a saved spot again.</Text>
          </View>

          <GlassSurface radius={radii.lg} style={styles.featureCard}>
            {FEATURES.map((f, i) => (
              <React.Fragment key={f.title}>
                {i > 0 && <View style={styles.divider} />}
                <View style={styles.featureRow}>
                  <View style={styles.featureIcon}>
                    <Ionicons name={f.icon} size={20} color={colors.accent} />
                  </View>
                  <View style={styles.featureText}>
                    <Text style={styles.featureTitle}>{f.title}</Text>
                    <Text style={styles.featureDetail}>{f.detail}</Text>
                  </View>
                </View>
              </React.Fragment>
            ))}
          </GlassSurface>

          <View style={styles.plans}>
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: plan === 'monthly' }}
              style={styles.planTouch}
              onPress={() => {
                lightImpact();
                setPlan('monthly');
              }}
            >
              <GlassSurface
                variant={plan === 'monthly' ? 'accent' : 'default'}
                radius={radii.md}
                style={styles.planCard}
              >
                <Text style={styles.planName}>Monthly</Text>
                <Text style={[styles.planPrice, type.tabular]}>
                  $4.99 <Text style={styles.planPeriod}>/ mo</Text>
                </Text>
                <Text style={styles.planNote}>Billed monthly</Text>
              </GlassSurface>
            </Pressable>

            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: plan === 'yearly' }}
              style={styles.planTouch}
              onPress={() => {
                lightImpact();
                setPlan('yearly');
              }}
            >
              <GlassSurface
                variant={plan === 'yearly' ? 'accent' : 'default'}
                glow={plan === 'yearly'}
                radius={radii.md}
                style={styles.planCard}
              >
                <View style={styles.bestBadge}>
                  <Text style={styles.bestText}>Best Value</Text>
                </View>
                <Text style={styles.planName}>Yearly</Text>
                <Text style={[styles.planPrice, type.tabular]}>
                  $29.99 <Text style={styles.planPeriod}>/ yr</Text>
                </Text>
                <View style={styles.saveRow}>
                  <Text style={[styles.planNote, type.tabular]}>$2.50 / mo</Text>
                  <View style={styles.savePill}>
                    <Text style={styles.saveText}>Save 50%</Text>
                  </View>
                </View>
              </GlassSurface>
            </Pressable>
          </View>

          <View style={styles.spacer} />

          <GlassButton
            variant="accent"
            glow
            label={isPro ? 'Rove Pro Active' : 'Start 7-Day Free Trial'}
            height={56}
            onPress={() => activate(close)}
          />

          <View style={styles.footerLinks}>
            <Pressable
              hitSlop={8}
              onPress={() => {
                lightImpact();
                Alert.alert('Purchases', isPro ? 'Rove Pro is already active.' : 'No previous purchases found.');
              }}
            >
              <Text style={styles.footerText}>Restore Purchases</Text>
            </Pressable>
            <Text style={styles.footerDot}>{'\u2022'}</Text>
            <Pressable
              hitSlop={8}
              onPress={() => Alert.alert('Terms', 'Demo preview — no real subscription is charged.')}
            >
              <Text style={styles.footerText}>Terms</Text>
            </Pressable>
            <Text style={styles.footerDot}>{'\u2022'}</Text>
            <Pressable
              hitSlop={8}
              onPress={() => Alert.alert('Privacy', 'All saved spots and preferences stay on your device.')}
            >
              <Text style={styles.footerText}>Privacy</Text>
            </Pressable>
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    paddingHorizontal: layout.sheetX,
  },
  closeBtn: {
    alignSelf: 'flex-end',
  },
  hero: {
    alignItems: 'center',
    marginTop: space.xs,
  },
  emblem: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  title: {
    color: colors.textPrimary,
    ...type.title,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.textSecondary,
    ...type.subhead,
    textAlign: 'center',
    marginTop: space.xs,
  },
  featureCard: {
    marginTop: space.lg,
    paddingHorizontal: space.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    paddingVertical: space.sm + 4,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    color: colors.textPrimary,
    ...type.callout,
    fontWeight: '600',
  },
  featureDetail: {
    color: colors.textSecondary,
    ...type.caption,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginLeft: 48,
  },
  plans: {
    flexDirection: 'row',
    gap: space.sm + 4,
    marginTop: space.lg,
  },
  planTouch: {
    flex: 1,
  },
  planCard: {
    padding: space.md,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  bestBadge: {
    position: 'absolute',
    top: -10,
    right: space.sm + 4,
    backgroundColor: colors.accent,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  bestText: {
    color: colors.canvas,
    fontSize: 11,
    fontWeight: '700',
  },
  planName: {
    color: colors.textSecondary,
    ...type.subhead,
    fontWeight: '500',
  },
  planPrice: {
    color: colors.textPrimary,
    ...type.title,
    fontSize: 22,
    lineHeight: 28,
    marginTop: space.xs,
  },
  planPeriod: {
    color: colors.textSecondary,
    ...type.subhead,
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.xs,
    flexWrap: 'wrap',
  },
  planNote: {
    color: colors.textSecondary,
    ...type.caption,
  },
  savePill: {
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  saveText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '600',
  },
  spacer: {
    flex: 1,
    minHeight: space.lg,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.md,
  },
  footerText: {
    color: colors.textTertiary,
    ...type.caption,
  },
  footerDot: {
    color: colors.textTertiary,
    ...type.caption,
  },
});
