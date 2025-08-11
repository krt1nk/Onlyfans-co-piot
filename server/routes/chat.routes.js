const express = require('express');
const router = express.Router();
const Chat = require('../models/chat');

// Получить историю чата по member_id
router.get('/chat/:member_id', async (req, res) => {
  try {
    const { member_id } = req.params;
    
    if (!member_id) {
      return res.status(400).json({ error: 'member_id обязателен' });
    }

    const chat = await Chat.findOne({ member_id });
    
    if (!chat) {
      return res.status(404).json({ error: 'Чат не найден' });
    }

    res.status(200).json({
      success: true,
      member_id: chat.member_id,
      messages: chat.history.messages,
      message_count: chat.history.messages.length
    });

  } catch (error) {
    console.error('[Chat API Error]', error.message);
    res.status(500).json({ error: 'Ошибка при получении чата' });
  }
});

// Получить список всех чатов (краткая информация)
router.get('/chats', async (req, res) => {
  try {
    const chats = await Chat.find({}, {
      member_id: 1,
      'history.messages': { $slice: -1 }, // Последнее сообщение
      updatedAt: 1
    }).sort({ updatedAt: -1 });

    const chatList = chats.map(chat => ({
      member_id: chat.member_id,
      message_count: chat.history.messages.length,
      last_message: chat.history.messages[chat.history.messages.length - 1] || null,
      last_updated: chat.updatedAt
    }));

    res.status(200).json({
      success: true,
      chats: chatList
    });

  } catch (error) {
    console.error('[Chats List Error]', error.message);
    res.status(500).json({ error: 'Ошибка при получении списка чатов' });
  }
});

module.exports = router;