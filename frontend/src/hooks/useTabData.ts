import { useState, useCallback } from 'react';
import { TabDataCollector } from '../services/tabDataCollector';
import type { TabData } from '../types/types';

export const useTabData = () => {
  const [data, setData] = useState<TabData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const collectData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const tabData = await TabDataCollector.collectFromActiveTab();
      setData(tabData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сбора данных');
    } finally {
      setLoading(false);
    }
  }, []);

  const clearData = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return {
    data,
    loading,
    error,
    collectData,
    clearData
  };
};