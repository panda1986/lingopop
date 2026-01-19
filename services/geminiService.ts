import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Language, WordEntry } from "../types";

const apiKey = process.env.API_KEY || ''; // Ensure this is set in your environment
const ai = new GoogleGenAI({ apiKey });

// --- Text Analysis ---

export const analyzeText = async (
  text: string,
  sourceLang: Language,
  targetLang: Language
): Promise<Omit<WordEntry, 'id' | 'timestamp' | 'imageUrl'>> => {
  
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Analyze the text "${text}". 
    The user's native language is ${sourceLang} and the target language is ${targetLang}.
    
    1. Provide a natural definition in ${sourceLang}.
    2. Provide 2 example sentences in ${targetLang} with ${sourceLang} translation.
    3. Provide a 'usageGuide'. This must be written in ${sourceLang}. 
       Style: Fun, chatty, like a friend explaining it, NOT a textbook. 
       Content: Cultural context, slang usage, specific tone, or confusingly similar words. 
       Keep it concise and punchy.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          definition: { type: Type.STRING },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                target: { type: Type.STRING },
                native: { type: Type.STRING },
              }
            }
          },
          usageGuide: { type: Type.STRING }
        }
      }
    }
  });

  if (!response.text) throw new Error("No text response from Gemini");
  return JSON.parse(response.text);
};

// --- Image Generation ---

export const generateConceptImage = async (text: string): Promise<string | undefined> => {
  // Using gemini-2.5-flash-image as requested
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `A fun, vibrant, minimalist vector art illustration representing the concept: "${text}". Bright colors, clean lines, white background.` }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  } catch (e) {
    console.error("Image generation failed", e);
    return undefined; // Fail gracefully
  }
  return undefined;
};

// --- Text-to-Speech ---

const decodeAudioData = async (base64String: string, audioContext: AudioContext) => {
  const binaryString = atob(base64String);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return await audioContext.decodeAudioData(bytes.buffer);
};

export const playTTS = async (text: string, voiceName: 'Kore' | 'Fenrir' = 'Kore') => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const audioContext = new AudioContextClass({ sampleRate: 24000 });
    
    const audioBuffer = await decodeAudioData(base64Audio, audioContext);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start();

  } catch (e) {
    console.error("TTS failed", e);
    // Fallback to browser TTS if API fails/quota exceeded
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  }
};

// --- Story Generation ---

export const generateStoryFromWords = async (words: string[], language: Language): Promise<string> => {
  const model = "gemini-3-flash-preview";
  const prompt = `
    Create a short, fun, and coherent story using the following words: ${words.join(', ')}.
    The story should be written in ${language}.
    Highlight the used words by wrapping them in **asterisks**.
    Keep it under 200 words.
  `;
  
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
  });

  return response.text || "Could not generate story.";
};

// --- Chat ---

export const createChatSession = (initialContext: string) => {
    return ai.chats.create({
        model: 'gemini-3-flash-preview',
        config: {
            systemInstruction: `You are a helpful language tutor. The user is asking about this context: "${initialContext}". Answer briefly and helpfully.`
        }
    });
}
