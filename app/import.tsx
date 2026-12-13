import React from 'react';
import { ImportSpotSheet } from '../components/ImportSpotSheet';
import { dismissModal } from '../utils/nav';

export default function ImportRoute() {
  return <ImportSpotSheet onClose={dismissModal} />;
}
