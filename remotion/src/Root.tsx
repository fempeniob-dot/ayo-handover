import React from 'react';
import { Composition } from 'remotion';
import { AyoIntro, INTRO_FRAMES, FPS } from './AyoIntro';

export const Root: React.FC = () => (
  <>
    <Composition id="AyoIntro" component={AyoIntro} durationInFrames={INTRO_FRAMES} fps={FPS} width={1080} height={1080} defaultProps={{ tagline: 'Move better. Live better.' }} />
    <Composition id="AyoIntroWide" component={AyoIntro} durationInFrames={INTRO_FRAMES} fps={FPS} width={1920} height={1080} defaultProps={{ tagline: 'Move better. Live better.' }} />
  </>
);
