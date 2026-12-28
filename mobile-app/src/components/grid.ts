import { useWindowDimensions } from 'react-native';

export const GRID_GAP = 12;
export const GRID_PADDING = 16;

/** Product grid for this screen width: 2 columns on phones, more on tablets, every card the same width. */
export function useGrid(): { columns: number; cardWidth: number } {
  const { width } = useWindowDimensions();
  const columns = width >= 1000 ? 5 : width >= 760 ? 4 : width >= 560 ? 3 : 2;
  return { columns, cardWidth: Math.floor((width - GRID_PADDING * 2 - GRID_GAP * (columns - 1)) / columns) };
}
