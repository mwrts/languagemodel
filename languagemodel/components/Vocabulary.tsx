
import React, { useState, useMemo } from 'react';
import { Doc, Token, WordStatus, Language } from '../types';
import { Icons } from './ui/Icons';
import { generateFlashcardData } from '../services/gemini';

interface VocabularyProps {
  docs: Doc[];
}

export const Vocabulary: React.FC<VocabularyProps> = ({ docs }) => {
  const [selectedLang, setSelectedLang] = useState<Language | 'all'>('all');
  const [isExporting, setIsExporting] = useState(false);

  const learningTokens = useMemo(() => {
    const map = new Map<string, { token: Token, language: Language, contexts: string[] }>();
    
    docs.forEach(doc => {
      if (selectedLang !== 'all' && doc.language !== selectedLang) return;
      
      doc.content.forEach(token => {
        if (token.status === WordStatus.Learning) {
          const key = `${token.text}-${doc.language}`;
          if (!map.has(key)) {
            map.set(key, { 
              token, 
              language: doc.language,
              contexts: [doc.title] 
            });
          } else {
            const entry = map.get(key)!;
            if (!entry.contexts.includes(doc.title)) {
                entry.contexts.push(doc.title);
            }
          }
        }
      });
    });
    
    return Array.from(map.values());
  }, [docs, selectedLang]);

  const handleExport = async () => {
    if (learningTokens.length === 0) return;
    setIsExporting(true);

    try {
        const byLang: Record<string, string[]> = {};
        learningTokens.forEach(item => {
            if (!byLang[item.language]) byLang[item.language] = [];
            byLang[item.language].push(item.token.text);
        });

        let csvContent = "Front,Back,Context,Reading\n";

        for (const lang of Object.keys(byLang)) {
            const terms = byLang[lang];
            const termsToProcess = terms.slice(0, 10); 
            
            const results = await generateFlashcardData(termsToProcess, lang as Language);
            
            results.forEach(res => {
                const original = learningTokens.find(lt => lt.token.text === res.text && lt.language === lang);
                const reading = original?.token.reading || '';
                
                const front = `"${res.text}"`;
                const back = `"${res.translation}"`;
                const context = `"${res.context}"`;
                const read = `"${reading}"`;
                
                csvContent += `${front},${back},${context},${read}\n`;
            });
            
            const unprocessed = terms.slice(10);
            unprocessed.forEach(term => {
                 const original = learningTokens.find(lt => lt.token.text === term && lt.language === lang);
                 csvContent += `"${term}","[Pending Translation]","From: ${original?.contexts.join(', ')}","${original?.token.reading || ''}"\n`;
            });
        }

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `language_model_export_${Date.now()}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

    } catch (e) {
        console.error("Export failed", e);
        alert("Export failed. Please try again.");
    } finally {
        setIsExporting(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeInUp">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-6 border-b border-earth-200/50 dark:border-slate-700/50 pb-8">
        <div>
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-brand-darkBlue dark:text-slate-200 tracking-tight">Vocabulary Deck</h2>
          <p className="text-earth-500 dark:text-slate-400 mt-2 text-lg">Review words marked as "Learning"</p>
        </div>
        
        <div className="flex items-center gap-4">
            <div className="relative">
                <select 
                    value={selectedLang} 
                    onChange={(e) => setSelectedLang(e.target.value as Language | 'all')}
                    className="appearance-none px-4 py-3 pr-10 bg-white dark:bg-slate-800 border border-earth-200 dark:border-slate-700 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-500 outline-none text-brand-darkBlue dark:text-slate-200 cursor-pointer shadow-sm hover:border-earth-300 transition-all"
                >
                    <option value="all">All Languages</option>
                    <option value="spanish">Spanish</option>
                    <option value="french">French</option>
                    <option value="japanese">Japanese</option>
                    <option value="chinese">Chinese</option>
                </select>
                <Icons.Back className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 -rotate-90 text-earth-400 dark:text-slate-500 pointer-events-none" />
            </div>
            
            <button
                onClick={handleExport}
                disabled={isExporting || learningTokens.length === 0}
                className="flex items-center gap-2 px-5 py-3 bg-brand-500 text-white rounded-xl hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all font-bold text-sm hover:-translate-y-0.5"
            >
                {isExporting ? <Icons.Loader className="w-4 h-4 animate-spin" /> : <Icons.Download className="w-4 h-4" />}
                Export to CSV
            </button>
        </div>
      </div>

      <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-[2rem] shadow-sm border border-earth-200 dark:border-slate-700 overflow-hidden min-h-[400px]">
        {learningTokens.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center justify-center h-full">
            <div className="w-20 h-20 rounded-full bg-earth-50 dark:bg-slate-900 flex items-center justify-center mb-6">
                <Icons.Brain className="w-10 h-10 text-earth-300 dark:text-slate-600" />
            </div>
            <h3 className="text-earth-600 dark:text-slate-300 font-bold text-xl mb-2">No active vocabulary</h3>
            <p className="text-earth-400 dark:text-slate-500 text-base max-w-sm">Read some texts and mark words as "Learning" to fill this list.</p>
          </div>
        ) : (
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                    <tr className="bg-earth-50/50 dark:bg-slate-900/50 border-b border-earth-100 dark:border-slate-700 text-xs uppercase tracking-widest text-earth-500 dark:text-slate-500 font-bold">
                        <th className="px-8 py-6">Word</th>
                        <th className="px-8 py-6">Reading</th>
                        <th className="px-8 py-6">Language</th>
                        <th className="px-8 py-6">Found In</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-earth-100 dark:divide-slate-700">
                    {learningTokens.map((item, idx) => (
                        <tr key={`${item.token.text}-${idx}`} className="hover:bg-earth-50/50 dark:hover:bg-slate-700/50 transition-colors group">
                            <td className="px-8 py-5">
                                <span className="font-bold text-lg text-brand-darkBlue dark:text-slate-200 block">{item.token.text}</span>
                                {item.token.lemma && item.token.lemma !== item.token.text && (
                                    <span className="text-sm text-earth-400 dark:text-slate-500 font-medium">({item.token.lemma})</span>
                                )}
                            </td>
                            <td className="px-8 py-5 text-earth-600 dark:text-slate-400 text-base font-medium">{item.token.reading || '-'}</td>
                            <td className="px-8 py-5">
                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                item.language === 'japanese' ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400' :
                                item.language === 'chinese' ? 'bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400' :
                                item.language === 'french' ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' :
                                'bg-yellow-50 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400'
                                }`}>
                                {item.language}
                                </span>
                            </td>
                            <td className="px-8 py-5 text-earth-400 dark:text-slate-500 text-sm italic max-w-xs truncate group-hover:text-earth-600 dark:group-hover:text-slate-400 transition-colors">
                                {item.contexts.join(', ')}
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
        )}
      </div>
    </div>
  );
};
