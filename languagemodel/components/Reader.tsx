
import React, { useState, useRef, useEffect } from 'react';
import { Token, WordStatus, TokenDetails, Language } from '../types';
import { Icons } from './ui/Icons';
import { getTokenDetails, getGlobalWordDetails, saveGlobalWordDetails } from '../services/gemini';

interface ReaderProps {
  tokens: Token[];
  onUpdateTokens: (tokens: Token[]) => void;
  onStatusChange: (text: string, lemma: string | undefined, status: WordStatus) => void;
  title: string;
  language: Language;
}

const getDictionaryUrl = (term: string, lang: Language) => {
    const encoded = encodeURIComponent(term);
    switch (lang) {
        case 'japanese': return `https://jisho.org/search/${encoded}`;
        case 'spanish': return `https://www.wordreference.com/esen/${encoded}`;
        case 'french': return `https://www.wordreference.com/fren/${encoded}`;
        case 'chinese': return `https://www.mdbg.net/chinese/dictionary?page=worddict=&wdrst=0&wdqb=${encoded}`;
        default: return `https://www.google.com/search?q=define+${encoded}`;
    }
};

export const Reader: React.FC<ReaderProps> = ({ tokens, onUpdateTokens, onStatusChange, title, language }) => {
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // Popup / Modal State
  const [activeToken, setActiveToken] = useState<Token | null>(null);
  const [tokenDetails, setTokenDetails] = useState<TokenDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Helper to get color class based on status
  const getStatusClass = (status: WordStatus) => {
    switch (status) {
      case WordStatus.Learned: return 'bg-green-100 text-green-900 border-green-200 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800 dark:hover:bg-green-900/50';
      case WordStatus.Learning: return 'bg-yellow-400 text-white border-yellow-400 hover:bg-yellow-500 dark:bg-yellow-600 dark:text-yellow-50 dark:border-yellow-600 dark:hover:bg-yellow-500';
      case WordStatus.Difficult: return 'bg-red-100 text-red-900 border-red-200 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800 dark:hover:bg-red-900/50';
      default: return 'bg-white text-brand-darkBlue border-earth-200 hover:bg-earth-100/50 hover:border-earth-300 shadow-sm dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700 dark:hover:border-slate-600';
    }
  };

  const fetchAndSetDetails = async (token: Token) => {
    setIsLoadingDetails(true);
    setTokenDetails(null);
    try {
        const details = await getTokenDetails(token.text, language);
        setTokenDetails(details);
        saveGlobalWordDetails(token.text, language, details);
        const newTokens = tokens.map(t => {
            if (t.id === token.id) {
                return {
                    ...t,
                    translation: details.translation,
                    reading: details.reading,
                    exampleSentence: details.exampleSentence,
                    lemma: details.baseForm || t.lemma
                };
            }
            return t;
        });
        onUpdateTokens(newTokens);
    } catch (e) {
        console.error("Failed to load details", e);
    } finally {
        setIsLoadingDetails(false);
    }
  };

  const handleTokenClick = async (token: Token) => {
    if (token.type !== 'word') return;

    if (selectionMode) {
      const newSelected = new Set(selectedIds);
      if (newSelected.has(token.id)) {
        newSelected.delete(token.id);
      } else {
        newSelected.add(token.id);
      }
      setSelectedIds(newSelected);
    } else {
      setActiveToken(token);
      
      if (token.translation && token.exampleSentence) {
          setTokenDetails({
              translation: token.translation,
              reading: token.reading || '',
              exampleSentence: token.exampleSentence,
              baseForm: token.lemma,
              exampleTranslation: (token as any).exampleTranslation,
              exampleReading: (token as any).exampleReading
          });
          setIsLoadingDetails(false);
          return;
      }
      
      const globalDetails = getGlobalWordDetails(token.text, language);
      if (globalDetails) {
          setTokenDetails(globalDetails);
          setIsLoadingDetails(false);
          const newTokens = tokens.map(t => t.id === token.id ? { 
              ...t, 
              translation: globalDetails.translation, 
              exampleSentence: globalDetails.exampleSentence, 
              lemma: globalDetails.baseForm,
              ...({ exampleTranslation: globalDetails.exampleTranslation, exampleReading: globalDetails.exampleReading } as any)
          } : t);
          onUpdateTokens(newTokens);
          return;
      }

      await fetchAndSetDetails(token);
    }
  };

  const handleRedo = async () => {
      if (activeToken) {
          await fetchAndSetDetails(activeToken);
      }
  };

  const changeStatus = (newStatus: WordStatus) => {
    if (!activeToken) return;
    
    // Call the global handler instead of just local update
    onStatusChange(activeToken.text, activeToken.lemma, newStatus);
    
    // Update active token local state for immediate feedback in popup
    setActiveToken({ ...activeToken, status: newStatus });
  };

  const handleMerge = () => {
    if (selectedIds.size < 2) return;
    const indices = tokens.map((t, i) => selectedIds.has(t.id) ? i : -1).filter(i => i !== -1);
    indices.sort((a, b) => a - b);

    let isContiguous = true;
    for (let i = 0; i < indices.length - 1; i++) {
        const diff = indices[i+1] - indices[i];
        if (diff > 1) {
            const gapTokens = tokens.slice(indices[i] + 1, indices[i+1]);
            const allowedGaps = gapTokens.every(t => t.type === 'break' || t.type === 'punctuation');
            if (!allowedGaps) {
                isContiguous = false;
                break;
            }
        }
    }

    if (!isContiguous) {
        alert("Please select words that appear together to merge them.");
        return;
    }
    
    const firstIndex = indices[0];
    const selectedTokens = indices.map(i => tokens[i]);
    
    const hasCJK = selectedTokens.some(t => /[\u3000-\u303f\u3040-\u309f\u30a0-\u30ff\uff00-\uff9f\u4e00-\u9faf\u3400-\u4dbf]/.test(t.text));
    const separator = hasCJK ? '' : ' ';
    const finalText = selectedTokens.map(t => t.text).join(separator).trim();

    const newToken: Token = {
      id: crypto.randomUUID(),
      text: finalText,
      status: WordStatus.Learning,
      reading: selectedTokens.map(t => t.reading).join(separator).trim(),
      type: 'word',
      lemma: finalText
    };

    const before = tokens.slice(0, firstIndex);
    const after = tokens.slice(indices[indices.length - 1] + 1);
    
    onUpdateTokens([...before, newToken, ...after]);
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  const dictTerm = tokenDetails?.baseForm || activeToken?.lemma || activeToken?.text || '';
  const dictUrl = getDictionaryUrl(dictTerm, language);

  const renderDetailPanel = () => {
      if (!activeToken) return null;
      
      return (
        <div className="flex flex-col h-full gap-6">
            <div className="relative border-b border-earth-100 dark:border-slate-700 pb-6 shrink-0">
                 <button 
                    onClick={() => setActiveToken(null)}
                    className="absolute -top-1 -right-1 p-2 text-earth-300 hover:text-earth-500 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                >
                    <Icons.Close className="w-5 h-5" />
                </button>
                
                <h3 className="text-3xl font-bold text-brand-darkBlue dark:text-slate-200 font-serif pr-8 break-words leading-tight">{activeToken.text}</h3>
                {tokenDetails?.reading && (
                    <p className="text-xl text-earth-600 dark:text-slate-400 font-medium mt-2">{tokenDetails.reading}</p>
                )}
                
                 {tokenDetails?.baseForm && tokenDetails.baseForm.toLowerCase() !== activeToken.text.toLowerCase() && (
                    <div className="mt-3 text-xs text-earth-500 dark:text-slate-400 bg-earth-50 dark:bg-slate-700 inline-block px-3 py-1.5 rounded-lg border border-earth-100 dark:border-slate-600 font-medium">
                        Base: <span className="font-bold text-brand-darkBlue dark:text-slate-200">{tokenDetails.baseForm}</span>
                    </div>
                )}
                
                <div className="mt-4">
                     <a 
                        href={dictUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-xs font-bold text-brand-600 dark:text-brand-300 hover:text-brand-800 dark:hover:text-brand-100 transition-colors bg-brand-50 dark:bg-slate-700 hover:bg-brand-100 dark:hover:bg-slate-600 px-3 py-2 rounded-lg border border-brand-100 dark:border-slate-600 hover:border-brand-200"
                    >
                        <Icons.ExternalLink className="w-3 h-3" />
                        Open Dictionary
                    </a>
                </div>
            </div>

            <div className="shrink-0">
                <label className="text-xs font-bold text-earth-400 dark:text-slate-500 uppercase tracking-widest mb-3 block">Mark status</label>
                <div className="grid grid-cols-2 gap-3">
                        <button onClick={() => changeStatus(WordStatus.New)} className={`px-4 py-3 text-sm font-bold rounded-xl border transition-all duration-200 ${activeToken.status === WordStatus.New ? 'bg-brand-900 text-white border-brand-900 shadow-md dark:bg-slate-950 dark:border-slate-950' : 'bg-white dark:bg-slate-800 text-earth-600 dark:text-slate-400 hover:bg-earth-50 dark:hover:bg-slate-700 border-earth-200 dark:border-slate-700 hover:border-earth-300'}`}>New</button>
                        <button onClick={() => changeStatus(WordStatus.Learning)} className={`px-4 py-3 text-sm font-bold rounded-xl border transition-all duration-200 ${activeToken.status === WordStatus.Learning ? 'bg-yellow-400 text-white border-yellow-400 shadow-md dark:bg-yellow-600 dark:border-yellow-600' : 'bg-white dark:bg-slate-800 text-earth-600 dark:text-slate-400 hover:bg-earth-50 dark:hover:bg-slate-700 border-earth-200 dark:border-slate-700 hover:border-earth-300'}`}>Learning</button>
                        <button onClick={() => changeStatus(WordStatus.Learned)} className={`px-4 py-3 text-sm font-bold rounded-xl border transition-all duration-200 ${activeToken.status === WordStatus.Learned ? 'bg-green-500 text-white border-green-500 shadow-md dark:bg-green-700 dark:border-green-700' : 'bg-white dark:bg-slate-800 text-earth-600 dark:text-slate-400 hover:bg-earth-50 dark:hover:bg-slate-700 border-earth-200 dark:border-slate-700 hover:border-earth-300'}`}>Learned</button>
                        <button onClick={() => changeStatus(WordStatus.Difficult)} className={`px-4 py-3 text-sm font-bold rounded-xl border transition-all duration-200 ${activeToken.status === WordStatus.Difficult ? 'bg-red-400 text-white border-red-400 shadow-md dark:bg-red-700 dark:border-red-700' : 'bg-white dark:bg-slate-800 text-earth-600 dark:text-slate-400 hover:bg-earth-50 dark:hover:bg-slate-700 border-earth-200 dark:border-slate-700 hover:border-earth-300'}`}>Too Hard</button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto min-h-0 pr-2 -mr-2">
                 {isLoadingDetails ? (
                    <div className="space-y-6 py-2">
                        <div className="h-6 bg-earth-100 dark:bg-slate-700 rounded w-2/3 animate-pulse"></div>
                        <div className="h-32 bg-earth-100 dark:bg-slate-700 rounded-xl w-full animate-pulse"></div>
                    </div>
                ) : tokenDetails ? (
                    <div className="space-y-6 py-1">
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <h4 className="text-xs font-bold text-earth-400 dark:text-slate-500 uppercase tracking-widest">Translation</h4>
                                <button 
                                    onClick={handleRedo} 
                                    className="text-earth-400 hover:text-brand-500 dark:text-slate-500 dark:hover:text-slate-300 transition-colors text-[10px] flex items-center gap-1 border border-earth-200 dark:border-slate-700 rounded px-2 py-1 hover:border-brand-200 uppercase font-bold"
                                >
                                    <Icons.Loader className="w-3 h-3" />
                                    Redo
                                </button>
                            </div>
                            <p className="text-xl text-brand-darkBlue dark:text-slate-200 font-bold font-serif leading-tight">{tokenDetails.translation}</p>
                        </div>

                        <div>
                            <h4 className="text-xs font-bold text-earth-400 dark:text-slate-500 uppercase mb-3 tracking-widest">Context</h4>
                            <div className="text-base text-brand-800 dark:text-slate-300 leading-relaxed p-5 bg-earth-50 dark:bg-slate-700/50 rounded-2xl border border-earth-100 dark:border-slate-700 shadow-sm">
                                <p dangerouslySetInnerHTML={{ __html: tokenDetails.exampleSentence }} className="mb-3 font-serif" />
                                
                                {tokenDetails.exampleReading && (
                                    <p className="text-earth-500 dark:text-slate-400 text-sm mb-2">{tokenDetails.exampleReading}</p>
                                )}
                                
                                {tokenDetails.exampleTranslation && (
                                    <p className="text-brand-darkBlue/70 dark:text-slate-400 text-sm italic border-t border-earth-200/60 dark:border-slate-600 pt-3 mt-3">{tokenDetails.exampleTranslation}</p>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-earth-400 dark:text-slate-500 italic text-sm py-8 text-center flex flex-col items-center gap-2">
                         <Icons.Loader className="w-5 h-5 animate-spin" />
                         <span>Connecting to AI...</span>
                    </div>
                )}
            </div>
        </div>
      );
  };

  return (
    <div className="flex flex-col h-full bg-white/50 dark:bg-slate-800/50 rounded-[2rem] shadow-sm border border-earth-200 dark:border-slate-700 overflow-hidden relative backdrop-blur-sm">
      <style>{`
        @keyframes slideUp {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes slideLeft {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slideUp {
          animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-slideLeft {
          animation: slideLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>

      <div className="p-4 md:p-6 border-b border-earth-200 dark:border-slate-700 flex justify-end items-center bg-white/60 dark:bg-slate-800/80 shrink-0 min-h-[72px]">
        <div className="flex items-center gap-4">
          {selectionMode && (
            <div className="flex items-center gap-3 mr-4 animate-fadeIn">
              <span className="text-sm text-earth-600 dark:text-slate-400 font-bold bg-earth-100 dark:bg-slate-700 px-3 py-1 rounded-full">{selectedIds.size} selected</span>
              <button
                onClick={handleMerge}
                disabled={selectedIds.size < 2}
                className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-brand-500 rounded-xl hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:-translate-y-0.5"
              >
                <Icons.Merge className="w-4 h-4" />
                Merge
              </button>
            </div>
          )}
          <button
            onClick={() => {
              setSelectionMode(!selectionMode);
              setSelectedIds(new Set());
              setActiveToken(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl transition-all border ${
              selectionMode 
                ? 'bg-brand-50 text-brand-700 border-brand-200 shadow-inner dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600' 
                : 'bg-white text-earth-600 border-earth-200 hover:bg-earth-50 hover:border-earth-300 shadow-sm dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 dark:hover:bg-slate-700'
            }`}
          >
            {selectionMode ? 'Cancel Selection' : 'Select Phrases'}
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
          <div className="flex-1 flex flex-col relative min-w-0">
              <div className="flex-1 overflow-y-auto p-8 md:p-12 relative">
                  <div className="flex flex-wrap gap-x-2 gap-y-2.5 content-start leading-loose text-xl max-w-5xl mx-auto">
                    {tokens.map((token) => {
                        if (token.type === 'break') {
                            return <div key={token.id} className="basis-full h-6"></div>;
                        }
                        if (token.type === 'punctuation') {
                            return <span key={token.id} className="text-brand-darkBlue/70 dark:text-slate-400 px-0.5 py-1 select-none">{token.text}</span>;
                        }
                        return (
                        <button
                            key={token.id}
                            onClick={() => handleTokenClick(token)}
                            className={`
                            relative px-3 py-1.5 rounded-lg transition-all duration-200 border whitespace-normal break-words text-left
                            ${selectionMode && selectedIds.has(token.id) ? 'ring-2 ring-brand-500 ring-offset-2 z-10 bg-brand-50 dark:bg-slate-700' : ''}
                            ${getStatusClass(token.status)}
                            ${selectionMode ? 'cursor-pointer' : 'cursor-pointer active:scale-95'}
                            ${activeToken?.id === token.id && !selectionMode ? 'ring-2 ring-brand-500 ring-offset-2 z-10 shadow-md' : ''}
                            `}
                        >
                            <span className="font-medium">{token.text}</span>
                        </button>
                        );
                    })}
                  </div>
              </div>

              {!activeToken && (
                <div className="p-4 bg-earth-50/80 dark:bg-slate-800/80 backdrop-blur-sm border-t border-earth-100 dark:border-slate-700 flex gap-6 text-sm text-earth-600 dark:text-slate-400 justify-center shrink-0 font-medium">
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-white dark:bg-slate-700 border border-earth-300 dark:border-slate-600 shadow-sm"></span> New</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-yellow-400 dark:bg-yellow-600 shadow-sm"></span> Learning</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-green-500 dark:bg-green-700 shadow-sm"></span> Learned</div>
                    <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-red-400 dark:bg-red-700 shadow-sm"></span> Difficult</div>
                </div>
              )}
          </div>

          {activeToken && !selectionMode && (
              <div className="hidden lg:block w-96 xl:w-[28rem] border-l border-earth-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl z-20 animate-slideLeft h-full">
                  <div className="h-full p-8">
                    {renderDetailPanel()}
                  </div>
              </div>
          )}
      </div>

      {activeToken && !selectionMode && (
        <div className="lg:hidden absolute bottom-0 left-0 right-0 bg-white dark:bg-slate-800 border-t border-earth-200 dark:border-slate-700 shadow-[0_-8px_30px_rgba(74,101,128,0.15)] p-8 z-30 animate-slideUp max-h-[80vh] overflow-y-auto rounded-t-[2rem]">
            {renderDetailPanel()}
        </div>
      )}
    </div>
  );
};
