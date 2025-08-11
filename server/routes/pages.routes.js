const express = require('express');
const router = express.Router();
const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

// POST /api/pages - обработка веб-страниц
router.post('/pages', async (req, res) => {
  try {
    const { html, url, title, timestamp } = req.body;
    
    logger.info('PAGES', 'Получен запрос на обработку страницы', {
      url,
      timestamp,
      has_html: !!html,
      html_length: html ? html.length : 0
    });

    let pageHtml = html;
    let pageTitle = title;
    let extractedData = {};

    // Если HTML не пришел (веб-версия), скачиваем сами
    if (!pageHtml && url) {
      try {
        logger.info('PAGES', 'Скачиваем HTML страницы', { url });
        
        const response = await axios.get(url, {
          timeout: 10000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
          }
        });
        
        pageHtml = response.data;
        
        // Используем cheerio для парсинга HTML
        const $ = cheerio.load(pageHtml);
        pageTitle = $('title').text().trim() || url;
        
        // Извлекаем информацию
        extractedData = {
          title: pageTitle,
          description: $('meta[name="description"]').attr('content') || '',
          h1_tags: $('h1').map((i, el) => $(el).text().trim()).get(),
          links_count: $('a').length,
          images_count: $('img').length,
          text_content: $('body').text().replace(/\s+/g, ' ').trim().substring(0, 500)
        };
        
        logger.info('PAGES', 'HTML успешно обработан', {
          url,
          title: pageTitle,
          html_length: pageHtml.length
        });
        
      } catch (fetchError) {
        logger.error('PAGES', 'Ошибка скачивания страницы', {
          url,
          error: fetchError.message
        });
        
        return res.status(400).json({
          success: false,
          error: `Не удалось скачать страницу: ${fetchError.message}`,
          url
        });
      }
    }

    // WebSocket уведомление
    const io = req.app.get('io');
    io.emit('page-processed', {
      url,
      title: pageTitle,
      timestamp,
      data: extractedData
    });

    res.json({
      success: true,
      message: 'Страница успешно обработана',
      data: {
        url,
        title: pageTitle,
        timestamp,
        html_length: pageHtml ? pageHtml.length : 0,
        extracted: extractedData
      }
    });

  } catch (error) {
    logger.error('PAGES', 'Ошибка обработки страницы', {
      error: error.message,
      stack: error.stack
    });
    
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;