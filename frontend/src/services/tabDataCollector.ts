// types/TabData.ts
export interface TabData {
    title: string;
    url: string;
    domain: string;
    favicon?: string;
    description?: string;
    keywords?: string[];
    images: string[];
    links: Array<{
      href: string;
      text: string;
      type: 'internal' | 'external';
    }>;
    textContent: string;
    headings: Array<{
      level: number;
      text: string;
    }>;
    metadata: {
      author?: string;
      publishedTime?: string;
      modifiedTime?: string;
      ogTitle?: string;
      ogDescription?: string;
      ogImage?: string;
    };
    performance?: {
      loadTime: number;
      domContentLoaded: number;
    };
    timestamp: number;
  }
  
  // services/tabDataCollector.ts
  export class TabDataCollector {
    
    // Основной метод сбора данных
    static async collectCurrentTabData(): Promise<TabData> {
      const tabData: TabData = {
        title: document.title,
        url: window.location.href,
        domain: window.location.hostname,
        favicon: this.getFavicon(),
        description: this.getDescription(),
        keywords: this.getKeywords(),
        images: this.getImages(),
        links: this.getLinks(),
        textContent: this.getTextContent(),
        headings: this.getHeadings(),
        metadata: this.getMetadata(),
        performance: this.getPerformanceData(),
        timestamp: Date.now()
      };
  
      return tabData;
    }
  
    // Получение favicon
    private static getFavicon(): string | undefined {
      const favicon = document.querySelector('link[rel="icon"]') as HTMLLinkElement ||
                     document.querySelector('link[rel="shortcut icon"]') as HTMLLinkElement ||
                     document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement;
      
      return favicon ? new URL(favicon.href, window.location.origin).href : undefined;
    }
  
    // Получение описания страницы
    private static getDescription(): string | undefined {
      const metaDescription = document.querySelector('meta[name="description"]') as HTMLMetaElement;
      return metaDescription?.content;
    }
  
    // Получение ключевых слов
    private static getKeywords(): string[] {
      const metaKeywords = document.querySelector('meta[name="keywords"]') as HTMLMetaElement;
      return metaKeywords?.content.split(',').map(k => k.trim()) || [];
    }
  
    // Сбор всех изображений
    private static getImages(): string[] {
      const images = Array.from(document.querySelectorAll('img'))
        .map(img => img.src)
        .filter(src => src && !src.startsWith('data:'))
        .map(src => new URL(src, window.location.origin).href);
      
      return [...new Set(images)]; // убираем дубликаты
    }
  
    // Сбор всех ссылок
    private static getLinks(): Array<{href: string; text: string; type: 'internal' | 'external'}> {
      const links = Array.from(document.querySelectorAll('a[href]'))
        .map(link => {
          const href = (link as HTMLAnchorElement).href;
          const text = link.textContent?.trim() || '';
          const isInternal = href.startsWith(window.location.origin);
          
          return {
            href,
            text,
            type: isInternal ? 'internal' as const : 'external' as const
          };
        })
        .filter(link => link.href && link.text);
      
      return links;
    }
  
    // Извлечение текстового контента
    private static getTextContent(): string {
      // Удаляем скрипты и стили
      const clone = document.cloneNode(true) as Document;
      const scripts = clone.querySelectorAll('script, style');
      scripts.forEach(el => el.remove());
      
      return clone.body?.textContent?.trim() || '';
    }
  
    // Получение заголовков
    private static getHeadings(): Array<{level: number; text: string}> {
      const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6'))
        .map(heading => ({
          level: parseInt(heading.tagName.charAt(1)),
          text: heading.textContent?.trim() || ''
        }))
        .filter(heading => heading.text);
      
      return headings;
    }
  
    // Сбор метаданных
    private static getMetadata() {
      const getMeta = (name: string) => {
        const meta = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`) as HTMLMetaElement;
        return meta?.content;
      };
  
      return {
        author: getMeta('author'),
        publishedTime: getMeta('article:published_time') || getMeta('publishedTime'),
        modifiedTime: getMeta('article:modified_time') || getMeta('modifiedTime'),
        ogTitle: getMeta('og:title'),
        ogDescription: getMeta('og:description'),
        ogImage: getMeta('og:image')
      };
    }
  
    // Данные производительности
    private static getPerformanceData() {
      if (!window.performance) return undefined;
      
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      
      return {
        loadTime: navigation.loadEventEnd - navigation.fetchStart,
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.fetchStart
      };
    }
  
    // Метод для расширения браузера
    static async collectFromActiveTab(): Promise<TabData | null> {
      if (typeof chrome !== 'undefined' && chrome.tabs) {
        return new Promise((resolve, reject) => {
          chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            if (tabs[0]?.id) {
              chrome.scripting.executeScript({
                target: {tabId: tabs[0].id},
                func: this.collectCurrentTabData
              }, (results) => {
                if (chrome.runtime.lastError) {
                  reject(chrome.runtime.lastError);
                } else {
                  resolve(results[0]?.result || null);
                }
              });
            } else {
              resolve(null);
            }
          });
        });
      } else {
        // Для веб-версии
        return this.collectCurrentTabData();
      }
    }
  }
  
  // hooks/useTabData.ts
  import { useState, useCallback } from 'react';
  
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
  
  // utils/dataExport.ts
  export const exportTabData = (data: TabData, format: 'json' | 'csv' = 'json') => {
    if (format === 'json') {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tab-data-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'csv') {
      const csvData = [
        ['Field', 'Value'],
        ['Title', data.title],
        ['URL', data.url],
        ['Domain', data.domain],
        ['Description', data.description || ''],
        ['Images Count', data.images.length.toString()],
        ['Links Count', data.links.length.toString()],
        ['Text Length', data.textContent.length.toString()],
        ['Timestamp', new Date(data.timestamp).toISOString()]
      ];
      
      const csv = csvData.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tab-data-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };