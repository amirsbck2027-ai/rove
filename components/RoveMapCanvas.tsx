import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView as NativeWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { CITY_REGIONS, SEED_FRIENDS } from '../data/seed';
import type { Friend, Spot } from '../types';
import { createRoveMapHtml, type MapCenter } from './RoveMapCanvasHtml';

export interface RoveMapCanvasHandle {
  flyTo: (coordinate: MapCenter, zoom?: number) => void;
  toggle3D: () => void;
  resetCompass: (coordinate?: MapCenter) => void;
  showFlow: (spots: Spot[]) => void;
  clearFlow: () => void;
}

export interface RoveMapCanvasProps {
  spots: Spot[];
  selectedSpotId?: string | null;
  flowSpots?: Spot[];
  friends?: Friend[];
  city?: keyof typeof CITY_REGIONS;
  initialCenter?: MapCenter;
  onSpotPress?: (spot: Spot) => void;
  onFootprintChange?: (active: boolean) => void;
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
}

// WebView's SDK 58 declaration intersects its platform props with a default
// `undefined` generic. Keep the public package types, while restoring the
// component/ref shape expected by React 19 and React Native 0.88.
const WebView = NativeWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<{ injectJavaScript: (script: string) => void }> }
>;

export const RoveMapCanvas = forwardRef<RoveMapCanvasHandle, RoveMapCanvasProps>(function RoveMapCanvas(
  {
    spots,
    selectedSpotId = null,
    flowSpots = [],
    friends = SEED_FRIENDS,
    city = 'Singapore',
    initialCenter,
    onSpotPress,
    onFootprintChange,
    onReady,
    style,
  },
  ref,
) {
  const webViewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const isReady = useRef(false);
  const queuedCommands = useRef<Record<string, unknown>[]>([]);
  const spotLookup = useMemo(() => new Map(spots.map((spot) => [spot.id, spot])), [spots]);
  const center = initialCenter ?? CITY_REGIONS[city];
  const html = useMemo(
    () => createRoveMapHtml({ spots, friends, selectedSpotId, flowSpots, center, city }),
    // The initial document is stable. Later changes travel over the message bridge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const sendCommand = useCallback((command: Record<string, unknown>) => {
    if (!isReady.current) {
      queuedCommands.current.push(command);
      return;
    }
    const serialized = JSON.stringify(command).replace(/</g, '\\u003c');
    webViewRef.current?.injectJavaScript(
      `window.dispatchEvent(new CustomEvent('rove-map-command',{detail:${serialized}})); true;`,
    );
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (coordinate, zoom) => sendCommand({ type: 'flyTo', coordinate, zoom }),
    toggle3D: () => sendCommand({ type: 'toggle3D' }),
    resetCompass: (coordinate?: MapCenter) => sendCommand({ type: 'resetCompass', coordinate }),
    showFlow: (nextSpots) => sendCommand({ type: 'showFlow', spots: nextSpots }),
    clearFlow: () => sendCommand({ type: 'clearFlow' }),
  }), [sendCommand]);

  useEffect(() => {
    sendCommand({ type: 'update', spots, friends, selectedSpotId, flowSpots, city });
  }, [city, flowSpots, friends, selectedSpotId, sendCommand, spots]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    let message: { type?: string; spotId?: string; active?: boolean };
    try {
      message = JSON.parse(event.nativeEvent.data) as typeof message;
    } catch {
      return;
    }
    if (message.type === 'ready') {
      isReady.current = true;
      onReady?.();
      queuedCommands.current.splice(0).forEach((command) => sendCommand(command));
    } else if (message.type === 'spotPress' && message.spotId) {
      const spot = spotLookup.get(message.spotId);
      if (spot) onSpotPress?.(spot);
    } else if (message.type === 'footprintChange' && typeof message.active === 'boolean') {
      onFootprintChange?.(message.active);
    }
  }, [onFootprintChange, onReady, onSpotPress, sendCommand, spotLookup]);

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: 'https://rove.app' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onMessage={handleMessage}
        scrollEnabled={false}
        bounces={false}
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        style={styles.webView}
        containerStyle={styles.webView}
        accessibilityLabel="Rove 3D city map"
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden', backgroundColor: '#060B12' },
  webView: { flex: 1, backgroundColor: '#060B12' },
});

export default RoveMapCanvas;
