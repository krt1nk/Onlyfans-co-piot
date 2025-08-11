const Chat = require('../models/chat');
const connectDB = require('../utils/mongodb');
const { sendToN8N } = require('../routes/sendToAI');
const logger = require('../utils/logger');

async function handleWebhook(req, res) {
  logger.webhook('Новый входящий запрос', {
    member_id: req.body.member_id,
    message_length: req.body.message?.length,
    role: req.body.role,
    ip: req.ip
  });
  
  const { member_id, message, role = 'user' } = req.body;

  if (!member_id || !message) {
    logger.error('WEBHOOK', 'Отсутствуют обязательные поля', { member_id, has_message: !!message });
    return res.status(400).json({ error: 'member_id и message обязательны' });
  }

  const newMessage = { role, content: message, timestamp: new Date() };

  try {
    logger.debug('WEBHOOK', 'Поиск чата в MongoDB', { member_id });
    
    // Ищем документ по member_id
    let chat = await Chat.findOne({ member_id });
    let isNewChat = false;

    if (!chat) {
      logger.info('WEBHOOK', 'Создание нового чата', { member_id });
      // Создаём новый документ с правильной структурой
      chat = new Chat({
        member_id,
        history: { messages: [newMessage] }
      });
      await chat.save();
      isNewChat = true;
      logger.mongodb('Создан новый чат', { member_id, chat_id: chat._id });
    } else {
      logger.debug('WEBHOOK', 'Добавление сообщения в существующий чат', { 
        member_id, 
        current_messages: chat.history.messages.length 
      });
      // Добавляем сообщение в существующий чат
      chat.history.messages.push(newMessage);
      await chat.save();
      logger.mongodb('Сообщение добавлено в чат', { 
        member_id, 
        chat_id: chat._id, 
        total_messages: chat.history.messages.length 
      });
    }

    logger.n8n('Отправка данных в N8N', {
      member_id,
      message_count: chat.history.messages.length,
      is_new_chat: isNewChat
    });
    
    // После успешного сохранения в MongoDB отправляем в n8n
    const n8nResult = await sendToN8N({
      member_id: member_id,
      role: role,
      message: message,
      timestamp: newMessage.timestamp,
      chat_id: chat._id,
      message_count: chat.history.messages.length,
      messages: chat.history.messages, // Весь массив сообщений
      is_new_chat: isNewChat
    });

    if (n8nResult.success) {
      logger.n8n('Успешная отправка в N8N', { member_id, status: n8nResult.status });
    } else {
      logger.error('N8N', 'Ошибка отправки в N8N', { member_id, error: n8nResult.error });
    }

    logger.webhook('Запрос успешно обработан', {
      member_id,
      chat_id: chat._id,
      message_count: chat.history.messages.length,
      n8n_success: n8nResult.success
    });

    // Возвращаем ответ клиенту
    res.status(200).json({ 
      success: true, 
      chat: {
        _id: chat._id,
        member_id: chat.member_id,
        message_count: chat.history.messages.length
      },
      n8n_sent: n8nResult.success,
      n8n_status: n8nResult.status || n8nResult.error,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('WEBHOOK', 'Критическая ошибка при обработке webhook', {
      member_id,
      error: error.message,
      stack: error.stack
    });
    
    res.status(500).json({ 
      error: 'Ошибка при сохранении сообщения',
      details: error.message,
      timestamp: new Date().toISOString()
    });
  }
}

// Новый endpoint для получения ответа от n8n/AI
async function handleAIResponse(req, res) {
  logger.webhook('Получен AI ответ', {
    member_id: req.body.member_id,
    role: req.body.role,
    response_length: req.body.message?.length
  });

  const { member_id, message, role = 'assistant' } = req.body;

  if (!member_id || !message) {
    logger.error('WEBHOOK', 'AI Response: отсутствуют обязательные поля', { member_id, has_message: !!message });
    return res.status(400).json({ error: 'member_id и message обязательны для AI ответа' });
  }

  const aiMessage = { role, content: message, timestamp: new Date() };

  try {
    // Ищем чат по member_id
    let chat = await Chat.findOne({ member_id });

    if (!chat) {
      logger.error('WEBHOOK', 'Чат не найден для AI ответа', { member_id });
      return res.status(404).json({ error: 'Чат не найден для member_id: ' + member_id });
    }

    // Добавляем ответ AI в историю
    chat.history.messages.push(aiMessage);
    await chat.save();

    logger.mongodb('AI ответ сохранен в чат', {
      member_id,
      chat_id: chat._id,
      total_messages: chat.history.messages.length
    });

    // Отправляем WebSocket уведомление клиенту
    const io = req.app.get('io');
    io.to(`member_${member_id}`).emit('ai-response', {
      member_id: member_id,
      message: message,
      role: role,
      timestamp: aiMessage.timestamp,
      chat_id: chat._id
    });

    logger.websocket('AI ответ отправлен через WebSocket', {
      member_id,
      room: `member_${member_id}`,
      message_length: message.length
    });

    res.status(200).json({ 
      success: true, 
      message: 'AI ответ сохранен и отправлен через WebSocket',
      chat_id: chat._id,
      message_count: chat.history.messages.length
    });

  } catch (error) {
    logger.error('WEBHOOK', 'Ошибка при обработке AI ответа', {
      member_id,
      error: error.message,
      stack: error.stack
    });
    
    res.status(500).json({ error: 'Ошибка при сохранении AI ответа' });
  }
}

module.exports = { handleWebhook, handleAIResponse };