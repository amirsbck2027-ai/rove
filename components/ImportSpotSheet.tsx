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
import {
  extractFromLink,
  fallbackPhotoForCategory,
  parseLink,
  searchPlaces,
  type LinkExtraction,
  type PlaceCandidate,
} from '../services/importer';
import { useRoveStore } from '../store/useRoveStore';
import { colors, layout, radii, space, type } from '../theme/tokens';
import { lightImpact } from '../utils/haptics';
import { CATEGORY_LABEL, priceLabel } from '../utils/spots';
import { BottomSheet } from './BottomSheet';
import { GlassButton, GlassPill, GlassSurface } from './GlassSurface';

const DEMO_LINKS = {
  Singapore: 'https://www.google.com/maps/place/Nylon+Coffee+Roasters/@1.276814,103.839832,17z',
  Tokyo: 'https://www.google.com/maps/place/Fuglen+Tokyo/@35.6673,139.6897,17z',
} as const;

export function ImportSpotSheet({ onClose }: { onClose: () => void }) {
  const collections = useRoveStore((s) => s.collections);
  const userLocation = useRoveStore((s) => s.userLocation);
  const city = useRoveStore((s) => s.city);
  const addSpot = useRoveStore((s) => s.addSpot);
  const addCollection = useRoveStore((s) => s.addCollection);
  const requestFocus = useRoveStore((s) => s.requestFocus);

  const [url, setUrl] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [extraction, setExtraction] = useState<LinkExtraction | null>(null);

  const [placeQuery, setPlaceQuery] = useState('');
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceCandidate[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlaceCandidate | null>(null);

  const [note, setNote] = useState('');
  const [selectedLists, setSelectedLists] = useState<string[]>([]);
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');

  const parsed = useMemo(() => parseLink(url), [url]);
  const linkReqId = useRef(0);
  const searchReqId = useRef(0);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const lRef = linkReqId;
    const sRef = searchReqId;
    const tRef = searchTimer;
    return () => {
      lRef.current += 1;
      sRef.current += 1;
      if (tRef.current) clearTimeout(tRef.current);
    };
  }, []);

  const pickDefaultLists = (place: PlaceCandidate): string[] => {
    const ids: string[] = [];
    const available = new Set(collections.map((c) => c.id));
    if (place.city.toLowerCase().includes('singapore') && available.has('singapore-gems')) {
      ids.push('singapore-gems');
    } else if (place.city.toLowerCase().includes('tokyo') && available.has('tokyo-2027')) {
      ids.push('tokyo-2027');
    }
    if (place.category === 'coffee' && available.has('hidden-coffee')) {
      ids.push('hidden-coffee');
    } else if (available.has('late-night-eats')) {
      ids.push('late-night-eats');
    }
    return ids;
  };

  const selectPlace = (place: PlaceCandidate) => {
    lightImpact();
    setSelectedPlace(place);
    setSearchResults([]);
    setSelectedLists((prev) => (prev.length > 0 ? prev : pickDefaultLists(place)));
  };

  const applyUrl = (next: string) => {
    setUrl(next);
    const id = ++linkReqId.current;
    const info = parseLink(next);
    if (!info.valid) {
      setExtraction(null);
      setLinkBusy(false);
      return;
    }

    setLinkBusy(true);
    setSelectedPlace(null);
    extractFromLink(next, userLocation)
      .then((res) => {
        if (linkReqId.current !== id) return;
        setExtraction(res);
        if (res.videoTitle && !note.trim()) {
          setNote(
            res.videoTitle
              .replace(/#[a-z0-9_]+/gi, '')
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 120),
          );
        }
        if (res.matchedPlace) {
          setSelectedPlace(res.matchedPlace);
          setSelectedLists(pickDefaultLists(res.matchedPlace));
          setPlaceQuery(res.matchedPlace.name);
          setSearchResults([]);
        } else {
          setPlaceQuery(res.detectedQuery);
          setSearchResults(res.suggestions);
        }
      })
      .finally(() => {
        if (linkReqId.current === id) setLinkBusy(false);
      });
  };

  const runPlaceSearch = (next: string) => {
    setPlaceQuery(next);
    if (selectedPlace && next.trim() !== selectedPlace.name) {
      setSelectedPlace(null);
    }
    if (searchTimer.current) clearTimeout(searchTimer.current);

    const trimmed = next.trim();
    const id = ++searchReqId.current;
    if (trimmed.length < 2) {
      setSearchResults(extraction?.suggestions ?? []);
      setSearchBusy(false);
      return;
    }

    setSearchBusy(true);
    searchTimer.current = setTimeout(() => {
      searchPlaces(trimmed, userLocation, 5)
        .then((results) => {
          if (searchReqId.current !== id) return;
          setSearchResults(results);
        })
        .finally(() => {
          if (searchReqId.current === id) setSearchBusy(false);
        });
    }, 260);
  };

  const handleClose = () => {
    linkReqId.current += 1;
    searchReqId.current += 1;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    Keyboard.dismiss();
    onClose();
  };

  const pasteFromClipboard = async () => {
    lightImpact();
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
    lightImpact();
  };

  const saveToMap = (closeSheet: (onDone?: () => void) => void) => {
    if (!selectedPlace) return;
    const source = extraction?.source ?? (parsed.valid ? parsed.source : 'maps');
    const photo = extraction?.thumbnailUrl || fallbackPhotoForCategory(selectedPlace.category);
    const cleanedNote =
      note.trim() ||
      (extraction?.authorName ? `Saved from ${extraction.authorName}` : selectedPlace.address);

    const res = addSpot({
      name: selectedPlace.name,
      category: selectedPlace.category,
      cuisine: selectedPlace.cuisine,
      price: selectedPlace.price,
      latitude: selectedPlace.latitude,
      longitude: selectedPlace.longitude,
      city: selectedPlace.city,
      photo,
      rating: 4.7,
      opensAt: selectedPlace.category === 'bar' ? 17 : selectedPlace.category === 'coffee' ? 8 : 11,
      closesAt: selectedPlace.category === 'bar' ? 25 : selectedPlace.category === 'coffee' ? 18 : 22,
      source,
      note: cleanedNote,
      collections: selectedLists,
      savedBy: [],
      visited: false,
      realScore: 93,
      liveWait: 0,
      waitStatus: 'no-wait',
      insiderTip: cleanedNote,
      district: selectedPlace.city,
      userVote: null,
    });

    try {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch {
      // Haptics unavailable on device.
    }
    Keyboard.dismiss();
    requestFocus(res.id);
    closeSheet(() => router.navigate('/'));
  };

  const previewPhoto = selectedPlace
    ? extraction?.thumbnailUrl || fallbackPhotoForCategory(selectedPlace.category)
    : null;

  return (
    <BottomSheet onClose={handleClose} floating={false}>
      {(closeSheet) => (
        <View style={styles.body}>
          <View style={styles.header}>
            <Text style={styles.title}>Import Spot</Text>
            <GlassButton
              size={40}
              haptic="none"
              accessibilityLabel="Close"
              onPress={() => closeSheet()}
              icon={<Ionicons name="close" size={20} color={colors.textPrimary} />}
            />
          </View>

          {/* Step 1: TikTok / IG / Maps URL Pill */}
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
            {linkBusy ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : parsed.valid ? (
              <Pressable
                hitSlop={8}
                accessibilityLabel="Clear link"
                onPress={() => applyUrl('')}
                style={styles.validBadge}
              >
                <Ionicons name="checkmark" size={14} color={colors.canvas} />
              </Pressable>
            ) : (
              <Pressable hitSlop={8} onPress={pasteFromClipboard}>
                <Text style={styles.pasteBtn}>Paste</Text>
              </Pressable>
            )}
          </GlassSurface>

          {!parsed.valid && !selectedPlace && (
            <View style={styles.demoRow}>
              <GlassPill
                label="Paste Demo Link"
                height={34}
                icon={<Ionicons name="sparkles-outline" size={14} color={colors.accent} />}
                onPress={() => applyUrl(DEMO_LINKS[city] ?? DEMO_LINKS.Singapore)}
              />
            </View>
          )}

          {/* Real video/link status card */}
          {extraction && !linkBusy && (
            <View style={styles.metaCardWrap}>
              <GlassSurface variant="elevated" radius={radii.md} style={styles.metaCard}>
                {extraction.thumbnailUrl ? (
                  <Image
                    source={{ uri: extraction.thumbnailUrl }}
                    style={styles.videoThumb}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <View style={styles.videoIconBox}>
                    <Ionicons
                      name={
                        extraction.source === 'tiktok'
                          ? 'logo-tiktok'
                          : extraction.source === 'instagram'
                            ? 'logo-instagram'
                            : 'map-outline'
                      }
                      size={18}
                      color={colors.accent}
                    />
                  </View>
                )}
                <View style={styles.metaInfo}>
                  {extraction.videoTitle ? (
                    <Text style={styles.metaTitle} numberOfLines={2}>
                      {extraction.videoTitle}
                    </Text>
                  ) : null}
                  <Text style={styles.metaStatus} numberOfLines={2}>
                    {extraction.authorName ? `@${extraction.authorName} \u00b7 ` : ''}
                    {extraction.statusNote}
                  </Text>
                </View>
              </GlassSurface>
            </View>
          )}

          {/* Step 2: Live real-place search */}
          {!selectedPlace && (
            <View style={styles.searchSection}>
              <Text style={styles.sectionLabel}>
                {extraction ? 'CONFIRM REAL PLACE' : 'OR SEARCH A PLACE DIRECTLY'}
              </Text>
              <GlassSurface radius={radii.md} style={styles.placeSearchBar}>
                <Ionicons name="search" size={17} color={colors.textSecondary} />
                <TextInput
                  value={placeQuery}
                  onChangeText={runPlaceSearch}
                  placeholder="Search cafe, bar, or restaurant (e.g. Nylon Coffee)"
                  placeholderTextColor={colors.textTertiary}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={styles.urlInput}
                  selectionColor={colors.accent}
                />
                {searchBusy ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : placeQuery.length > 0 ? (
                  <Pressable hitSlop={8} onPress={() => runPlaceSearch('')}>
                    <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
                  </Pressable>
                ) : null}
              </GlassSurface>

              {searchResults.length > 0 ? (
                <GlassSurface radius={radii.md} style={styles.resultsCard}>
                  {searchResults.map((place, idx) => (
                    <React.Fragment key={place.id}>
                      {idx > 0 && <View style={styles.divider} />}
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => selectPlace(place)}
                        style={styles.resultRow}
                      >
                        <View style={styles.resultPin}>
                          <Ionicons name="location-outline" size={16} color={colors.accent} />
                        </View>
                        <View style={styles.resultCopy}>
                          <Text style={styles.resultName} numberOfLines={1}>
                            {place.name}
                          </Text>
                          <Text style={styles.resultAddress} numberOfLines={1}>
                            {place.address}
                          </Text>
                        </View>
                        <Text style={styles.resultTag}>{CATEGORY_LABEL[place.category]}</Text>
                      </Pressable>
                    </React.Fragment>
                  ))}
                </GlassSurface>
              ) : placeQuery.trim().length >= 2 && !searchBusy ? (
                <Text style={styles.noMatchText}>
                  No matching place found — try adding the street or city name.
                </Text>
              ) : null}
            </View>
          )}

          {/* Step 3: Confirmed real place preview + editable note + Save to List */}
          {selectedPlace && (
            <View style={styles.extracted}>
              <GlassSurface radius={radii.lg} style={styles.previewCard}>
                <View style={styles.previewTop}>
                  {previewPhoto ? (
                    <Image
                      source={{ uri: previewPhoto }}
                      style={styles.thumb}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : null}
                  <View style={styles.previewInfo}>
                    <View style={styles.previewNameRow}>
                      <Text style={styles.spotName} numberOfLines={1}>
                        {selectedPlace.name}
                      </Text>
                      <Pressable
                        hitSlop={8}
                        onPress={() => {
                          setSelectedPlace(null);
                          runPlaceSearch(selectedPlace.name);
                        }}
                      >
                        <Text style={styles.changeBtn}>Change</Text>
                      </Pressable>
                    </View>
                    <Text style={styles.spotMeta} numberOfLines={1}>
                      {selectedPlace.cuisine} {'\u2022'} {priceLabel(selectedPlace.price)} {'\u2022'} {selectedPlace.city}
                    </Text>
                    <Text style={styles.spotAddress} numberOfLines={1}>
                      {selectedPlace.address}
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
            </View>
          )}

          <GlassButton
            variant="accent"
            glow
            label="Save to Map"
            height={56}
            disabled={!selectedPlace || linkBusy}
            onPress={() => saveToMap(closeSheet)}
            style={styles.saveBtn}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.sheetX },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.md,
  },
  title: { color: colors.textPrimary, ...type.title },
  urlBar: {
    height: 52,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
  },
  urlInput: {
    flex: 1,
    minWidth: 0,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  pasteBtn: { color: colors.accent, ...type.subhead, fontWeight: '600' },
  validBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoRow: { marginTop: space.sm + 2, flexDirection: 'row' },
  metaCardWrap: { marginTop: space.sm + 4 },
  metaCard: {
    padding: space.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
  },
  videoThumb: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  videoIconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaInfo: { flex: 1, minWidth: 0, gap: 2 },
  metaTitle: { color: colors.textPrimary, ...type.subhead, fontWeight: '600' },
  metaStatus: { color: colors.textSecondary, ...type.caption },
  searchSection: { marginTop: space.md },
  placeSearchBar: {
    height: 48,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
  },
  resultsCard: { marginTop: space.sm, paddingHorizontal: space.sm + 4 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    paddingVertical: space.sm + 4,
  },
  resultPin: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCopy: { flex: 1, minWidth: 0, gap: 2 },
  resultName: { color: colors.textPrimary, ...type.subhead, fontWeight: '600' },
  resultAddress: { color: colors.textSecondary, ...type.caption },
  resultTag: { color: colors.textTertiary, ...type.caption },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginLeft: 40,
  },
  noMatchText: {
    color: colors.textTertiary,
    ...type.caption,
    marginTop: space.sm,
    marginLeft: space.xs,
  },
  extracted: { marginTop: space.md },
  previewCard: { padding: space.md, gap: space.sm + 4 },
  previewTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4 },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  previewInfo: { flex: 1, minWidth: 0, gap: 2 },
  previewNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  spotName: { flex: 1, minWidth: 0, color: colors.textPrimary, ...type.headline },
  changeBtn: { color: colors.accent, ...type.caption, fontWeight: '600' },
  spotMeta: { color: colors.textSecondary, ...type.subhead },
  spotAddress: { color: colors.textTertiary, ...type.caption },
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
    minWidth: 0,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  sectionLabel: {
    color: colors.textTertiary,
    ...type.overline,
    marginTop: space.md,
    marginBottom: space.sm,
  },
  listChips: { gap: space.sm, paddingVertical: space.xs },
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
    minWidth: 0,
    color: colors.textPrimary,
    ...type.subhead,
    paddingVertical: 0,
  },
  createAction: { color: colors.accent, ...type.subhead, fontWeight: '600' },
  saveBtn: { marginTop: space.lg, alignSelf: 'stretch' },
});
