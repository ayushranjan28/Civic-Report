import { AIProvider } from './provider';
import { NebiusProvider } from './nebiusProvider';

// We can easily swap this out later for a different provider
let activeProvider: AIProvider | null = null;

export const getAIProvider = (): AIProvider => {
  if (!activeProvider) {
    activeProvider = new NebiusProvider();
  }
  return activeProvider;
};

export { AIProvider };
