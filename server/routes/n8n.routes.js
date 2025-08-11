const express = require('express');
const router = express.Router();
const logger = require('../utils/logger');

router.post('/n8n-webhook', (req, res) => {
  logger.n8n('Получен ответ от N8N', {
    member_id: req.body.member_id,
    has_ai_response: !!req.body.ai_response,
    response_length: req.body.ai_response?.length,
    headers: {
      'user-agent': req.headers['user-agent'],
      'content-type': req.headers['content-type'],
      'x-forwarded-for': req.headers['x-forwarded-for']
    }
  });
  
  const { member_id, ai_response, timestamp } = req.body;
  
  if (!member_id) {
    logger.error('N8N', 'Отсутствует member_id в запросе от N8N', req.body);
    return res.status(400).json({ error: 'member_id обязателен' });
  }
  
  if (!ai_response) {
    logger.warn('N8N', 'Пустой AI ответ от N8N', { member_id });
  }
  
  try {
    // Проверяем доступность io
    const io = req.app.get('io');
    if (!io) {
      logger.error('N8N', 'WebSocket (io) не найден в приложении', { member_id });
      return res.status(500).json({ error: 'WebSocket не инициализован' });
    }
    
    // Отправляем через WebSocket в нужную комнату
    const room = `member_${member_id}`;
    const wsData = {
      ai_response,
      timestamp,
      from: 'n8n',
      member_id
    };
    
    io.to(room).emit('ai-response', wsData);
    
    logger.websocket('AI ответ отправлен в WebSocket комнату', {
      member_id,
      room,
      response_length: ai_response?.length,
      timestamp
    });
    
    logger.n8n('Запрос от N8N успешно обработан', {
      member_id,
      response_sent: true
    });
    
    res.status(200).json({ 
      success: true, 
      message: 'Данные получены и отправлены',
      member_id,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('N8N', 'Ошибка при обработке запроса от N8N', {
      member_id,
      error: error.message,
      stack: error.stack
    });
    
    res.status(500).json({ 
      error: 'Ошибка сервера: ' + error.message,
      member_id
    });
  }
});

module.exports = router;