const mongoose = require('mongoose');


const messageSchema = new mongoose.Schema({
  role: { type: String, required: true },
  content: { type: String, required: true },
  timestamp: { type: Date, default: Date.now }
});

const chatSchema = new mongoose.Schema({
  member_id: { type: String, required: true, unique: true },
  history: {
    messages: [messageSchema] 
    }
}, { collection: 'chats' });

module.exports = mongoose.model('chat', chatSchema);
