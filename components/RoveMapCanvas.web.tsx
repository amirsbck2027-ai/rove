import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { CITY_REGIONS, SEED_FRIENDS } from '../data/seed';
import type { Spot } from '../types';
import { createRoveMapHtml, type MapCenter } from './RoveMapCanvasHtml';
import type { RoveMapCanvasHandle, RoveMapCanvasProps } from './RoveMapCanvas';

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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const isReady = useRef(false);
  const queuedCommands = useRef<Record<string, unknown>[]>([]);
  const spotLookup = useMemo(() => new Map(spots.map((spot) => [spot.id, spot])), [spots]);
  const center = initialCenter ?? CITY_REGIONS[city];
  const html = useMemo(
    () => createRoveMapHtml({ spots, friends, selectedSpotId, flowSpots, center, city }),
    // The initial document stays mounted; subsequent state travels over postMessage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const sendCommand = useCallback((command: Record<string, unknown>) => {
    if (!isReady.current || !iframeRef.current?.contentWindow) {
      queuedCommands.current.push(command);
      return;
    }
    iframeRef.current.contentWindow.postMessage(JSON.stringify(command), '*');
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (coordinate: MapCenter, zoom?: number) => sendCommand({ type: 'flyTo', coordinate, zoom }),
    toggle3D: () => sendCommand({ type: 'toggle3D' }),
    resetCompass: (coordinate?: MapCenter) => sendCommand({ type: 'resetCompass', coordinate }),
    showFlow: (nextSpots: Spot[]) => sendCommand({ type: 'showFlow', spots: nextSpots }),
    clearFlow: () => sendCommand({ type: 'clearFlow' }),
  }), [sendCommand]);

  useEffect(() => {
    sendCommand({ type: 'update', spots, friends, selectedSpotId, flowSpots, city });
  }, [city, flowSpots, friends, selectedSpotId, sendCommand, spots]);

  const handleMessage = useCallback((event: MessageEvent) => {
    if (event.source !== iframeRef.current?.contentWindow) return;
    const wrapped = event.data as { source?: string; payload?: string };
    if (wrapped?.source !== 'rove-map' || typeof wrapped.payload !== 'string') return;
    let message: { type?: string; spotId?: string; active?: boolean };
    try {
      message = JSON.parse(wrapped.payload) as typeof message;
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

  useEffect(() => {
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [handleMessage]);

  const frameProps = {
    ref: iframeRef,
    srcDoc: html,
    title: 'Rove 3D city map',
    allow: 'fullscreen',
    style: styles.frame,
    frameBorder: 0,
    scrolling: 'no',
  } as React.IframeHTMLAttributes<HTMLIFrameElement>;

  return (
    <View style={[styles.container, style]}>
      {React.createElement('iframe', frameProps)}
    </View>
  );
});

export default RoveMapCanvas;

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden', backgroundColor: '#060B12' },
  frame: { width: '100%', height: '100%', borderWidth: 0, display: 'flex', backgroundColor: '#060B12' },
});
