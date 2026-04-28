/**
 * DiplomaChina Chat Widget
 * A standalone embeddable chat widget for the landing page
 * Connects to Supabase Edge Functions for AI-powered conversations
 */

(function() {
  'use strict';

  // Widget state
  let config = {
    supabaseUrl: '',
    supabaseAnonKey: '',
    allyId: ''
  };
  
  let state = {
    isOpen: false,
    isMinimized: false,
    threadId: null,
    sessionId: null,
    messages: [],
    isLoading: false,
    language: null,
    awaitingLanguageSelection: true
  };

  // Generate unique session ID
  function generateSessionId() {
    return 'web-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
  }

  // Initialize the widget
  function init(options) {
    config.supabaseUrl = options.supabaseUrl;
    config.supabaseAnonKey = options.supabaseAnonKey;
    config.allyId = options.allyId;
    
    state.sessionId = localStorage.getItem('dc_session_id') || generateSessionId();
    localStorage.setItem('dc_session_id', state.sessionId);
    
    // Check for existing thread
    const savedThreadId = localStorage.getItem('dc_thread_id');
    if (savedThreadId) {
      state.threadId = savedThreadId;
      state.awaitingLanguageSelection = false;
    }
    
    createWidget();
    
    // Load existing messages if thread exists
    if (state.threadId) {
      loadExistingThread();
    }
  }

  // Create the widget HTML
  function createWidget() {
    const container = document.getElementById('chat-widget-container');
    if (!container) return;

    container.innerHTML = `
      <!-- Chat Bubble Button -->
      <button id="dc-chat-bubble" class="dc-chat-bubble" aria-label="Open chat">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 13.8214 2.48697 15.5291 3.33782 17L2.5 21.5L7 20.6622C8.47087 21.513 10.1786 22 12 22Z" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M8 12H8.01M12 12H12.01M16 12H16.01" stroke="white" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span class="dc-bubble-badge" id="dc-bubble-badge" style="display: none;">1</span>
      </button>

      <!-- Chat Window -->
      <div id="dc-chat-window" class="dc-chat-window dc-hidden">
        <!-- Header -->
        <div class="dc-chat-header">
          <div class="dc-header-info">
            <div class="dc-avatar">🎓</div>
            <div class="dc-header-text">
              <div class="dc-header-title">DiplomaChina</div>
              <div class="dc-header-status">
                <span class="dc-status-dot"></span>
                <span id="dc-status-text">Online</span>
              </div>
            </div>
          </div>
          <div class="dc-header-actions">
            <button id="dc-minimize-btn" class="dc-header-btn" aria-label="Minimize">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M5 12h14"/>
              </svg>
            </button>
            <button id="dc-close-btn" class="dc-header-btn" aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Messages Container -->
        <div id="dc-messages" class="dc-messages">
          <!-- Welcome message will be inserted here -->
        </div>

        <!-- Typing Indicator -->
        <div id="dc-typing" class="dc-typing dc-hidden">
          <div class="dc-typing-dots">
            <span></span><span></span><span></span>
          </div>
        </div>

        <!-- Input Area -->
        <div class="dc-input-area">
          <input 
            type="text" 
            id="dc-input" 
            class="dc-input" 
            placeholder="Type your message..."
            autocomplete="off"
          />
          <button id="dc-send-btn" class="dc-send-btn" aria-label="Send message">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
            </svg>
          </button>
        </div>
      </div>
    `;

    // Inject styles
    injectStyles();

    // Attach event listeners
    attachEventListeners();

    // Show welcome message
    if (!state.threadId) {
      showWelcomeMessage();
    }
  }

  // Inject CSS styles
  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      /* Chat Bubble */
      .dc-chat-bubble {
        position: fixed;
        bottom: 24px;
        right: 24px;
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
        border: none;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(37, 99, 235, 0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.3s, box-shadow 0.3s;
        z-index: 9998;
      }
      .dc-chat-bubble:hover {
        transform: scale(1.05);
        box-shadow: 0 6px 25px rgba(37, 99, 235, 0.5);
      }
      .dc-bubble-badge {
        position: absolute;
        top: -4px;
        right: -4px;
        background: #ef4444;
        color: white;
        font-size: 12px;
        font-weight: 600;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Chat Window */
      .dc-chat-window {
        position: fixed;
        bottom: 100px;
        right: 24px;
        width: 380px;
        height: 550px;
        max-height: calc(100vh - 140px);
        background: white;
        border-radius: 16px;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 9999;
        transition: opacity 0.3s, transform 0.3s;
      }
      .dc-chat-window.dc-hidden {
        opacity: 0;
        transform: translateY(20px) scale(0.95);
        pointer-events: none;
      }
      @media (max-width: 480px) {
        .dc-chat-window {
          width: calc(100vw - 16px);
          height: calc(100vh - 100px);
          bottom: 90px;
          right: 8px;
          border-radius: 12px;
        }
      }

      /* Header */
      .dc-chat-header {
        background: linear-gradient(135deg, #1e40af 0%, #2563eb 100%);
        color: white;
        padding: 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .dc-header-info {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .dc-avatar {
        width: 40px;
        height: 40px;
        background: rgba(255,255,255,0.2);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
      }
      .dc-header-title {
        font-weight: 600;
        font-size: 16px;
      }
      .dc-header-status {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        opacity: 0.9;
      }
      .dc-status-dot {
        width: 8px;
        height: 8px;
        background: #4ade80;
        border-radius: 50%;
      }
      .dc-header-actions {
        display: flex;
        gap: 4px;
      }
      .dc-header-btn {
        background: rgba(255,255,255,0.1);
        border: none;
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s;
      }
      .dc-header-btn:hover {
        background: rgba(255,255,255,0.2);
      }

      /* Messages */
      .dc-messages {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: #f8fafc;
      }
      .dc-message {
        max-width: 85%;
        padding: 12px 16px;
        border-radius: 16px;
        font-size: 14px;
        line-height: 1.5;
        word-wrap: break-word;
        animation: dc-fade-in 0.3s ease;
      }
      @keyframes dc-fade-in {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .dc-message-ai {
        background: white;
        color: #1e293b;
        align-self: flex-start;
        border-bottom-left-radius: 4px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.08);
      }
      .dc-message-user {
        background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
        color: white;
        align-self: flex-end;
        border-bottom-right-radius: 4px;
      }
      .dc-message-time {
        font-size: 10px;
        opacity: 0.6;
        margin-top: 4px;
      }

      /* Typing Indicator */
      .dc-typing {
        padding: 0 16px 8px;
        background: #f8fafc;
      }
      .dc-typing.dc-hidden {
        display: none;
      }
      .dc-typing-dots {
        display: inline-flex;
        gap: 4px;
        padding: 12px 16px;
        background: white;
        border-radius: 16px;
        border-bottom-left-radius: 4px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.08);
      }
      .dc-typing-dots span {
        width: 8px;
        height: 8px;
        background: #94a3b8;
        border-radius: 50%;
        animation: dc-bounce 1.4s infinite ease-in-out both;
      }
      .dc-typing-dots span:nth-child(1) { animation-delay: -0.32s; }
      .dc-typing-dots span:nth-child(2) { animation-delay: -0.16s; }
      @keyframes dc-bounce {
        0%, 80%, 100% { transform: scale(0); }
        40% { transform: scale(1); }
      }

      /* Input Area */
      .dc-input-area {
        padding: 12px 16px;
        background: white;
        border-top: 1px solid #e2e8f0;
        display: flex;
        gap: 8px;
      }
      .dc-input {
        flex: 1;
        padding: 12px 16px;
        border: 1px solid #e2e8f0;
        border-radius: 24px;
        font-size: 14px;
        outline: none;
        transition: border-color 0.2s;
      }
      .dc-input:focus {
        border-color: #3b82f6;
      }
      .dc-input:disabled {
        background: #f1f5f9;
      }
      .dc-send-btn {
        width: 44px;
        height: 44px;
        border: none;
        background: linear-gradient(135deg, #2563eb 0%, #3b82f6 100%);
        color: white;
        border-radius: 50%;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.2s, opacity 0.2s;
      }
      .dc-send-btn:hover {
        transform: scale(1.05);
      }
      .dc-send-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
        transform: none;
      }

      /* Language Selection Buttons */
      .dc-lang-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 12px;
      }
      .dc-lang-btn {
        padding: 8px 16px;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 20px;
        font-size: 14px;
        cursor: pointer;
        transition: all 0.2s;
      }
      .dc-lang-btn:hover {
        background: #e2e8f0;
        border-color: #3b82f6;
      }
    `;
    document.head.appendChild(style);
  }

  // Attach event listeners
  function attachEventListeners() {
    const bubble = document.getElementById('dc-chat-bubble');
    const window = document.getElementById('dc-chat-window');
    const closeBtn = document.getElementById('dc-close-btn');
    const minimizeBtn = document.getElementById('dc-minimize-btn');
    const input = document.getElementById('dc-input');
    const sendBtn = document.getElementById('dc-send-btn');

    bubble.addEventListener('click', toggleChat);
    closeBtn.addEventListener('click', closeChat);
    minimizeBtn.addEventListener('click', minimizeChat);
    sendBtn.addEventListener('click', sendMessage);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') sendMessage();
    });
  }

  // Toggle chat window
  function toggleChat() {
    state.isOpen = !state.isOpen;
    const window = document.getElementById('dc-chat-window');
    const bubble = document.getElementById('dc-chat-bubble');
    
    if (state.isOpen) {
      window.classList.remove('dc-hidden');
      bubble.style.display = 'none';
      document.getElementById('dc-input').focus();
    } else {
      window.classList.add('dc-hidden');
      bubble.style.display = 'flex';
    }
  }

  // Open chat (can be called externally)
  function openChat() {
    if (!state.isOpen) {
      toggleChat();
    }
  }

  // Close chat
  function closeChat() {
    state.isOpen = false;
    document.getElementById('dc-chat-window').classList.add('dc-hidden');
    document.getElementById('dc-chat-bubble').style.display = 'flex';
  }

  // Minimize chat
  function minimizeChat() {
    closeChat();
  }

  // Show welcome message
  function showWelcomeMessage() {
    const welcomeMessage = `Welcome to DiplomaChina! 🎓

Please choose your preferred language:

<div class="dc-lang-buttons">
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('en')">🇬🇧 English</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('cn')">🇨🇳 中文</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('fr')">🇫🇷 Français</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('ar')">🇸🇦 العربية</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('ru')">🇷🇺 Русский</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('kr')">🇰🇷 한국어</button>
  <button class="dc-lang-btn" onclick="DiplomaChat.selectLanguage('jp')">🇯🇵 日本語</button>
</div>`;

    addMessage(welcomeMessage, 'ai', true);
  }

  // Select language
  async function selectLanguage(lang) {
    state.language = lang;
    state.awaitingLanguageSelection = false;
    
    // Remove language buttons
    const buttons = document.querySelector('.dc-lang-buttons');
    if (buttons) {
      buttons.remove();
    }
    
    // Show user selection
    const langNames = {
      'en': 'English',
      'cn': '中文',
      'zh': '中文',
      'fr': 'Français',
      'ar': 'العربية',
      'ru': 'Русский',
      'kr': '한국어',
      'ko': '한국어',
      'jp': '日本語',
      'ja': '日本語',
      'es': 'Español',
      'pt': 'Português',
      'de': 'Deutsch',
      'it': 'Italiano',
      'vi': 'Tiếng Việt',
      'th': 'ภาษาไทย',
      'id': 'Bahasa Indonesia',
      'ms': 'Bahasa Melayu',
      'tr': 'Türkçe',
      'hi': 'हिन्दी',
      'bn': 'বাংলা',
      'ur': 'اردو',
      'sw': 'Kiswahili',
      'ha': 'Hausa',
      'am': 'አማርኛ'
    };
    addMessage(langNames[lang], 'user');
    
    // Initialize thread with language
    await initThread(lang);
  }

  // Initialize thread
  async function initThread(language = null) {
    try {
      showTyping();
      
      const response = await fetch(`${config.supabaseUrl}/functions/v1/thread-init`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.supabaseAnonKey}`
        },
        body: JSON.stringify({
          ally_id: config.allyId,
          source_channel: 'web',
          web_session_id: state.sessionId,
          language: language
        })
      });

      const data = await response.json();
      
      if (data.success) {
        state.threadId = data.thread_id;
        localStorage.setItem('dc_thread_id', state.threadId);
        
        // Send greeting based on language
        await sendFirstMessage(language);
      } else {
        throw new Error(data.error || 'Failed to initialize chat');
      }
    } catch (error) {
      console.error('Thread init error:', error);
      hideTyping();
      addMessage('Sorry, we\'re having trouble connecting. Please try again later.', 'ai');
    }
  }

  // Send first message to get AI greeting
  async function sendFirstMessage(language) {
    try {
      const greetings = {
        'en': 'Hello',
        'cn': '你好',
        'zh': '你好',
        'fr': 'Bonjour',
        'ar': 'مرحبا',
        'ru': 'Привет',
        'kr': '안녕하세요',
        'ko': '안녕하세요',
        'jp': 'こんにちは',
        'ja': 'こんにちは',
        'es': 'Hola',
        'pt': 'Olá',
        'de': 'Hallo',
        'it': 'Ciao',
        'vi': 'Xin chào',
        'th': 'สวัสดี',
        'id': 'Halo',
        'ms': 'Halo',
        'tr': 'Merhaba',
        'hi': 'नमस्ते',
        'bn': 'হ্যালো',
        'ur': 'ہیلو',
        'sw': 'Habari',
        'ha': 'Sannu',
        'am': 'ሰላም'
      };
      
      // Store language in state for future messages
      state.language = language;
      
      const response = await fetch(`${config.supabaseUrl}/functions/v1/ai-consultation-lead`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.supabaseAnonKey}`
        },
        body: JSON.stringify({
          thread_id: state.threadId,
          ally_id: config.allyId,
          message: greetings[language] || 'Hello',
          language: language  // ADDED: Send language to AI
        })
      });

      const data = await response.json();
      hideTyping();
      
      if (data.ai_response) {
        addMessage(data.ai_response, 'ai');
      }
    } catch (error) {
      console.error('First message error:', error);
      hideTyping();
    }
  }

  // Load existing thread
  async function loadExistingThread() {
    try {
      // Fetch thread info
      const response = await fetch(`${config.supabaseUrl}/functions/v1/thread-init`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.supabaseAnonKey}`
        },
        body: JSON.stringify({
          ally_id: config.allyId,
          source_channel: 'web',
          web_session_id: state.sessionId
        })
      });

      const data = await response.json();
      
      if (data.success) {
        // Restore language preference from thread
        if (data.thread && data.thread.language) {
          state.language = data.thread.language;
          state.awaitingLanguageSelection = false;
        }
        
        // Display existing messages if available
        if (data.message_history && data.message_history.length > 0) {
          data.message_history.forEach(msg => {
            const type = msg.sender_type === 'client' ? 'user' : 'ai';
            addMessage(msg.content, type, false);
          });
        }
      }
    } catch (error) {
      console.error('Load thread error:', error);
    }
  }

  // Send message
  async function sendMessage() {
    const input = document.getElementById('dc-input');
    const text = input.value.trim();
    
    if (!text || state.isLoading) return;
    
    // Check if still awaiting language selection
    if (state.awaitingLanguageSelection) {
      // Try to detect language from input
      selectLanguageFromInput(text);
      return;
    }
    
    // Initialize thread if not exists
    if (!state.threadId) {
      await initThread(state.language);
      if (!state.threadId) return;
    }
    
    // Add user message to UI
    addMessage(text, 'user');
    input.value = '';
    
    // Send to AI
    state.isLoading = true;
    showTyping();
    disableInput();
    
    try {
      const response = await fetch(`${config.supabaseUrl}/functions/v1/ai-consultation-lead`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.supabaseAnonKey}`
        },
        body: JSON.stringify({
          thread_id: state.threadId,
          ally_id: config.allyId,
          message: text,
          language: state.language  // ADDED: Send stored language preference
        })
      });

      const data = await response.json();
      
      hideTyping();
      enableInput();
      state.isLoading = false;
      
      if (data.ai_response) {
        addMessage(data.ai_response, 'ai');
      } else if (data.error) {
        addMessage('Sorry, something went wrong. Please try again.', 'ai');
      }
    } catch (error) {
      console.error('Send message error:', error);
      hideTyping();
      enableInput();
      state.isLoading = false;
      addMessage('Connection error. Please check your internet and try again.', 'ai');
    }
  }

  // Select language from user input
  function selectLanguageFromInput(text) {
    const lower = text.toLowerCase().trim();
    let detected = null;
    
    // Check for explicit language names or codes
    if (/^(1|en|english)$/i.test(lower)) detected = 'en';
    else if (/^(2|cn|zh|chinese|中文)$/i.test(lower) || /[\u4e00-\u9fa5]/.test(text)) detected = 'cn';
    else if (/^(3|fr|french|français|francais)$/i.test(lower)) detected = 'fr';
    else if (/^(4|ar|arabic|العربية)$/i.test(lower) || /[\u0600-\u06FF]/.test(text)) detected = 'ar';
    else if (/^(5|ru|russian|русский)$/i.test(lower) || /[\u0400-\u04FF]/.test(text)) detected = 'ru';
    else if (/^(6|kr|ko|korean|한국어)$/i.test(lower) || /[\uAC00-\uD7AF]/.test(text)) detected = 'ko';
    else if (/^(7|jp|ja|japanese|日本語)$/i.test(lower) || /[\u3040-\u309F\u30A0-\u30FF]/.test(text)) detected = 'ja';
    else if (/^(es|spanish|español|espanol)$/i.test(lower)) detected = 'es';
    else if (/^(pt|portuguese|português|portugues)$/i.test(lower)) detected = 'pt';
    else if (/^(de|german|deutsch)$/i.test(lower)) detected = 'de';
    else if (/^(it|italian|italiano)$/i.test(lower)) detected = 'it';
    else if (/^(vi|vietnamese|tiếng việt)$/i.test(lower)) detected = 'vi';
    else if (/^(th|thai|ภาษาไทย)$/i.test(lower) || /[\u0E00-\u0E7F]/.test(text)) detected = 'th';
    else if (/^(id|indonesian|bahasa indonesia)$/i.test(lower)) detected = 'id';
    else if (/^(ms|malay|bahasa melayu)$/i.test(lower)) detected = 'ms';
    else if (/^(tr|turkish|türkçe|turkce)$/i.test(lower)) detected = 'tr';
    else if (/^(hi|hindi|हिन्दी)$/i.test(lower) || /[\u0900-\u097F]/.test(text)) detected = 'hi';
    else if (/^(bn|bengali|বাংলা)$/i.test(lower) || /[\u0980-\u09FF]/.test(text)) detected = 'bn';
    else if (/^(ur|urdu|اردو)$/i.test(lower)) detected = 'ur';
    else if (/^(sw|swahili|kiswahili)$/i.test(lower)) detected = 'sw';
    
    if (detected) {
      document.getElementById('dc-input').value = '';
      selectLanguage(detected);
    } else {
      // Default to English if can't detect
      document.getElementById('dc-input').value = '';
      selectLanguage('en');
    }
  }

  // Add message to UI
  function addMessage(text, type, isHtml = false) {
    const container = document.getElementById('dc-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `dc-message dc-message-${type}`;
    
    if (isHtml) {
      messageDiv.innerHTML = text;
    } else {
      // Convert newlines to <br>
      messageDiv.innerHTML = text.replace(/\n/g, '<br>');
    }
    
    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
    
    state.messages.push({ text, type });
  }

  // Show typing indicator
  function showTyping() {
    document.getElementById('dc-typing').classList.remove('dc-hidden');
    document.getElementById('dc-status-text').textContent = 'Typing...';
    
    const container = document.getElementById('dc-messages');
    container.scrollTop = container.scrollHeight;
  }

  // Hide typing indicator
  function hideTyping() {
    document.getElementById('dc-typing').classList.add('dc-hidden');
    document.getElementById('dc-status-text').textContent = 'Online';
  }

  // Disable input
  function disableInput() {
    document.getElementById('dc-input').disabled = true;
    document.getElementById('dc-send-btn').disabled = true;
  }

  // Enable input
  function enableInput() {
    document.getElementById('dc-input').disabled = false;
    document.getElementById('dc-send-btn').disabled = false;
    document.getElementById('dc-input').focus();
  }

  // Expose public API
  window.DiplomaChat = {
    init: init,
    open: openChat,
    close: closeChat,
    selectLanguage: selectLanguage
  };

})();