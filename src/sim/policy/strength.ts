import { BUCKET, type Bucket } from '../../engine/belief/buckets';
import { DRAW_FLAG } from '../../engine/belief/features';
import { drawFeatureOf } from '../../engine/belief/drawFeatures';
import { omahaFeatureOf } from '../../engine/belief/omahaFeatures';
import { comboIndexOf } from '../../engine/cards';
import type { NpcInput } from './types';

export interface OwnStrength {
  bucket: Bucket;
  percentile: number;
  drawQuality: number;
  drawCountHint: number;
}

const BUCKET_PERCENTILE: Record<Bucket, number> = {
  [BUCKET.VALUE]: 0.9,
  [BUCKET.MEDIUM]: 0.6,
  [BUCKET.DRAW]: 0.35,
  [BUCKET.AIR]: 0.15,
};

function holdemDrawQuality(flags: number): number {
  if (flags & (DRAW_FLAG.FLUSH | DRAW_FLAG.OESD)) return 1;
  if (flags & DRAW_FLAG.DOUBLE_GUTSHOT) return 0.85;
  if (flags & DRAW_FLAG.GUTSHOT) return 0.6;
  if (flags & (DRAW_FLAG.BACKDOOR_FLUSH | DRAW_FLAG.BACKDOOR_STRAIGHT)) return 0.25;
  return 0;
}

export function ownStrength(input: NpcInput): OwnStrength {
  const board = input.view.board;
  if (input.view.variant === 'holdem') {
    const features = input.caches.features.get(board);
    const combo = comboIndexOf(input.ownHole[0], input.ownHole[1]);
    const bucket = features.bucket[combo] as Bucket;
    return {
      bucket,
      percentile: features.percentile[combo] ?? BUCKET_PERCENTILE[bucket],
      drawQuality: holdemDrawQuality(features.drawFlags[combo]),
      drawCountHint: 0,
    };
  }
  if (input.view.variant === 'omaha-hilo') {
    const feature = omahaFeatureOf(input.ownHole, board);
    return {
      bucket: feature.policyBucket,
      percentile: BUCKET_PERCENTILE[feature.policyBucket],
      drawQuality: Math.max(feature.highDrawQuality, feature.lowDrawQuality),
      drawCountHint: 0,
    };
  }
  const feature = drawFeatureOf(input.ownHole);
  return {
    bucket: feature.bucket,
    percentile: BUCKET_PERCENTILE[feature.bucket],
    drawQuality: feature.drawQuality,
    drawCountHint: feature.drawCountHint,
  };
}

export function bucketPercentile(bucket: Bucket): number {
  return BUCKET_PERCENTILE[bucket];
}
