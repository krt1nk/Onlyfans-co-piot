const fs = require('fs');
const path = require('path');

// Создаем папку logs если её нет
const logsDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Функция для форматирования времени
function getTimestamp() {
  return new Date().toISOString();
}

// Функция для записи в файл
function writeToFile(filename, level, module, message, data = null) {
  const timestamp = getTimestamp();
  const logEntry = {
    timestamp,
    level,
    module,
    message,
    data
  };
  
  const logLine = JSON.stringify(logEntry) + '\n';
  const filePath = path.join(logsDir, filename);
  
  // Асинхронная запись в файл
  fs.appendFile(filePath, logLine, (err) => {
    if (err) console.error('Ошибка записи лога:', err);
  });
  
  // Также выводим в консоль
  console.log(`[${timestamp}] [${level}] [${module}] ${message}`, data ? data : '');
}

// Функция для очистки старых логов (старше 7 дней)
function cleanOldLogs() {
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 дней в миллисекундах
  const now = Date.now();
  
  fs.readdir(logsDir, (err, files) => {
    if (err) return;
    
    files.forEach(file => {
      const filePath = path.join(logsDir, file);
      fs.stat(filePath, (err, stats) => {
        if (err) return;
        if (now - stats.mtime.getTime() > maxAge) {
          fs.unlink(filePath, (err) => {
            if (!err) console.log(`Удален старый лог: ${file}`);
          });
        }
      });
    });
  });
}

// Запускаем очистку при инициализации
cleanOldLogs();

// Основные функции логирования
const logger = {
  // Общие логи
  info: (module, message, data) => {
    writeToFile('app.log', 'INFO', module, message, data);
  },
  
  error: (module, message, data) => {
    writeToFile('app.log', 'ERROR', module, message, data);
    writeToFile('errors.log', 'ERROR', module, message, data);
  },
  
  warn: (module, message, data) => {
    writeToFile('app.log', 'WARN', module, message, data);
  },
  
  debug: (module, message, data) => {
    writeToFile('debug.log', 'DEBUG', module, message, data);
  },
  
  // Специализированные логи
  webhook: (message, data) => {
    writeToFile('webhook.log', 'WEBHOOK', 'WEBHOOK', message, data);
  },
  
  n8n: (message, data) => {
    writeToFile('n8n.log', 'N8N', 'N8N', message, data);
  },
  
  chat: (message, data) => {
    writeToFile('chat.log', 'CHAT', 'CHAT', message, data);
  },
  
  websocket: (message, data) => {
    writeToFile('websocket.log', 'WS', 'WEBSOCKET', message, data);
  },
  
  mongodb: (message, data) => {
    writeToFile('mongodb.log', 'DB', 'MONGODB', message, data);
  },
  
  // Функция для логирования HTTP запросов
  request: (req, res, message) => {
    const requestData = {
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: req.body,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      statusCode: res.statusCode
    };
    writeToFile('requests.log', 'REQUEST', 'HTTP', message, requestData);
  }
};

module.exports = logger;