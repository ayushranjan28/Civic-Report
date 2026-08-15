import type { VisionProvider } from './provider';
import { NebiusVisionProvider } from './nebiusProvider';

let activeVisionProvider: VisionProvider | null = null;

export const getVisionProvider = (): VisionProvider => {
  if (!activeVisionProvider) {
    activeVisionProvider = new NebiusVisionProvider();
  }
  return activeVisionProvider;
};

export const resetVisionProvider = (): void => {
  activeVisionProvider = null;
};

export type { VisionProvider };
