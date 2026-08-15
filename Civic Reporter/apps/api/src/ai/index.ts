import type { AIProvider } from './provider';
import { NebiusProvider } from './nebiusProvider';

let activeProvider: AIProvider | null = null;

export const getAIProvider = (): AIProvider => {
  if (!activeProvider) {
    activeProvider = new NebiusProvider();
  }
  return activeProvider;
};

export const resetAIProvider = (): void => {
  activeProvider = null;
};

export type { AIProvider };
