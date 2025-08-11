// utils/mongodb.js
require('dotenv').config();
const mongoose = require('mongoose');
const logger = require('./logger');

const connectDB = async () => {
  try {
    logger.mongodb('Попытка подключения к MongoDB', {
      uri: process.env.MONGO_URI ? 'URI задан' : 'URI не задан',
      node_env: process.env.NODE_ENV
    });
    
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true
    });
    
    logger.mongodb('Успешное подключение к MongoDB', {
      host: mongoose.connection.host,
      name: mongoose.connection.name,
      port: mongoose.connection.port,
      ready_state: mongoose.connection.readyState
    });
    
    // Логирование событий подключения
    mongoose.connection.on('error', (error) => {
      logger.error('MONGODB', 'Ошибка соединения с MongoDB', {
        error: error.message
      });
    });
    
    mongoose.connection.on('disconnected', () => {
      logger.warn('MONGODB', 'MongoDB отключена');
    });
    
    mongoose.connection.on('reconnected', () => {
      logger.info('MONGODB', 'MongoDB переподключена');
    });
    
  } catch (error) {
    logger.error('MONGODB', 'Критическая ошибка подключения к MongoDB', {
      error: error.message,
      stack: error.stack
    });
    process.exit(1);
  }
};

module.exports = connectDB;