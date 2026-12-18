import React from 'react';
import { Composition } from 'remotion';
import example from '../episodes/example.json';
import { sceneSpans } from './lib/timing';
import type { Episode } from './lib/types';
import { BlockTownVideo } from './Video';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="BlockTown"
    component={BlockTownVideo}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    defaultProps={example as unknown as Episode}
    calculateMetadata={({ props }) => {
      const fps = props.meta?.fps ?? 30;
      return { fps, durationInFrames: sceneSpans(props, fps).totalFrames };
    }}
  />
);
