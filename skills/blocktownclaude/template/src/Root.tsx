import React from 'react';
import { Composition } from 'remotion';
import example from '../episodes/example.json';
import { sceneSpans } from './lib/timing';
import type { Episode } from './lib/types';
import { CELL_H, ReviewSheet, type SheetProps } from './ReviewSheet';
import { BlockTownVideo } from './Video';

export const RemotionRoot: React.FC = () => (
  <>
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
  <Composition
    id="ReviewSheet"
    component={ReviewSheet}
    width={300 + 3 * 222}
    height={400}
    fps={30}
    durationInFrames={1}
    defaultProps={{ rows: [] } as SheetProps}
    calculateMetadata={({ props }) => ({ height: Math.max(400, props.rows.length * (CELL_H + 8)) })}
  />
  </>
);
