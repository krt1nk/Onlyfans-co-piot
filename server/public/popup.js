// WebSocket подключение
let socket = null;
let currentMemberId = null;

// Инициализация WebSocket соединения
function initWebSocket() {
  socket = io('http://localhost:3000');
  
  socket.on('connect', () => {
    console.log('[WebSocket] Подключен к серверу');
  });
  
  socket.on('disconnect', () => {
    console.log('[WebSocket] Отключен от сервера');
  });
  
  // Слушаем ответы от AI
  socket.on('ai-response', (data) => {
    console.log('[WebSocket] Получен ответ от AI:', data);
    updateResponseWithAI(data.message);
  });
  
  socket.on('connect_error', (error) => {
    console.error('[WebSocket] Ошибка подключения:', error);
  });
}

// Подключение к комнате member_id
function joinMemberRoom(member_id) {
  if (socket && member_id) {
    socket.emit('join-member', member_id);
    currentMemberId = member_id;
    console.log(`[WebSocket] Присоединились к комнате member_${member_id}`);
  }
}

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
  initWebSocket();
});

// Функция переключения вкладок
function showTab(tabName) {
  // Скрыть все вкладки
  const tabContents = document.querySelectorAll('.tab-content');
  const tabButtons = document.querySelectorAll('.tab-button');
  
  tabContents.forEach(tab => tab.classList.remove('active'));
  tabButtons.forEach(btn => btn.classList.remove('active'));
  
  // Показать выбранную вкладку
  document.getElementById(tabName + '-tab').classList.add('active');
  event.target.classList.add('active');
}

// Отправка сообщения с WebSocket поддержкой
document.getElementById('sendBtn').addEventListener('click', async () => {
  const member_id = document.getElementById('member_id').value.trim();
  const message = document.getElementById('message').value.trim();
  const role = document.querySelector('input[name="role"]:checked').value;
  const responseBox = document.getElementById('responseBox');

  if (!member_id || !message) {
    responseBox.innerHTML = '<div style="color: red;">Please fill all fields.</div>';
    return;
  }

  // Присоединяемся к комнате WebSocket для этого member_id
  joinMemberRoom(member_id);

  // Показать индикатор загрузки
  responseBox.innerHTML = '<div style="text-align: center; color: #666;">Sending message and waiting for AI response... ⏳</div>';

  try {
    const res = await fetch('http://localhost:3000/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        member_id,
        message,
        role
      })
    });

    const data = await res.json();
    
    if (data.success) {
      displayResponse(data, member_id);
      // Очистить форму после успешной отправки
      document.getElementById('message').value = '';
      
      // Показать ожидание AI ответа
      showWaitingForAI();
    } else {
      responseBox.innerHTML = `<div style="color: red;">Error: ${data.error}</div>`;
    }
  } catch (err) {
    responseBox.innerHTML = `<div style="color: red;">Error: ${err.message}</div>`;
  }
});

// Функция отображения ответа от сервера
function displayResponse(data, member_id) {
  const responseBox = document.getElementById('responseBox');
  
  let html = `
    <div style="background: #e8f5e8; padding: 10px; border-radius: 5px; margin-bottom: 10px;">
      ✅ <strong>Message sent successfully!</strong>
    </div>
  `;

  html += `
    <div style="background: #f0f8ff; padding: 8px; border-radius: 4px; margin-bottom: 8px;">
      <strong>Member ID:</strong> ${member_id}<br>
      <strong>Sent to n8n:</strong> ${data.n8n_sent ? '✅ Yes' : '❌ No'}<br>
      <strong>Chat ID:</strong> ${data.chat._id || 'N/A'}<br>
      <strong>WebSocket:</strong> ✅ Connected
    </div>
  `;

  responseBox.innerHTML = html;
}

// Показ ожидания AI ответа
function showWaitingForAI() {
  const responseBox = document.getElementById('responseBox');
  const currentHTML = responseBox.innerHTML;
  
  const waitingHTML = `
    <div id="waiting-ai" style="background: #fff3cd; padding: 10px; border-radius: 5px; border-left: 4px solid #ffc107;">
      <strong>🤖 Waiting for AI response via WebSocket...</strong><br>
      <div style="margin-top: 8px; font-size: 12px; color: #666;">
        <div class="loading-dots">Processing<span class="dots"></span></div>
      </div>
    </div>
  `;
  
  responseBox.innerHTML = currentHTML + waitingHTML;
  
  // Добавляем анимированные точки
  animateLoadingDots();
}

// Анимация загрузки
function animateLoadingDots() {
  const dotsElement = document.querySelector('.dots');
  if (!dotsElement) return;
  
  let dotCount = 0;
  const interval = setInterval(() => {
    dotCount = (dotCount + 1) % 4;
    dotsElement.textContent = '.'.repeat(dotCount);
    
    // Остановить анимацию если элемент исчез (получен ответ)
    if (!document.querySelector('.dots')) {
      clearInterval(interval);
    }
  }, 500);
}

// Функция обновления с ответом AI (вызывается из WebSocket)
function updateResponseWithAI(aiMessage) {
  const responseBox = document.getElementById('responseBox');
  const waitingElement = document.getElementById('waiting-ai');
  
  if (waitingElement) {
    waitingElement.remove();
  }
  
  const aiResponseHTML = `
    <div style="background: #d4edda; padding: 10px; border-radius: 5px; border-left: 4px solid #28a745; margin-top: 10px;">
      <strong>🤖 AI Response received via WebSocket:</strong><br>
      <div style="margin-top: 8px; font-style: italic; color: #155724; word-wrap: break-word;">
        "${escapeHtml(aiMessage)}"
      </div>
      <div style="margin-top: 8px; font-size: 11px; color: #666;">
        Received: ${new Date().toLocaleTimeString()}
      </div>
    </div>
  `;
  
  responseBox.innerHTML += aiResponseHTML;
}

// Загрузка конкретного чата
document.getElementById('loadChatBtn').addEventListener('click', async () => {
  const member_id = document.getElementById('search_member_id').value.trim();
  const chatContainer = document.getElementById('chatContainer');

  if (!member_id) {
    chatContainer.innerHTML = '<div class="no-data">Please enter Member ID</div>';
    return;
  }

  try {
    const res = await fetch(`http://localhost:3000/api/chat/${member_id}`);
    const data = await res.json();

    if (data.success) {
      displayChat(data);
    } else {
      chatContainer.innerHTML = `<div class="no-data">Chat not found: ${data.error}</div>`;
    }
  } catch (err) {
    chatContainer.innerHTML = `<div class="no-data">Error: ${err.message}</div>`;
  }
});

// Загрузка всех чатов
document.getElementById('loadAllChatsBtn').addEventListener('click', async () => {
  const chatContainer = document.getElementById('chatContainer');

  try {
    const res = await fetch('http://localhost:3000/api/chats');
    const data = await res.json();

    if (data.success) {
      displayChatList(data.chats);
    } else {
      chatContainer.innerHTML = `<div class="no-data">Error: ${data.error}</div>`;
    }
  } catch (err) {
    chatContainer.innerHTML = `<div class="no-data">Error: ${err.message}</div>`;
  }
});

// Функция отображения чата
function displayChat(chatData) {
  const chatContainer = document.getElementById('chatContainer');
  
  let html = `
    <div class="chat-info">
      <strong>Member ID:</strong> ${chatData.member_id}<br>
      <strong>Messages:</strong> ${chatData.message_count}
    </div>
  `;

  chatData.messages.forEach(message => {
    const date = new Date(message.timestamp).toLocaleString();
    html += `
      <div class="message ${message.role}">
        <div class="message-role">${message.role.toUpperCase()}</div>
        <div class="message-content">${escapeHtml(message.content)}</div>
        <div class="message-time">${date}</div>
      </div>
    `;
  });

  chatContainer.innerHTML = html;
}

// Функция отображения списка чатов
function displayChatList(chats) {
  const chatContainer = document.getElementById('chatContainer');
  
  if (chats.length === 0) {
    chatContainer.innerHTML = '<div class="no-data">No chats found</div>';
    return;
  }

  let html = '<div class="chat-list">';
  
  chats.forEach(chat => {
    const lastMessage = chat.last_message;
    const preview = lastMessage 
      ? `${lastMessage.role}: ${lastMessage.content.substring(0, 50)}...`
      : 'No messages';
    
    html += `
      <div class="chat-item" onclick="loadSpecificChat('${chat.member_id}')">
        <div class="chat-item-header">
          Member: ${chat.member_id} (${chat.message_count} messages)
        </div>
        <div class="chat-item-preview">${escapeHtml(preview)}</div>
      </div>
    `;
  });
  
  html += '</div>';
  chatContainer.innerHTML = html;
}

// Функция загрузки конкретного чата при клике
async function loadSpecificChat(member_id) {
  document.getElementById('search_member_id').value = member_id;
  document.getElementById('loadChatBtn').click();
}

// Функция экранирования HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}