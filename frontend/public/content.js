console.log('Content script загружен');

const getPageData = () => {
  return {
    html: document.documentElement.outerHTML,
    url: window.location.href,
    title: document.title,
    timestamp: new Date().toISOString()
  };
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script получил сообщение:', request);
  
  if (request.type === 'GET_PAGE_HTML') {
    try {
      const pageData = getPageData();
      console.log('Отправляем данные страницы:', pageData);
      sendResponse(pageData);
    } catch (error) {
      console.error('Ошибка в content script:', error);
      sendResponse({ error: error.message });
    }
  }
  return true; // Важно для асинхронных ответов
});