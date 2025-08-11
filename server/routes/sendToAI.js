const axios = require('axios');
const logger = require('../utils/logger');

const webhookUrl = 'https://n8nmycooldomaincom.info/webhook-test/ai-reply'; 

// Функция для отправки данных в n8n
async function sendToN8N(data) {
  logger.n8n('Начало отправки данных в N8N', {
    member_id: data.member_id,
    message_length: data.message?.length,
    message_count: data.message_count,
    is_new_chat: data.is_new_chat,
    webhook_url: webhookUrl
  });

  try {
    // Небольшая задержка для избежания конфликтов
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const payload = {
      member_id: data.member_id,
      role: data.role,
      message: data.message,
      timestamp: data.timestamp,
      // Добавьте другие поля, которые нужны в n8n
      chat_id: data.chat_id,
      message_count: data.message_count,
      messages: data.messages, // Весь массив сообщений
      is_new_chat: data.is_new_chat
    };

    logger.debug('N8N', 'Отправка payload в N8N', {
      member_id: data.member_id,
      payload_size: JSON.stringify(payload).length,
      messages_count: data.messages?.length
    });

    const startTime = Date.now();
    const response = await axios.post(webhookUrl, payload, {
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000 // таймаут 10 секунд
    });
    
    const responseTime = Date.now() - startTime;
    
    logger.n8n('Успешная отправка в N8N', {
      member_id: data.member_id,
      status: response.status,
      response_time_ms: responseTime,
      response_data: response.data
    });
    
    return { success: true, status: response.status };
  } catch (error) {
    const errorDetails = {
      member_id: data.member_id,
      error_message: error.message,
      error_code: error.code,
      status: error.response?.status,
      response_data: error.response?.data,
      webhook_url: webhookUrl
    };
    
    if (error.response) {
      // Сервер ответил с кодом ошибки
      logger.error('N8N', 'HTTP ошибка при отправке в N8N', {
        ...errorDetails,
        response_status: error.response.status,
        response_headers: error.response.headers
      });
    } else if (error.request) {
      // Запрос был отправлен, но ответа не получено
      logger.error('N8N', 'Таймаут или сетевая ошибка при отправке в N8N', errorDetails);
    } else {
      // Ошибка при настройке запроса
      logger.error('N8N', 'Ошибка конфигурации запроса к N8N', errorDetails);
    }
    
    return { success: false, error: error.message };
  }
}

module.exports = { sendToN8N };