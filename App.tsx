import React, { useState, useEffect, useRef } from 'react';
import { Language, WordEntry, AppView, ChatMessage } from './types';
import { analyzeText, generateConceptImage, playTTS, generateStoryFromWords, createChatSession } from './services/geminiService';
import { IconSpeaker, IconBook, IconSearch, IconSave, IconSparkles, IconChat, IconCards } from './components/Icons';
import { GenerateContentResponse, Chat } from "@google/genai";

const LANGUAGES = Object.values(Language);

export default function App() {
  // State
  // Changed defaults to Chinese -> English as requested
  const [sourceLang, setSourceLang] = useState<Language>(Language.Chinese);
  const [targetLang, setTargetLang] = useState<Language>(Language.English);
  const [hasOnboarded, setHasOnboarded] = useState(false);
  
  const [inputText, setInputText] = useState('');
  const [currentEntry, setCurrentEntry] = useState<WordEntry | null>(null);
  const [savedWords, setSavedWords] = useState<WordEntry[]>([]);
  const [view, setView] = useState<AppView>(AppView.Home);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatSessionRef = useRef<Chat | null>(null);

  // Story Mode State
  const [story, setStory] = useState<string>('');
  const [storyLoading, setStoryLoading] = useState(false);

  // Flashcard State
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  // Load from local storage on mount
  useEffect(() => {
    // Load Notebook
    const saved = localStorage.getItem('lingopop_notebook');
    if (saved) {
      setSavedWords(JSON.parse(saved));
    }

    // Load Settings
    const savedSettings = localStorage.getItem('lingopop_settings');
    if (savedSettings) {
      const { source, target, onboarded } = JSON.parse(savedSettings);
      if (source) setSourceLang(source);
      if (target) setTargetLang(target);
      if (onboarded) setHasOnboarded(true);
    }
  }, []);

  // Save to local storage on change
  useEffect(() => {
    localStorage.setItem('lingopop_notebook', JSON.stringify(savedWords));
  }, [savedWords]);

  const handleOnboardingComplete = () => {
    setHasOnboarded(true);
    localStorage.setItem('lingopop_settings', JSON.stringify({
      source: sourceLang,
      target: targetLang,
      onboarded: true
    }));
  };

  const handleSearch = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setError('');
    setCurrentEntry(null);
    setChatMessages([]);
    chatSessionRef.current = null;

    try {
      // Parallel execution for Text Analysis and Image
      const [textResult, imageUrl] = await Promise.all([
        analyzeText(inputText, sourceLang, targetLang),
        generateConceptImage(inputText)
      ]);

      const newEntry: WordEntry = {
        id: Date.now().toString(),
        originalText: inputText,
        sourceLang,
        targetLang,
        timestamp: Date.now(),
        ...textResult,
        imageUrl,
      };

      setCurrentEntry(newEntry);
      
      // Initialize Chat
      chatSessionRef.current = createChatSession(`Word: ${inputText}. Definition: ${textResult.definition}. Context: ${textResult.usageGuide}`);

    } catch (err) {
      setError("Oops! AI tripped over a wire. Try again.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = () => {
    if (!currentEntry) return;
    const exists = savedWords.find(w => w.id === currentEntry.id);
    if (exists) {
      setSavedWords(prev => prev.filter(w => w.id !== currentEntry.id));
    } else {
      setSavedWords(prev => [currentEntry, ...prev]);
    }
  };

  const handleChatSend = async () => {
    if (!chatInput.trim() || !chatSessionRef.current) return;
    const msg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: msg }]);
    setChatLoading(true);

    try {
      const result: GenerateContentResponse = await chatSessionRef.current.sendMessage({message: msg});
      if (result.text) {
        setChatMessages(prev => [...prev, { role: 'model', text: result.text as string }]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setChatLoading(false);
    }
  };

  const generateStory = async () => {
    if (savedWords.length < 3) {
      alert("Save at least 3 words to generate a story!");
      return;
    }
    setStoryLoading(true);
    setView(AppView.Story);
    try {
      const words = savedWords.map(w => w.originalText);
      const storyText = await generateStoryFromWords(words, targetLang);
      setStory(storyText);
    } catch (err) {
      console.error(err);
    } finally {
      setStoryLoading(false);
    }
  };

  // Render Functions
  const renderOnboarding = () => (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 font-sans">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
              <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary mb-2">LINGOPOP</h1>
              <p className="text-gray-400 font-medium">Pick your languages to start</p>
        </div>
        
        <div className="space-y-6">
            <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">My Native Language</label>
                <div className="relative">
                    <select 
                        value={sourceLang}
                        onChange={(e) => setSourceLang(e.target.value as Language)}
                        className="w-full appearance-none bg-gray-50 border-2 border-gray-100 text-dark font-bold rounded-2xl py-4 px-5 focus:outline-none focus:border-secondary transition-colors"
                    >
                        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-400">
                        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                    </div>
                </div>
            </div>

            <div className="flex justify-center">
                <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-400">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3" />
                    </svg>
                </div>
            </div>

            <div className="space-y-2">
                <label className="block text-sm font-bold text-gray-700">I want to learn</label>
                  <div className="relative">
                    <select 
                        value={targetLang}
                        onChange={(e) => setTargetLang(e.target.value as Language)}
                        className="w-full appearance-none bg-gray-50 border-2 border-gray-100 text-dark font-bold rounded-2xl py-4 px-5 focus:outline-none focus:border-secondary transition-colors"
                    >
                        {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-400">
                        <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                    </div>
                </div>
            </div>

            <button 
                onClick={handleOnboardingComplete}
                className="w-full bg-primary text-white font-bold py-4 rounded-2xl shadow-lg shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-all mt-8"
            >
                Start Learning
            </button>
        </div>
      </div>
    </div>
  );

  const renderHome = () => (
    <div className="flex flex-col gap-6 pb-24">
      {/* Search Header */}
      <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 sticky top-0 z-10">
        <div className="flex justify-between items-center mb-4 gap-2">
          <select 
            className="bg-gray-50 border border-gray-200 rounded-lg p-2 text-sm font-medium w-full"
            value={sourceLang}
            onChange={(e) => {
              const newVal = e.target.value as Language;
              setSourceLang(newVal);
              localStorage.setItem('lingopop_settings', JSON.stringify({ source: newVal, target: targetLang, onboarded: true }));
            }}
          >
            {LANGUAGES.map(l => <option key={l} value={l}>From: {l}</option>)}
          </select>
          <span className="text-gray-400">→</span>
          <select 
            className="bg-gray-50 border border-gray-200 rounded-lg p-2 text-sm font-medium w-full"
            value={targetLang}
            onChange={(e) => {
              const newVal = e.target.value as Language;
              setTargetLang(newVal);
              localStorage.setItem('lingopop_settings', JSON.stringify({ source: sourceLang, target: newVal, onboarded: true }));
            }}
          >
             {LANGUAGES.map(l => <option key={l} value={l}>To: {l}</option>)}
          </select>
        </div>
        <div className="relative">
          <input
            type="text"
            className="w-full bg-gray-100 rounded-full py-3 px-5 pr-12 text-dark focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
            placeholder="Type word, phrase or sentence..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button 
            onClick={handleSearch}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-primary text-white rounded-full hover:bg-red-500 transition-colors"
          >
            {loading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <IconSearch />}
          </button>
        </div>
      </div>

      {error && <div className="text-center text-red-500 bg-red-50 p-3 rounded-xl">{error}</div>}

      {currentEntry && !loading && (
        <div className="animate-fade-in space-y-6">
          {/* Main Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 overflow-hidden relative">
            <button 
              onClick={toggleSave}
              className={`absolute top-4 right-4 p-2 rounded-full transition-colors ${savedWords.find(w => w.id === currentEntry.id) ? 'bg-accent text-dark' : 'bg-gray-100 text-gray-400'}`}
            >
              <IconSave saved={!!savedWords.find(w => w.id === currentEntry.id)} />
            </button>

            <div className="flex flex-col items-center mb-6">
              {currentEntry.imageUrl && (
                <img src={currentEntry.imageUrl} alt="Concept" className="w-32 h-32 rounded-2xl object-cover mb-4 shadow-md bg-gray-50" />
              )}
              <h2 className="text-3xl font-bold text-dark mb-1 text-center">{currentEntry.originalText}</h2>
              <button 
                onClick={() => playTTS(currentEntry.originalText)}
                className="flex items-center gap-2 text-primary font-medium bg-red-50 px-3 py-1 rounded-full text-sm hover:bg-red-100 transition"
              >
                <IconSpeaker /> Pronounce
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-xl border-l-4 border-secondary">
                <p className="text-lg font-medium text-gray-800">{currentEntry.definition}</p>
              </div>

              {/* Chatty Usage Guide */}
              <div className="bg-yellow-50 p-4 rounded-xl border-l-4 border-accent relative">
                <div className="absolute -top-3 -right-2 bg-accent text-xs font-bold px-2 py-1 rounded-md rotate-3 shadow-sm">Hot Tip!</div>
                <p className="text-sm text-gray-700 leading-relaxed font-medium italic">
                  "{currentEntry.usageGuide}"
                </p>
              </div>

              {/* Examples */}
              <div className="space-y-3 mt-4">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider">Examples</h3>
                {currentEntry.examples.map((ex, i) => (
                  <div key={i} className="group bg-white border border-gray-100 p-3 rounded-lg hover:border-secondary transition cursor-pointer" onClick={() => playTTS(ex.target)}>
                    <div className="flex justify-between items-start gap-2">
                       <p className="text-secondary font-medium">{ex.target}</p>
                       <IconSpeaker />
                    </div>
                    <p className="text-gray-500 text-sm">{ex.native}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Chat Interface */}
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-4 border-b pb-2">
              <div className="p-2 bg-blue-100 text-blue-500 rounded-lg"><IconChat /></div>
              <h3 className="font-bold">Ask AI about this word</h3>
            </div>
            
            <div className="max-h-60 overflow-y-auto space-y-3 mb-3 no-scrollbar">
              {chatMessages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${m.role === 'user' ? 'bg-dark text-white rounded-br-none' : 'bg-gray-100 text-dark rounded-bl-none'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {chatLoading && <div className="text-xs text-gray-400 animate-pulse">AI is typing...</div>}
            </div>

            <div className="flex gap-2">
              <input 
                className="flex-1 bg-gray-50 border border-gray-200 rounded-full px-4 py-2 text-sm focus:outline-none focus:border-secondary"
                placeholder="Ex: Is this formal?"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleChatSend()}
              />
              <button 
                onClick={handleChatSend}
                className="bg-secondary text-white p-2 rounded-full hover:brightness-95"
              >
                <svg className="w-5 h-5 rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" /></svg>
              </button>
            </div>
          </div>
        </div>
      )}
      
      {!currentEntry && !loading && (
        <div className="flex flex-col items-center justify-center mt-20 text-gray-300 gap-4">
           <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center">
             <IconSparkles />
           </div>
           <p>Start your linguistic journey!</p>
        </div>
      )}
    </div>
  );

  const renderNotebook = () => (
    <div className="pb-24">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">My Notebook ({savedWords.length})</h2>
        <div className="flex gap-2">
            <button 
              onClick={() => { setFlashcardIndex(0); setIsFlipped(false); setView(AppView.Flashcards); }}
              disabled={savedWords.length === 0}
              className="p-2 bg-blue-100 text-blue-600 rounded-xl disabled:opacity-50"
            >
                <IconCards />
            </button>
            <button 
                onClick={generateStory}
                className="p-2 bg-accent text-yellow-800 rounded-xl hover:brightness-95 disabled:opacity-50"
                disabled={savedWords.length < 3}
            >
                <IconSparkles />
            </button>
        </div>
      </div>

      <div className="space-y-4">
        {savedWords.map(word => (
          <div key={word.id} onClick={() => { setCurrentEntry(word); setView(AppView.Home); }} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex gap-4 cursor-pointer hover:shadow-md transition">
            {word.imageUrl ? (
              <img src={word.imageUrl} alt="" className="w-16 h-16 rounded-lg object-cover bg-gray-50" />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center text-2xl">📝</div>
            )}
            <div className="flex-1">
              <h3 className="font-bold text-lg">{word.originalText}</h3>
              <p className="text-gray-500 text-sm line-clamp-1">{word.definition}</p>
            </div>
            <button onClick={(e) => { e.stopPropagation(); toggleSave(); }} className="text-red-400">
               <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6"><path d="m11.645 20.91-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z" /></svg>
            </button>
          </div>
        ))}
        {savedWords.length === 0 && (
            <div className="text-center text-gray-400 mt-20">
                <p>No words saved yet.</p>
            </div>
        )}
      </div>
    </div>
  );

  const renderFlashcards = () => {
    if (savedWords.length === 0) return null;
    const card = savedWords[flashcardIndex];

    return (
        <div className="flex flex-col h-[80vh] items-center justify-center">
             <div className="w-full max-w-sm h-96 relative group perspective-1000 cursor-pointer" onClick={() => setIsFlipped(!isFlipped)}>
                <div className={`relative w-full h-full duration-500 transform-style-3d transition-transform ${isFlipped ? 'rotate-y-180' : ''}`}>
                    {/* Front */}
                    <div className="absolute w-full h-full bg-white rounded-3xl shadow-lg border border-gray-100 backface-hidden flex flex-col items-center justify-center p-8">
                        {card.imageUrl && <img src={card.imageUrl} className="w-32 h-32 mb-6 rounded-full object-cover shadow-sm bg-gray-50" />}
                        <h2 className="text-4xl font-bold text-dark text-center">{card.originalText}</h2>
                        <p className="mt-4 text-gray-400 text-sm">Tap to flip</p>
                    </div>

                    {/* Back */}
                    <div className="absolute w-full h-full bg-secondary rounded-3xl shadow-lg border border-gray-100 backface-hidden rotate-y-180 flex flex-col items-center justify-center p-8 text-white overflow-hidden">
                        <h3 className="text-2xl font-bold mb-4 text-center">{card.definition}</h3>
                        <div className="text-sm bg-white/20 p-4 rounded-xl backdrop-blur-sm">
                             <p className="italic">"{card.examples[0].target}"</p>
                        </div>
                        <button 
                            onClick={(e) => { e.stopPropagation(); playTTS(card.originalText); }}
                            className="mt-6 p-3 bg-white text-secondary rounded-full shadow-md"
                        >
                            <IconSpeaker />
                        </button>
                    </div>
                </div>
             </div>

             <div className="flex gap-8 mt-10">
                 <button onClick={() => setFlashcardIndex(prev => (prev - 1 + savedWords.length) % savedWords.length)} className="p-4 bg-white rounded-full shadow-sm hover:bg-gray-50 text-dark">← Prev</button>
                 <button onClick={() => setView(AppView.Notebook)} className="p-4 bg-gray-200 rounded-full shadow-sm text-dark font-bold text-xs">EXIT</button>
                 <button onClick={() => setFlashcardIndex(prev => (prev + 1) % savedWords.length)} className="p-4 bg-primary text-white rounded-full shadow-lg hover:brightness-90">Next →</button>
             </div>
        </div>
    )
  }

  const renderStory = () => (
      <div className="pb-24 pt-4">
          <button onClick={() => setView(AppView.Notebook)} className="mb-4 text-gray-500 flex items-center gap-2">← Back to Notebook</button>
          <div className="bg-white p-6 rounded-3xl shadow-lg border-2 border-accent">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><IconSparkles /> AI Story Time</h2>
              {storyLoading ? (
                  <div className="flex flex-col items-center py-10">
                      <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
                      <p className="mt-4 text-gray-400">Weaving magic...</p>
                  </div>
              ) : (
                  <div className="prose prose-lg text-gray-700">
                      <p className="leading-relaxed whitespace-pre-wrap">{story}</p>
                      <button onClick={() => playTTS(story.replace(/\*\*/g, ''))} className="mt-6 flex items-center gap-2 text-primary font-bold">
                          <IconSpeaker /> Read Aloud
                      </button>
                  </div>
              )}
          </div>
      </div>
  )

  if (!hasOnboarded) {
    return renderOnboarding();
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-dark max-w-md mx-auto relative shadow-2xl overflow-hidden">
      {/* Top Bar */}
      <div className="bg-white p-4 flex justify-center items-center shadow-sm z-20 relative">
        <h1 className="text-xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
          LINGOPOP
        </h1>
      </div>

      <main className="p-4 min-h-[90vh]">
        {view === AppView.Home && renderHome()}
        {view === AppView.Notebook && renderNotebook()}
        {view === AppView.Flashcards && renderFlashcards()}
        {view === AppView.Story && renderStory()}
      </main>

      {/* Sticky Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-gray-100 p-2 flex justify-around items-center z-30 pb-safe">
        <button 
          onClick={() => setView(AppView.Home)}
          className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${view === AppView.Home ? 'text-primary bg-red-50' : 'text-gray-400'}`}
        >
          <IconSearch />
          <span className="text-[10px] font-bold">Search</span>
        </button>
        <button 
          onClick={() => setView(AppView.Notebook)}
          className={`p-3 rounded-2xl flex flex-col items-center gap-1 transition ${view === AppView.Notebook || view === AppView.Story || view === AppView.Flashcards ? 'text-secondary bg-teal-50' : 'text-gray-400'}`}
        >
          <IconBook />
          <span className="text-[10px] font-bold">Notebook</span>
        </button>
      </nav>
    </div>
  );
}