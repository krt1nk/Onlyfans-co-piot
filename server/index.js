const express = require('express');
const bodyParser = require('body-parser');
const connectDB = require('./utils/mongodb');
const mongoose = require('mongoose');
require('dotenv').config();
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const webhookRoute = require('./routes/webhook.routes');
const chatRoute = require('./routes/chat.routes');
const n8nRoute = require('./routes/n8n.routes');
const logger = require('./utils/logger');
const pagesRoute = require('./routes/pages.routes');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Для расширения браузера
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.json());
app.use(cors());

// Middleware для логирования всех HTTP запросов
app.use((req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const responseTime = Date.now() - startTime;
    logger.request(req, res, `${req.method} ${req.url} - ${res.statusCode} (${responseTime}ms)`);
  });
  
  next();
});

// Делаем io доступным во всех роутах
app.set('io', io);
app.use('/api', chatRoute);
app.use('/', webhookRoute);
app.use('/api', n8nRoute);
app.use('/api', pagesRoute);

// WebSocket подключения
io.on('connection', (socket) => {
  logger.websocket('Новое WebSocket подключение', {
    socket_id: socket.id,
    ip: socket.handshake.address,
    user_agent: socket.handshake.headers['user-agent']
  });
  
  socket.on('join-member', (member_id) => {
    const room = `member_${member_id}`;
    socket.join(room);
    
    logger.websocket('Клиент присоединился к комнате', {
      socket_id: socket.id,
      member_id,
      room
    });
  });
  
  socket.on('disconnect', (reason) => {
    logger.websocket('WebSocket подключение закрыто', {
      socket_id: socket.id,
      reason
    });
  });
  
  socket.on('error', (error) => {
    logger.error('WEBSOCKET', 'Ошибка WebSocket соединения', {
      socket_id: socket.id,
      error: error.message
    });
  });
});

// Запуск приложения
async function startServer() {
  try {
    await connectDB();
    
    server.listen(PORT, () => {
      logger.info('SERVER', `Сервер запущен на порту ${PORT} с WebSocket поддержкой`, {
        port: PORT,
        node_env: process.env.NODE_ENV || 'development',
        mongodb_connected: mongoose.connection.readyState === 1
      });
    });
    
  } catch (error) {
    logger.error('SERVER', 'Ошибка запуска сервера', {
      error: error.message,
      stack: error.stack
    });
    process.exit(1);
  }
}

// Обработка необработанных ошибок
process.on('unhandledRejection', (reason, promise) => {
  logger.error('SERVER', 'Необработанное отклонение Promise', {
    reason: reason.toString(),
    promise: promise.toString()
  });
});

process.on('uncaughtException', (error) => {
  logger.error('SERVER', 'Необработанное исключение', {
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

startServer();