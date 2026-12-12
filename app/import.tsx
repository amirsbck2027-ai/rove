import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { BottomSheet } from '../components/BottomSheet';
import { GlassButton, GlassPill, GlassSurface } from '../components/GlassSurface';
import { DEMO_TIKTOK_URL } from '../data/seed';
import { extractSpot, parseLink, type ExtractedSpot } from '../services/importer';
import { useRoveStore } from '../store/useRoveStore';
import { colors, layout, radii, space, type } from '../theme/tokens';
import { dismissModal } from '../utils/nav';
import { CATEGORY_LABEL, priceLabel } from '../utils/spots';

export default function ImportScreen() {
  const collections = useRoveStore((s) => s.collections);
  const addSpot = useRoveStore((s) => s.addSpot);
  const addCollection = useRoveStore((s) => s.addCollection);
  const requestFocus = useRoveStore((s) => s.requestFocus);

  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<ExtractedSpot | null>(null);
  const [note, setNote] = useState('');
  const [selectedLists, setSelectedLists] = useState<string[]>(['hidden-coffee']);
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const parsed = useMemo(() => parseLink(url), [url]);
  const reqId = useRef(0);

  useEffect(() => {
    const ref = reqId;
    return () => {
      ref.current += 1;
    };
  }, []);

  const applyUrl = (next: string) => {
    setUrl(next);
    const id = ++reqId.current;
    if (!parseLink(next).valid) {
      setDraft(null);
      setBusy(false);
      return;
    }
    setBusy(true);
    extractSpot(next)
      .then((res) => {
        if (reqId.current !== id) return;
        setDraft(res);
        setNote(res.note);
        setSelectedLists([res.category === 'coffee' ? 'hidden-coffee' : 'late-night-eats']);
      })
      .finally(() => {
        if (reqId.current === id) setBusy(false);
      });
  };

  const close = () => {
    reqId.current += 1;
    Keyboard.dismiss();
    dismissModal();
  };

  const pasteFromClipboard = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const text = await Clipboard.getStringAsync();
    if (text.trim()) applyUrl(text.trim());
  };

  const toggleList = (id: string) => {
    setSelectedLists((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const commitNewList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) {
      setCreatingList(false);
      return;
    }
    const id = addCollection(trimmed);
    setSelectedLists((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setNewListName('');
    setCreatingList(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const saveToMap = () => {
    if (!draft) return;
    const res = addSpot({
      ...draft,
      note: note.trim() || draft.note,
      city: 'Tokyo',
      rating: 4.8,
      opensAt: 8,
      closesAt: 23,
      collections: selectedLists,
      savedBy: [],
      visited: false,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Keyboard.dismiss();
    requestFocus(res.id);
    dismissModal();
    router.navigate('/');
  };

  return (
    <BottomSheet onClose={close} floating={false}>
      {(closeSheet) => (
        <View style={styles.body}>
          <View style={styles.header}>
            <Text style={styles.title}>Import Spot</Text>
            <GlassButton
              size={40}
              haptic="none"
              accessibilityLabel="Close"
              onPress={closeSheet}
              icon={<Ionicons name="close" size={20} color={colors.textPrimary} />}
            />
          </View>

          <GlassSurface radius={radii.pill} style={styles.urlBar}>
            <Ionicons name="link-outline" size={18} color={colors.textSecondary} />
            <TextInput
              value={url}
              onChangeText={applyUrl}
              placeholder="Paste TikTok, Instagram, or Maps link..."
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              style={styles.urlInput}
              selectionColor={colors.accent}
            />
            {parsed.valid ? (
              <View style={styles.validBadge}>
                <Ionicons name="checkmark" size={14} color={colors.textPrimary} />
              </View>
            ) : (
              <Pressable hitSlop={8} onPress={pasteFromClipboard}>
                <Text style={styles.pasteBtn}>Paste</Text>
              </Pressable>
            )}
          </GlassSurface>

          {!parsed.valid && (
            <View style={styles.demoRow}>
              <GlassPill
                label="Paste Demo TikTok Link"
                height={36}
                icon={<Ionicons name="logo-tiktok" size={14} color={colors.accent} />}
                onPress={() => applyUrl(DEMO_TIKTOK_URL)}
              />
            </View>
          )}

          {busy && (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={styles.loadingText}>Extracting place details...</Text>
            </View>
          )}

          {draft && !busy && (
            <Animated.View entering={FadeIn.duration(180)} style={styles.extracted}>
              <GlassSurface radius={radii.lg} style={styles.previewCard}>
                <View style={styles.previewTop}>
                  <Image
                    source={{ uri: draft.photo }}
                    style={styles.thumb}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                  <View style={styles.previewInfo}>
                    <Text style={styles.spotName} numberOfLines={1}>
                      {draft.name}
                    </Text>
                    <Text style={styles.spotMeta} numberOfLines={1}>
                      {CATEGORY_LABEL[draft.category]}  {'\u2022'}  {priceLabel(draft.price)}  {'\u2022'}  Extracted from video
                    </Text>
                  </View>
                </View>

                <View style={styles.noteInputWrap}>
                  <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    placeholder="Add a note (e.g. what to order)..."
                    placeholderTextColor={colors.textTertiary}
                    style={styles.noteInput}
                    selectionColor={colors.accent}
                  />
                </View>
              </GlassSurface>

              <Text style={styles.sectionLabel}>SAVE TO LIST</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listChips}
              >
                {collections.map((c) => (
                  <GlassPill
                    key={c.id}
                    label={c.name}
                    height={38}
                    active={selectedLists.includes(c.id)}
                    onPress={() => toggleList(c.id)}
                  />
                ))}
                <GlassPill
                  label="+ New"
                  height={38}
                  active={creatingList}
                  onPress={() => setCreatingList((v) => !v)}
                />
              </ScrollView>

              {creatingList && (
                <GlassSurface radius={radii.md} style={styles.newListWrap}>
                  <TextInput
                    value={newListName}
                    onChangeText={setNewListName}
                    placeholder="New list name..."
                    placeholderTextColor={colors.textTertiary}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={commitNewList}
                    style={styles.newListInput}
                    selectionColor={colors.accent}
                  />
                  <Pressable hitSlop={8} onPress={commitNewList}>
                    <Text style={styles.createAction}>Add</Text>
                  </Pressable>
                </GlassSurface>
              )}
            </Animated.View>
          )}

          <GlassButton
            variant="ice"
            label="Save to Map"
            height={56}
            disabled={!draft || busy}
            onPress={saveToMap}
            style={styles.saveBtn}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.sheetX,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  title: {
    color: colors.textPrimary,
    ...type.title,
  },
  urlBar: {
    height: 52,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
  },
  urlInput: {
    flex: 1,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  pasteBtn: {
    color: colors.accent,
    ...type.subhead,
    fontWeight: '600',
  },
  validBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoRow: {
    marginTop: space.sm + 4,
    flexDirection: 'row',
  },
  loadingBox: {
    paddingVertical: space.xl,
    alignItems: 'center',
    gap: space.sm,
  },
  loadingText: {
    color: colors.textSecondary,
    ...type.subhead,
  },
  extracted: {
    marginTop: space.md,
  },
  previewCard: {
    padding: space.md,
    gap: space.sm + 4,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  previewInfo: {
    flex: 1,
    gap: 4,
  },
  spotName: {
    color: colors.textPrimary,
    ...type.headline,
  },
  spotMeta: {
    color: colors.textSecondary,
    ...type.subhead,
  },
  noteInputWrap: {
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    paddingHorizontal: space.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  noteInput: {
    flex: 1,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  sectionLabel: {
    color: colors.textTertiary,
    ...type.overline,
    marginTop: space.lg,
    marginBottom: space.sm,
  },
  listChips: {
    gap: space.sm,
    paddingVertical: space.xs,
  },
  newListWrap: {
    marginTop: space.sm,
    height: 44,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  newListInput: {
    flex: 1,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  createAction: {
    color: colors.accent,
    ...type.subhead,
    fontWeight: '600',
  },
  saveBtn: {
    marginTop: space.lg,
    alignSelf: 'stretch',
  },
});
