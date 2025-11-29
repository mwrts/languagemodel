
import { GoogleGenAI, Type } from "@google/genai";
import { Language, Token, WordStatus, TokenDetails, AppSettings, ChatMessage } from '../types';

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    // We allow missing key if we are going to use OpenRouter
    return new GoogleGenAI({ apiKey: 'DUMMY' }); 
  }
  return new GoogleGenAI({ apiKey });
};

const getSettings = (): AppSettings | null => {
    try {
        const localStorageData = localStorage.getItem('lm_settings');
        return localStorageData ? JSON.parse(localStorageData) : null;
    } catch {
        return null;
    }
};

// --- Global Dictionary Sync Helpers ---

// Key generation to ensure uniqueness across languages
const getGlobalKey = (text: string, language: Language) => `lm_vocab_${language}_${text.toLowerCase()}`;
const getGlobalStatusKey = (text: string, language: Language) => `lm_status_${language}_${text.toLowerCase()}`;

export const saveGlobalWordDetails = (text: string, language: Language, details: TokenDetails) => {
    try {
        const key = getGlobalKey(text, language);
        localStorage.setItem(key, JSON.stringify(details));
        
        // Also try to save by lemma if it exists and is different
        if (details.baseForm && details.baseForm.toLowerCase() !== text.toLowerCase()) {
             const lemmaKey = getGlobalKey(details.baseForm, language);
             // We only save to lemma if it doesn't exist to prevent overwriting specific forms
             if (!localStorage.getItem(lemmaKey)) {
                 localStorage.setItem(lemmaKey, JSON.stringify(details));
             }
        }
    } catch (e) {
        console.warn("Quota exceeded or storage error for global vocab", e);
    }
};

export const getGlobalWordDetails = (text: string, language: Language): TokenDetails | null => {
    try {
        const key = getGlobalKey(text, language);
        const stored = localStorage.getItem(key);
        if (stored) return JSON.parse(stored);
    } catch (e) {
        return null;
    }
    return null;
};

export const saveGlobalStatus = (text: string, language: Language, status: WordStatus) => {
    try {
        const key = getGlobalStatusKey(text, language);
        localStorage.setItem(key, status);
    } catch (e) {
        console.warn("Storage error for global status", e);
    }
};

export const getGlobalStatus = (text: string, language: Language): WordStatus | null => {
    try {
        const key = getGlobalStatusKey(text, language);
        return localStorage.getItem(key) as WordStatus | null;
    } catch (e) {
        return null;
    }
};

// --------------------------------------

const cleanJson = (str: string): string => {
    if (!str) return "{}";

    // 1. Remove Markdown code blocks
    str = str.replace(/```(?:json)?|```/g, '');
    
    // 2. Locate the outermost JSON structure
    const firstOpenBrace = str.indexOf('{');
    const firstOpenBracket = str.indexOf('[');
    
    let startIndex = -1;
    let endIndex = -1;

    // Detect if Object or Array
    if (firstOpenBrace !== -1 && (firstOpenBracket === -1 || firstOpenBrace < firstOpenBracket)) {
        startIndex = firstOpenBrace;
        // Search for the LAST closing brace
        endIndex = str.lastIndexOf('}');
    } else if (firstOpenBracket !== -1) {
        startIndex = firstOpenBracket;
        // Search for the LAST closing bracket
        endIndex = str.lastIndexOf(']');
    }

    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
        return str.substring(startIndex, endIndex + 1);
    }

    // Fallback: Just trim and hope for the best
    return str.trim();
};

const callOpenRouter = async (model: string, apiKey: string, messages: any[]) => {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": window.location.origin,
            "X-Title": "LanguageModel App"
        },
        body: JSON.stringify({
            model: model,
            messages: messages,
            temperature: 0.1, // Lower temperature for more deterministic JSON
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        console.error("OpenRouter Error Body:", errText);
        throw new Error(`OpenRouter API Error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "{}";
};

export const segmentText = async (text: string, language: Language): Promise<Token[]> => {
  const settings = getSettings();
  const model = settings?.segmentationModel || 'google/gemini-2.5-flash-lite';
  
  // Create a specialized prompt for segmentation based on language
  let prompt = `Split the following ${language} text into tokens for a language learner.
  
  RULES:
  1. "words" should be meaningful words or short phrases.
  2. Preserve line breaks from the original text by inserting a token with text "\\n" and type "break".
  3. STRICTLY SEPARATE punctuation marks (like . , ! ? " ' ( ) [ ] { } : ; -) into their own tokens with type "punctuation". DO NOT include punctuation inside "word" tokens.
  4. Identify the "lemma" (dictionary/base form) for each word. E.g., if the word is "went", lemma is "go".
  5. Return a JSON array of objects. Each object must have these exact keys:
     - "text": The token text
     - "type": One of "word", "break", or "punctuation"
     - "lemma": The base form (string)
     - "reading": The pronunciation (string, optional)
  `;
  
  if (language === 'japanese') {
    prompt += ` For Japanese:
    - The 'reading' MUST be in Hiragana or Katakana ONLY. Do NOT use Romanji.
    - Provide the reading ONLY for this specific token.
    - IMPORTANT: Do not split common auxiliary structures, compound endings, or copulas from their stems unless they function independently.
      Examples of single tokens: "だろう", "している", "なければ", "だった".
      Do NOT split "だろう" into "だ" and "ろう".
      Do NOT split "している" into "し" and "ている".
    - Split by semantic units (bunsetsu) that make sense to learn as a vocabulary item.`;
  } else if (language === 'chinese') {
    prompt += ` For Chinese, include the 'reading' field (pinyin).`;
  }

  let jsonStr = "[]";

  if (settings && settings.openRouterKey) {
      // Use OpenRouter
      const systemPrompt = "You are a linguistic AI. You MUST respond with valid JSON only. Do not output markdown code blocks. Return ONLY the JSON array. Do not add any conversational text.";
      try {
        const raw = await callOpenRouter(model, settings.openRouterKey, [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt + `\n\nTEXT TO PROCESS:\n${text}` }
        ]);
        jsonStr = cleanJson(raw);
      } catch (e) {
          console.error("OpenRouter Error", e);
          throw e;
      }
  } else {
      // Use GoogleGenAI
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt + `\n\nTEXT TO PROCESS:\n${text}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                text: { type: Type.STRING },
                reading: { type: Type.STRING, nullable: true },
                type: { type: Type.STRING, enum: ['word', 'break', 'punctuation'] },
                lemma: { type: Type.STRING, nullable: true }
              },
              required: ["text", "type"],
            },
          },
        },
      });
      jsonStr = response.text || "[]";
  }

  try {
    const rawTokens = JSON.parse(jsonStr);
    const tokensArray = Array.isArray(rawTokens) ? rawTokens : (rawTokens.tokens || rawTokens.items || []);
    
    return tokensArray.map((t: any) => {
      // Check global status for this word or lemma
      let initialStatus = WordStatus.New;
      if (t.type === 'word') {
          const statusByText = getGlobalStatus(t.text, language);
          const statusByLemma = t.lemma ? getGlobalStatus(t.lemma, language) : null;
          initialStatus = statusByLemma || statusByText || WordStatus.New;
      }

      return {
        id: crypto.randomUUID(),
        text: t.text,
        reading: t.reading,
        status: initialStatus,
        type: t.type || 'word',
        lemma: t.lemma || t.text
      };
    });
  } catch (e) {
    console.error("Failed to parse AI response. Raw string:", jsonStr, e);
    // Fallback naive split
    return text.split(/(\s+|[.,!?;:"'(){}\[\]])/)
      .filter(t => t.length > 0)
      .map((t): Token | null => {
        if (t.includes('\n')) return { id: crypto.randomUUID(), text: '\n', status: WordStatus.New, type: 'break' as const, lemma: '' };
        const isPunctuation = /^[.,!?;:"'(){}\[\]\-]+$/.test(t);
        const isSpace = /^\s+$/.test(t);
        
        if (isSpace) return null;

        // Naive fallback status check
        let initialStatus = WordStatus.New;
        if (!isPunctuation) {
            initialStatus = getGlobalStatus(t, language) || WordStatus.New;
        }

        return {
          id: crypto.randomUUID(),
          text: t,
          status: initialStatus,
          type: isPunctuation ? 'punctuation' : 'word',
          lemma: t
        };
      }).filter((t): t is Token => t !== null);
  }
};

export const getTokenDetails = async (tokenText: string, language: Language): Promise<TokenDetails> => {
    const settings = getSettings();
    const model = settings?.translationModel || 'google/gemini-2.5-flash-lite';

    // We explicitly include the JSON structure in the prompt string for OpenRouter compatibility
    const jsonStructure = `{
        "translation": "Short direct translation (max 3-4 words)",
        "reading": "Pronunciation (See rules)",
        "baseForm": "The base/dictionary form of the word",
        "exampleSentence": "A short, simple example sentence using the word. IMPORTANT: Wrap the target word instance in the sentence with <b><u> and </u></b> tags.",
        "exampleTranslation": "Translation of the example sentence",
        "exampleReading": "Reading of the example sentence (Hiragana/Katakana for JP, Pinyin for CN)"
    }`;

    let prompt = `Analyze the word "${tokenText}" in ${language}.
    1. Provide a short, direct translation.
    2. Provide the reading/pronunciation.
    3. Identify the base form (lemma).
    4. Create a short, simple example sentence using the word.
    
    RULES for Reading:
    `;

    if (language === 'japanese') {
        prompt += `- For Japanese, reading MUST be in Hiragana or Katakana. Do NOT use Romanji.`;
    } else {
        prompt += `- Standard pronunciation (IPA or standard romanization).`;
    }

    prompt += `\nReturn a valid JSON object with exactly this structure:
    ${jsonStructure}
    `;

    let jsonStr = "{}";

    if (settings && settings.openRouterKey) {
        const systemPrompt = "You are a dictionary AI. You MUST respond with valid JSON only. Do not output markdown code blocks. Return ONLY the JSON object. Do not add any conversational text.";
        try {
            const raw = await callOpenRouter(model, settings.openRouterKey, [
                { role: "system", content: systemPrompt },
                { role: "user", content: prompt }
            ]);
            jsonStr = cleanJson(raw);
        } catch (e) {
            console.error("OpenRouter Error", e);
            throw e;
        }
    } else {
        const ai = getAiClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        translation: { type: Type.STRING },
                        reading: { type: Type.STRING },
                        exampleSentence: { type: Type.STRING },
                        exampleTranslation: { type: Type.STRING, nullable: true },
                        exampleReading: { type: Type.STRING, nullable: true },
                        baseForm: { type: Type.STRING }
                    },
                    required: ["translation", "reading", "exampleSentence", "baseForm"]
                }
            }
        });
        jsonStr = response.text || "{}";
    }

    try {
        const parsed = JSON.parse(jsonStr);
        // Add safety checks
        return {
            translation: parsed.translation || "No translation found",
            reading: parsed.reading || "",
            baseForm: parsed.baseForm || parsed.lemma || "",
            exampleSentence: parsed.exampleSentence || `Example for ${tokenText} not available.`,
            exampleTranslation: parsed.exampleTranslation || "",
            exampleReading: parsed.exampleReading || ""
        };
    } catch (e) {
        console.error("Failed to parse token details. Raw string:", jsonStr, e);
        return {
            translation: "Error",
            reading: "",
            baseForm: "",
            exampleSentence: "Could not load data."
        };
    }
};

export const generateFlashcardData = async (tokens: string[], language: Language): Promise<{text: string, translation: string, context: string}[]> => {
    const settings = getSettings();
    const model = settings?.translationModel || 'google/gemini-2.5-flash-lite';
    
    const prompt = `Translate and provide brief context for these ${language} words/phrases for a flashcard deck.
    Return a JSON array of objects with exactly these keys:
    - "text": The original word
    - "translation": The translation
    - "context": A very short example sentence or usage note`;
    
    const contentText = `WORDS:\n${JSON.stringify(tokens)}`;
    
    let jsonStr = "[]";

    if (settings && settings.openRouterKey) {
        const systemPrompt = "You are a teacher AI. You MUST respond with valid JSON only. Do not output markdown code blocks. Return ONLY the JSON array. Do not add any conversational text.";
         try {
            const raw = await callOpenRouter(model, settings.openRouterKey, [
                { role: "system", content: systemPrompt },
                { role: "user", content: contentText + "\n\n" + prompt }
            ]);
            jsonStr = cleanJson(raw);
        } catch (e) {
            console.error("OpenRouter Error", e);
            throw e;
        }
    } else {
        const ai = getAiClient();
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt + `\n\n${contentText}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            text: { type: Type.STRING },
                            translation: { type: Type.STRING },
                            context: { type: Type.STRING, description: "A very short example sentence or usage note" }
                        }
                    }
                }
            }
        });
        jsonStr = response.text || "[]";
    }

    try {
        const parsed = JSON.parse(jsonStr);
        return Array.isArray(parsed) ? parsed : (parsed.items || parsed.cards || []);
    } catch (e) {
        console.error("Failed to generate flashcards", e);
        return tokens.map(t => ({ text: t, translation: '', context: '' }));
    }
}

export const sendChatMessage = async (history: ChatMessage[], newMessage: string): Promise<string> => {
    const settings = getSettings();
    const model = settings?.translationModel || 'google/gemini-2.5-flash-lite';

    // Construct messages for context
    const messages = history.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
    }));
    messages.push({ role: 'user', content: newMessage });

    const systemPrompt = "You are a helpful language learning assistant. You can create tables, explain grammar, and help with translations. You should use Markdown for formatting (bold, italics, tables, etc).";

    if (settings && settings.openRouterKey) {
        try {
            const raw = await callOpenRouter(model, settings.openRouterKey, [
                { role: "system", content: systemPrompt },
                ...messages
            ]);
            // OpenRouter 'callOpenRouter' returns the content string directly
            return raw; 
        } catch (e) {
             console.error("Chat Error (OpenRouter)", e);
             return "Sorry, I encountered an error connecting to the AI.";
        }
    } else {
        const ai = getAiClient();
        try {
            // For Gemini SDK, we need to map roles correctly: 'user' -> 'user', 'assistant' -> 'model'
            const geminiHistory = history.map(msg => ({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: msg.content }]
            }));

            const chat = ai.chats.create({
                model: 'gemini-2.5-flash', // Using standard model for chat as lite might not be available or good for chat
                history: geminiHistory,
                config: {
                   systemInstruction: systemPrompt
                }
            });

            const result = await chat.sendMessage({ message: newMessage });
            return result.text || "";
        } catch (e) {
            console.error("Chat Error (Gemini)", e);
            return "Sorry, I encountered an error processing your message.";
        }
    }
}
