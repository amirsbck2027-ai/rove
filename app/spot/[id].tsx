import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { SpotDetailSheet } from '../../components/SpotDetailSheet';
import { dismissModal } from '../../utils/nav';

export default function SpotRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SpotDetailSheet spotId={String(id)} onClose={dismissModal} />;
}
