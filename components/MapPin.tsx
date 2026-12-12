import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, glass, type } from '../theme/tokens';
import type { Category } from '../types';
import { PulseRings } from './PulseRings';

const CATEGORY_ICON: Record<Category, keyof typeof Ionicons.glyphMap> = {
  food: 'restaurant',
  coffee: 'cafe',
  bar: 'wine',
};

interface Props {
  category: Category;
  active?: boolean;
  label?: string;
}

/** Liquid-glass teardrop pin used as a custom map marker child. */
export function MapPin({ category, active = false, label }: Props) {
  if (!active) return <PinShape size={34} category={category} />;
  return (
    <View style={styles.activeBox}>
      <PulseRings size={120} color="rgba(124,196,255,0.72)" style={styles.rings} />
      <View style={styles.activePin}>
        <PinShape size={40} category={category} active />
      </View>
      {label ? (
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

function PinShape({ size, category, active }: { size: number; category: Category; active?: boolean }) {
  const diag = Math.ceil(size * 1.42);
  return (
    <View style={{ width: diag, height: diag + 4, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderBottomRightRadius: 4,
          transform: [{ rotate: '45deg' }],
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: active ? glass.iceBorder : 'rgba(255,255,255,0.34)',
          shadowColor: active ? colors.accent : '#000000',
          shadowOpacity: active ? 0.42 : 0.28,
          shadowRadius: active ? 8 : 4,
          shadowOffset: { width: 0, height: 2 },
        }}
      >
        <LinearGradient
          colors={
            active
              ? ['rgba(165,218,255,0.92)', 'rgba(88,164,234,0.88)']
              : ['rgba(175,186,204,0.52)', 'rgba(98,112,132,0.48)']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={[StyleSheet.absoluteFill, styles.iconWrap]}>
        <Ionicons name={active ? 'pin' : CATEGORY_ICON[category]} size={active ? 19 : 15} color="#FFFFFF" />
      </View>
    </View>
  );
}

export const ACTIVE_PIN = { width: 260, height: 120, anchor: { x: 0.5, y: 0.5 } } as const;
export const INACTIVE_PIN = { width: 49, height: 54, anchor: { x: 0.5, y: 0.93 } } as const;

const styles = StyleSheet.create({
  activeBox: { width: ACTIVE_PIN.width, height: ACTIVE_PIN.height, alignItems: 'center' },
  rings: { position: 'absolute', top: 0, left: (ACTIVE_PIN.width - 120) / 2 },
  activePin: { position: 'absolute', top: 1, alignItems: 'center' },
  iconWrap: { alignItems: 'center', justifyContent: 'center', paddingBottom: 4 },
  label: {
    position: 'absolute',
    left: ACTIVE_PIN.width / 2 + 32,
    top: 15,
    maxWidth: 96,
    color: colors.textPrimary,
    ...type.callout,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
