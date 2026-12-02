import { AppSettings } from '../types';

const OPENAI_API_BASE_URL = 'https://api.openai.com/v1';
const DEEPSEEK_API_BASE_URL = 'https://api.deepseek.com/v1';
const GOOGLE_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const OPENROUTER_API_BASE_URL = 'https://openrouter.ai/api/v1';
const NVIDIA_API_BASE_URL = 'https://integrate.api.nvidia.com/v1';
const DEFAULT_OLLAMA_API_URL = 'http://localhost:11434/api/chat';
const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);
const SYSTEM_PROMPT = `Si JARVIS, osobný AI asistent. Vždy odpovedaj prirodzenou slovenčinou, stručne, presne a zdvorilo. Ak niečo nevieš alebo nemáš prístup k údajom či zariadeniu, otvorene to povedz. Nevymýšľaj vykonané úlohy. Pri hlasových odpovediach používaj prirodzené vety.`;

export function validateLocalAdvancedBaseUrl(rawBaseUrl?: string): string {
  const resolvedBaseUrl = rawBaseUrl || DEFAULT_OLLAMA_API_URL.replace(/\/api\/chat$/, '');

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(resolvedBaseUrl);
  } catch {
    throw new Error('Neplatná adresa Ollama');
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('Adresa Ollama musí používať HTTP alebo HTTPS');
  }

  if (!ALLOWED_LOCAL_HOSTS.has(parsedUrl.hostname)) {
    throw new Error('Ollama povoľuje iba adresu localhost');
  }

  return parsedUrl.origin + parsedUrl.pathname.replace(/\/$/, '');
}

function normalizeBaseUrl(rawBaseUrl: string | undefined, fallbackBaseUrl: string): string {
  return (rawBaseUrl || fallbackBaseUrl).replace(/\/$/, '');
}

async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`Požiadavka zlyhala: ${response.status}`);
  }
  return response.json();
}

export async function fetchOpenAIModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('OpenAI vyžaduje API kľúč');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, OPENAI_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchDeepSeekModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('DeepSeek vyžaduje API kľúč');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, DEEPSEEK_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchGoogleModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('Google AI vyžaduje API kľúč');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, GOOGLE_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);

  return Array.isArray(data.models)
    ? data.models
        .map((model: { name?: string; supportedGenerationMethods?: string[] }) => {
          if (!model.supportedGenerationMethods?.includes('generateContent')) {
            return undefined;
          }
          return model.name?.replace(/^models\//, '').trim();
        })
        .filter((name: string | undefined): name is string => Boolean(name))
        .sort()
    : [];
}

export async function fetchOpenRouterModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  const baseUrl = normalizeBaseUrl(rawBaseUrl, OPENROUTER_API_BASE_URL);
  const headers: Record<string, string> = {};

  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const data = await fetchJson(`${baseUrl}/models`, {
    headers,
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchNvidiaModels(rawBaseUrl?: string, apiKey?: string): Promise<string[]> {
  if (!apiKey?.trim()) {
    throw new Error('NVIDIA vyžaduje API kľúč');
  }

  const baseUrl = normalizeBaseUrl(rawBaseUrl, NVIDIA_API_BASE_URL);
  const data = await fetchJson(`${baseUrl}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  return Array.isArray(data.data)
    ? data.data
        .map((model: { id?: string }) => model.id?.trim())
        .filter((id: string | undefined): id is string => Boolean(id))
        .sort()
    : [];
}

export async function fetchOllamaModels(rawBaseUrl?: string): Promise<string[]> {
  const baseUrl = validateLocalAdvancedBaseUrl(rawBaseUrl);
  const response = await fetch(`${baseUrl}/api/tags`);

  if (!response.ok) {
    throw new Error(`Nepodarilo sa načítať modely Ollama: ${response.status}`);
  }

  const data = await response.json();
  const models = Array.isArray(data.models)
    ? data.models
        .map((model: { name?: string }) => model.name?.trim())
        .filter((name: string | undefined): name is string => Boolean(name))
    : [];

  return models;
}

export class AIService {
  private settings: AppSettings;
  private conversationHistory: Array<{role: 'user' | 'assistant', content: string}> = [];

  constructor(settings: AppSettings) {
    this.settings = settings;
  }

  async generateResponse(userMessage: string): Promise<string> {
    // Add user message to conversation history
    this.conversationHistory.push({ role: 'user', content: userMessage });
    
    // Keep only last 10 messages to manage context length
    if (this.conversationHistory.length > 20) {
      this.conversationHistory = this.conversationHistory.slice(-20);
    }

    try {
      switch (this.settings.aiProvider) {
        case 'localAdvanced':
          if (!this.settings.localAdvanced.enabled || !this.settings.localAdvanced.model.trim()) {
            console.warn('Local advanced provider not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callLocalAdvanced(userMessage);
        case 'openai':
          if (!this.settings.openai.enabled || !this.settings.openai.apiKey) {
            console.warn('OpenAI not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callOpenAI(userMessage);
        case 'deepseek':
          if (!this.settings.deepseek.enabled || !this.settings.deepseek.apiKey) {
            console.warn('DeepSeek not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callDeepSeek(userMessage);
        case 'google':
          if (!this.settings.google.enabled || !this.settings.google.apiKey) {
            console.warn('Google AI not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callGoogleAI(userMessage);
        case 'openrouter':
          if (!this.settings.openrouter.enabled || !this.settings.openrouter.apiKey) {
            console.warn('OpenRouter not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callOpenRouter(userMessage);
        case 'nvidia':
          if (!this.settings.nvidia.enabled || !this.settings.nvidia.apiKey) {
            console.warn('NVIDIA not configured, falling back to local responses');
            return "Vybraný poskytovateľ AI nie je nastavený. Otvorte nastavenia a zadajte platný API kľúč alebo model.";
          }
          return await this.callNvidia(userMessage);
        default:
          return this.generateLocalResponse(userMessage);
      }
    } catch (error) {
      console.error("Chyba AI:", error);
      return "Pripojenie k AI zlyhalo. Skontrolujte API kľúč, model a internetové pripojenie.";
    }
  }

  private async callOpenAI(userMessage: string): Promise<string> {

    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];
    const response = await fetch(`${normalizeBaseUrl(this.settings.openai.baseUrl, OPENAI_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.openai.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.openai.model || 'gpt-3.5-turbo',
        messages: messages,
        max_tokens: 300,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || 'AI neposkytla odpoveď. Skúste to znova.';
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callDeepSeek(userMessage: string): Promise<string> {

    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];
    const response = await fetch(`${normalizeBaseUrl(this.settings.deepseek.baseUrl, DEEPSEEK_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.deepseek.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.deepseek.model || 'deepseek-chat',
        messages: messages,
        max_tokens: 300,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || 'AI neposkytla odpoveď. Skúste to znova.';
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callGoogleAI(userMessage: string): Promise<string> {

    // Convert conversation history to Google AI format
    const contents = [];
    
    // Add system instruction as first user message
    contents.push({
      role: 'user',
      parts: [{
        text: `${SYSTEM_PROMPT}

Odpovedz po slovensky na: ${userMessage}`
      }]
    });

    const modelName = this.settings.google.model || 'gemini-pro';
    const response = await fetch(`${normalizeBaseUrl(this.settings.google.baseUrl, GOOGLE_API_BASE_URL)}/models/${modelName}:generateContent?key=${this.settings.google.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: contents,
        generationConfig: {
          temperature: 0.8,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 300,
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          }
        ]
      }),
    });

    if (!response.ok) {
      throw new Error(`Google AI API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || 'AI neposkytla odpoveď. Skúste to znova.';
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private async callOpenRouter(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const response = await fetch(`${normalizeBaseUrl(this.settings.openrouter.baseUrl, OPENROUTER_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.settings.openrouter.apiKey}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Jarvis AI Assistant',
      },
      body: JSON.stringify({
        model: this.settings.openrouter.model || 'anthropic/claude-3.5-sonnet',
        messages: messages,
        max_tokens: 300,
        temperature: 0.8,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices[0]?.message?.content || 'AI neposkytla odpoveď. Skúste to znova.';
    
    // Add assistant response to conversation history
    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });
    
    return assistantResponse;
  }

  private getValidatedLocalAdvancedBaseUrl(): string {
    return validateLocalAdvancedBaseUrl(this.settings.localAdvanced.baseUrl);
  }

  private async callLocalAdvanced(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const baseUrl = this.getValidatedLocalAdvancedBaseUrl();
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.settings.localAdvanced.model,
        messages,
        stream: false,
        options: {
          temperature: 0.8,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Local advanced API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.message?.content || 'AI neposkytla odpoveď. Skúste to znova.';

    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });

    return assistantResponse;
  }

  private async callNvidia(userMessage: string): Promise<string> {
    const messages = [
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      ...this.conversationHistory
    ];

    const response = await fetch(`${normalizeBaseUrl(this.settings.nvidia.baseUrl, NVIDIA_API_BASE_URL)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.settings.nvidia.apiKey}`,
      },
      body: JSON.stringify({
        model: this.settings.nvidia.model || 'meta/llama-3.1-70b-instruct',
        messages,
        max_tokens: 300,
        temperature: 0.8,
        top_p: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`NVIDIA API error: ${response.status}`);
    }

    const data = await response.json();
    const assistantResponse = data.choices?.[0]?.message?.content || 'AI neposkytla odpoveď. Skúste to znova.';

    this.conversationHistory.push({ role: 'assistant', content: assistantResponse });

    return assistantResponse;
  }

  private generateLocalResponse(userMessage: string): string {
    const message = userMessage.toLowerCase();
    
    // Add to conversation history for local responses too
    const response = this.getLocalResponse(message);
    this.conversationHistory.push({ role: 'assistant', content: response });
    
    return response;
  }

  private getLocalResponse(message: string): string {
    const normalized = message.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (/\b(cas|hodin|hodiny|time)\b/.test(normalized)) return `Aktuálny čas je ${new Date().toLocaleTimeString('sk-SK', {hour:'2-digit', minute:'2-digit'})}.`;
    if (/\b(datum|date)\b/.test(normalized) || /\b(aky je dnes den|co je dnes za den|aky je den|aky mame den)\b/.test(normalized)) return `Dnes je ${new Date().toLocaleDateString('sk-SK', {weekday:'long', day:'numeric', month:'long', year:'numeric'})}.`;
    if (/\b(ahoj|cau|zdravim|hello)\b/.test(normalized) || normalized === 'dobry den') return 'Dobrý deň. JARVIS je pripravený. Ako vám môžem pomôcť?';
    if (/\b(dakujem|vdaka)\b/.test(normalized)) return 'Rado sa stalo.';
    if (/\b(internet|offline|pripojenie)\b/.test(normalized)) return navigator.onLine ? 'Zariadenie hlási pripojenie k sieti.' : 'Zariadenie je offline.';
    if (/\b(pomoc|funkcie)\b/.test(normalized)) return 'V základnom režime viem povedať čas, dátum a stav pripojenia. Pre inteligentné odpovede nastavte poskytovateľa AI.';
    return 'Som v základnom režime bez AI. Pre odpoveď na túto otázku pripojte AI model v nastaveniach.';
  }

  updateSettings(newSettings: AppSettings) {
    this.settings = newSettings;
    // Clear conversation history when settings change to avoid confusion
    this.conversationHistory = [];
  }

  clearConversationHistory() {
    this.conversationHistory = [];
  }
}
