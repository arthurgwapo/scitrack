import React from 'react';
import { Composition } from 'remotion';
import { Ad } from './Ad';
export const RemotionRoot: React.FC = () => (
  <Composition id="SciTrackAd" component={Ad} durationInFrames={2700} fps={30} width={1920} height={1080} />
);
