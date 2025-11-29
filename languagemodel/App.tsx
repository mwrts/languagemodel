
import React, { useState, useEffect } from 'react';
import { Doc, Token, WordStatus } from './types';
import { Library } from './components/Library';
import { Reader } from './components/Reader';
import { Vocabulary } from './components/Vocabulary';
import { Settings } from './components/Settings';
import { Chat } from './components/Chat';
import { DataSync } from './components/DataSync';
import { Icons } from './components/ui/Icons';
import { saveGlobalStatus } from './services/gemini';

type View = 'library' | 'reader' | 'vocabulary' | 'chat';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('library');
  const [docs, setDocs] = useState<Doc[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDataSyncOpen, setIsDataSyncOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // Theme State
  const [isDayMode, setIsDayMode] = useState(true);

  // Persistence
  useEffect(() => {
    const savedDocs = localStorage.getItem('lm_docs');
    if (savedDocs) {
      try {
        setDocs(JSON.parse(savedDocs));
      } catch (e) {
        console.error("Failed to load docs", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('lm_docs', JSON.stringify(docs));
  }, [docs]);

  // Dark Mode Handling
  useEffect(() => {
    if (isDayMode) {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  }, [isDayMode]);

  // Auto-retract sidebar
  useEffect(() => {
      setIsSidebarOpen(false);
  }, [currentView]);

  const handleCreateDoc = (newDoc: Doc) => {
    setDocs(prev => [newDoc, ...prev]);
    setActiveDocId(newDoc.id);
    setCurrentView('reader');
  };

  const handleDeleteDoc = (id: string) => {
    setDocs(prev => prev.filter(d => d.id !== id));
    if (activeDocId === id) {
        setActiveDocId(null);
        setCurrentView('library');
    }
  };

  const handleUpdateTokens = (newTokens: Token[]) => {
    if (!activeDocId) return;
    setDocs(prev => prev.map(d => 
      d.id === activeDocId ? { ...d, content: newTokens, lastModified: Date.now() } : d
    ));
  };

  // Updates status for a word across ALL documents
  const handleGlobalStatusChange = (text: string, lemma: string | undefined, language: string, newStatus: WordStatus) => {
      // 1. Save to global persistence
      saveGlobalStatus(text, language as any, newStatus);
      if (lemma) {
          saveGlobalStatus(lemma, language as any, newStatus);
      }

      // 2. Update state for all docs in the same language
      setDocs(prevDocs => prevDocs.map(doc => {
          if (doc.language !== language) return doc;
          
          const newContent = doc.content.map(token => {
              if (token.type !== 'word') return token;
              
              const textMatch = token.text.toLowerCase() === text.toLowerCase();
              const lemmaMatch = lemma && token.lemma && token.lemma.toLowerCase() === lemma.toLowerCase();
              
              if (textMatch || lemmaMatch) {
                  return { ...token, status: newStatus };
              }
              return token;
          });
          
          return { ...doc, content: newContent };
      }));
  };

  const activeDoc = docs.find(d => d.id === activeDocId);

  const NavButton = ({ view, icon: Icon, label }: { view: View, icon: any, label: string }) => (
    <button
      onClick={() => setCurrentView(view)}
      className={`flex items-center gap-4 px-6 py-5 transition-all duration-300 group font-sans text-lg rounded-2xl mx-4 w-auto mb-2 ${
        currentView === view 
          ? 'text-brand-darkBlue bg-white shadow-lg shadow-brand-darkBlue/5 font-bold transform translate-x-2 dark:bg-slate-800 dark:text-slate-200' 
          : 'text-brand-darkBlue/60 hover:text-brand-darkBlue hover:bg-white/60 font-medium hover:translate-x-1 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/50'
      }`}
    >
      <Icon className={`w-6 h-6 transition-colors duration-300 ${currentView === view ? 'text-brand-500' : 'text-brand-darkBlue/40 group-hover:text-brand-500 dark:text-slate-500 dark:group-hover:text-brand-400'}`} />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="flex h-screen bg-[#F7F3ED] dark:bg-slate-950 text-brand-darkBlue dark:text-slate-200 font-sans overflow-hidden relative selection:bg-brand-200 dark:selection:bg-brand-900 transition-colors duration-300">
      <Settings isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      <DataSync isOpen={isDataSyncOpen} onClose={() => setIsDataSyncOpen(false)} />
      
      {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-brand-darkBlue/20 dark:bg-black/50 backdrop-blur-sm z-30 transition-opacity duration-500"
            onClick={() => setIsSidebarOpen(false)}
          />
      )}

      <aside 
        className={`fixed top-0 left-0 bottom-0 w-80 bg-[#F9F8F6] dark:bg-slate-900 shadow-2xl shadow-earth-900/10 dark:shadow-black/50 transform transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) z-40 flex flex-col justify-between ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
            <div className="p-8 flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-brand-500 flex items-center justify-center shrink-0 shadow-lg shadow-brand-500/20">
                        <span className="font-serif font-bold text-xl text-white">LM</span>
                    </div>
                    <span className="font-serif font-bold text-2xl tracking-tight text-brand-500">
                        LanguageModel
                    </span>
                </div>
                <button 
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-2 text-brand-darkBlue/40 hover:text-brand-darkBlue hover:bg-earth-100 rounded-xl transition-all duration-200 dark:text-slate-500 dark:hover:text-slate-200 dark:hover:bg-slate-800"
                >
                    <Icons.Close className="w-6 h-6" />
                </button>
            </div>

            <nav className="flex flex-col">
                <NavButton view="library" icon={Icons.Book} label="Library" />
                <NavButton view="vocabulary" icon={Icons.Brain} label="Vocabulary" />
                <NavButton view="chat" icon={Icons.Chat} label="Chat" />
            </nav>
        </div>

        <div className="p-8 pb-10">
            <button
              onClick={() => setIsDataSyncOpen(true)}
              className="w-full flex items-center gap-4 px-4 py-3 text-brand-darkBlue/70 hover:text-brand-darkBlue transition-colors group dark:text-slate-400 dark:hover:text-slate-200"
            >
              <Icons.Sync className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
              <span className="font-medium">Data Sync</span>
            </button>

            <div className="flex items-center justify-between px-4 py-3 bg-[#F3F4F6] dark:bg-slate-800 rounded-2xl mt-2">
                 <div className="flex items-center gap-3 text-brand-darkBlue/70 dark:text-slate-400">
                     <Icons.Sun className="w-5 h-5" />
                     <span className="font-medium">Day Mode</span>
                 </div>
                 <button 
                    onClick={() => setIsDayMode(!isDayMode)}
                    className={`w-11 h-6 rounded-full transition-colors duration-300 relative flex items-center ${!isDayMode ? 'bg-brand-500' : 'bg-[#CBD5E1] dark:bg-slate-600'}`}
                 >
                     <span className={`w-5 h-5 bg-white rounded-full shadow-sm transform transition-transform duration-300 absolute ${!isDayMode ? 'translate-x-5' : 'translate-x-0.5'}`}></span>
                 </button>
            </div>
            
            <div className="mt-8 text-center">
                <p className="text-sm text-brand-darkBlue/40 dark:text-slate-500 font-sans mb-1">
                    Designed for peace of mind.
                </p>
                <p className="text-sm text-brand-darkBlue/40 dark:text-slate-500 font-sans">v1.2.0</p>
            </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-[#F7F3ED] dark:bg-slate-950 transition-colors duration-300">
        
        <header className="h-24 flex items-center px-8 md:px-12 justify-between shrink-0 z-20 transition-all">
             <div className="flex items-center gap-6 flex-1 min-w-0">
                 <button 
                    onClick={() => setIsSidebarOpen(true)}
                    className="w-12 h-12 flex items-center justify-center bg-white dark:bg-slate-800 rounded-2xl text-brand-darkBlue/60 dark:text-slate-400 hover:text-brand-500 dark:hover:text-slate-200 shadow-sm border border-earth-100 dark:border-slate-700 transition-all duration-300 hover:shadow-md hover:scale-105 shrink-0"
                >
                    <Icons.Menu className="w-6 h-6" />
                </button>

                 {currentView === 'reader' && activeDoc && (
                     <div className="flex items-center gap-6 min-w-0 animate-fadeInUp">
                         <div className="h-8 w-px bg-earth-300/50 dark:bg-slate-700"></div>
                         <div className="min-w-0">
                             <h1 className="font-serif text-2xl md:text-3xl font-bold text-brand-darkBlue dark:text-slate-200 truncate tracking-tight">
                                {activeDoc.title}
                             </h1>
                             <p className="text-xs text-brand-darkBlue/50 dark:text-slate-500 font-medium flex items-center gap-2 uppercase tracking-wide mt-1">
                                <span className={`w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                                    activeDoc.language === 'japanese' ? 'bg-red-400' :
                                    activeDoc.language === 'chinese' ? 'bg-orange-400' :
                                    activeDoc.language === 'french' ? 'bg-blue-400' :
                                    'bg-yellow-400'
                                }`}></span>
                                {activeDoc.language}
                             </p>
                         </div>
                     </div>
                 )}
             </div>

             <div className="flex items-center gap-3">
                 <button
                    onClick={() => setIsSettingsOpen(true)}
                    className="w-12 h-12 flex items-center justify-center bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl text-brand-darkBlue/60 dark:text-slate-400 shadow-sm border border-white dark:border-slate-700 hover:border-earth-200 dark:hover:border-slate-600 hover:text-brand-500 dark:hover:text-slate-200 transition-all duration-300 hover:bg-white dark:hover:bg-slate-800 hover:scale-105"
                    title="API Settings"
                 >
                    <Icons.Settings className="w-6 h-6" />
                 </button>
                 
                 {currentView === 'reader' && (
                    <button 
                        onClick={() => setCurrentView('library')}
                        className="w-12 h-12 flex items-center justify-center bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl text-brand-darkBlue/60 dark:text-slate-400 shadow-sm border border-white dark:border-slate-700 hover:border-earth-200 dark:hover:border-slate-600 hover:text-red-500 dark:hover:text-red-400 transition-all duration-300 hover:bg-white dark:hover:bg-slate-800 hover:scale-105"
                        title="Close Reader"
                    >
                        <Icons.Close className="w-6 h-6" />
                    </button>
                 )}
             </div>
        </header>

        <div className="flex-1 overflow-y-auto px-8 md:px-12 pb-12 scroll-smooth">
            <div className={`mx-auto h-full transition-all duration-500 ease-out ${currentView === 'chat' ? 'max-w-5xl' : 'max-w-7xl'}`}>
                {currentView === 'library' && (
                    <div className="animate-fadeInUp">
                        <Library 
                            docs={docs} 
                            onOpenDoc={(doc) => { setActiveDocId(doc.id); setCurrentView('reader'); }}
                            onCreateDoc={handleCreateDoc}
                            onDeleteDoc={handleDeleteDoc}
                        />
                    </div>
                )}
                
                {currentView === 'reader' && activeDoc && (
                    <div className="animate-fadeIn h-full">
                        <Reader 
                            tokens={activeDoc.content} 
                            title={activeDoc.title}
                            language={activeDoc.language}
                            onUpdateTokens={handleUpdateTokens}
                            onStatusChange={(text, lemma, status) => handleGlobalStatusChange(text, lemma, activeDoc.language, status)}
                        />
                    </div>
                )}
                
                {currentView === 'vocabulary' && (
                    <div className="animate-fadeInUp">
                        <Vocabulary docs={docs} />
                    </div>
                )}

                {currentView === 'chat' && (
                    <div className="animate-fadeInUp h-full">
                        <Chat />
                    </div>
                )}
            </div>
        </div>
      </main>
    </div>
  );
};

export default App;
