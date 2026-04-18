import { createContext, useContext } from 'react';

interface ChartSettings {
  showLabels: boolean;
}

export const ChartSettingsContext = createContext<ChartSettings>({ showLabels: false });

export function useChartSettings() {
  return useContext(ChartSettingsContext);
}
