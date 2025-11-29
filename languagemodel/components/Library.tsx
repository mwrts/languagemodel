
import React, { useState, useEffect } from 'react';
import { Doc, Language } from '../types';
import { Icons } from './ui/Icons';
import { segmentText } from '../services/gemini';

interface LibraryProps {
  docs: Doc[];
  onOpenDoc: (doc: Doc) => void;
  onCreateDoc: (doc: Doc) => void;
  onDeleteDoc: (id: string) => void;
}

export const Library: React.FC<LibraryProps> = ({ docs, onOpenDoc, onCreateDoc, onDeleteDoc }) => {
  const [isCreating, setIsCreating] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  // Form State
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState<Language>('spanish');
  const [content, setContent] = useState('');

  // Auto-clear delete confirmation after 3 seconds
  useEffect(() => {
    if (deleteConfirmId) {
        const timer = setTimeout(() => {
            setDeleteConfirmId(null);
        }, 3000);
        return () => clearTimeout(timer);
    }
  }, [deleteConfirmId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content) return;

    setIsProcessing(true);
    try {
      const tokens = await segmentText(content, language);
      
      const newDoc: Doc = {
        id: crypto.randomUUID(),
        title,
        language,
        content: tokens,
        rawText: content,
        createdAt: Date.now(),
        lastModified: Date.now()
      };

      onCreateDoc(newDoc);
      setIsCreating(false);
      resetForm();
    } catch (error) {
      console.error("Failed to process text", error);
      alert("Something went wrong while processing the text with AI. Please check your API Key and try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const resetForm = () => {
    setTitle('');
    setContent('');
    setLanguage('spanish');
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (deleteConfirmId === id) {
        onDeleteDoc(id);
        setDeleteConfirmId(null);
    } else {
        setDeleteConfirmId(id);
    }
  };

  if (isCreating) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl shadow-earth-900/5 dark:shadow-black/20 border border-white dark:border-slate-700 p-10 md:p-12 max-w-3xl mx-auto animate-fadeInUp relative overflow-hidden mt-8">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="font-serif text-3xl font-bold text-brand-darkBlue dark:text-slate-200 mb-2">New Study Material</h2>
            <p className="text-brand-darkBlue/50 dark:text-slate-400 font-sans">Paste a text to start learning</p>
          </div>
          <button onClick={() => setIsCreating(false)} className="text-earth-400 dark:text-slate-500 hover:text-earth-600 dark:hover:text-slate-300 transition-all p-3 hover:bg-earth-50 dark:hover:bg-slate-700 rounded-full hover:rotate-90 duration-300">
            <Icons.Plus className="w-8 h-8 rotate-45" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          <div>
            <label className="block text-sm font-bold text-brand-darkBlue dark:text-slate-200 mb-3 font-serif tracking-wide">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-6 py-5 bg-earth-50/50 dark:bg-slate-900 border border-transparent hover:border-earth-200 dark:hover:border-slate-600 focus:border-brand-500 dark:focus:border-brand-500 rounded-2xl outline-none transition-all duration-200 text-lg text-brand-darkBlue dark:text-slate-200 placeholder:text-earth-300 dark:placeholder:text-slate-600 font-sans shadow-sm"
              placeholder="e.g. Daily News Article"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-brand-darkBlue dark:text-slate-200 mb-3 font-serif tracking-wide">Language</label>
            <div className="relative group">
                <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="w-full px-6 py-5 bg-earth-50/50 dark:bg-slate-900 border border-transparent hover:border-earth-200 dark:hover:border-slate-600 focus:border-brand-500 dark:focus:border-brand-500 rounded-2xl outline-none appearance-none text-lg text-brand-darkBlue dark:text-slate-200 font-sans shadow-sm cursor-pointer transition-all duration-200"
                >
                <option value="spanish">Spanish</option>
                <option value="french">French</option>
                <option value="japanese">Japanese</option>
                <option value="chinese">Chinese</option>
                </select>
                <Icons.Back className="w-5 h-5 absolute right-6 top-1/2 -translate-y-1/2 -rotate-90 text-earth-400 dark:text-slate-500 pointer-events-none group-hover:text-brand-500 transition-colors" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-brand-darkBlue dark:text-slate-200 mb-3 font-serif tracking-wide">Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-6 py-5 bg-earth-50/50 dark:bg-slate-900 border border-transparent hover:border-earth-200 dark:hover:border-slate-600 focus:border-brand-500 dark:focus:border-brand-500 rounded-2xl outline-none h-64 resize-none text-lg text-brand-darkBlue dark:text-slate-200 placeholder:text-earth-300 dark:placeholder:text-slate-600 font-sans leading-relaxed shadow-sm transition-all duration-200"
              placeholder="Paste your text here..."
              required
            />
          </div>

          <div className="flex gap-6 pt-6 border-t border-earth-50 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="flex-1 py-4 border-2 border-earth-100 dark:border-slate-700 text-earth-500 dark:text-slate-400 font-bold rounded-2xl hover:bg-earth-50 dark:hover:bg-slate-800 hover:text-earth-700 dark:hover:text-slate-200 hover:border-earth-200 dark:hover:border-slate-600 transition-all duration-200 font-sans text-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="flex-1 py-4 bg-brand-500 text-white font-bold rounded-2xl hover:bg-brand-600 disabled:opacity-70 flex justify-center items-center gap-3 transition-all duration-300 shadow-xl shadow-brand-500/20 hover:shadow-brand-500/30 hover:-translate-y-1 font-sans text-lg"
            >
              {isProcessing ? (
                <>
                  <Icons.Loader className="w-6 h-6 animate-spin" />
                  Processing...
                </>
              ) : (
                'Create Document'
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-12 animate-fadeInUp">
      {/* Action Bar & Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 border-b border-earth-200/50 dark:border-slate-700/50 pb-8">
        <div>
            <h1 className="font-serif text-3xl md:text-4xl font-bold text-brand-darkBlue dark:text-slate-200 tracking-tight mb-3">My Library</h1>
            <p className="text-brand-darkBlue/50 dark:text-slate-400 font-medium font-sans text-lg">Manage your texts and study materials</p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
            <button
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-3 px-8 py-4 bg-brand-500 text-white rounded-2xl hover:bg-brand-600 shadow-xl shadow-brand-500/10 transition-all duration-300 hover:-translate-y-1 font-bold tracking-wide text-base font-sans shrink-0"
            >
            <Icons.Plus className="w-5 h-5" />
            <span className="hidden sm:inline">New Text</span>
            </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
        {docs.length === 0 ? (
          <div className="col-span-full py-32 text-center bg-white/50 dark:bg-slate-800/50 rounded-3xl border border-dashed border-earth-200 dark:border-slate-700">
            <div className="w-28 h-28 rounded-[2rem] bg-white dark:bg-slate-900 border border-earth-100 dark:border-slate-700 flex items-center justify-center mx-auto mb-8 shadow-sm">
                 <Icons.Book className="w-12 h-12 text-brand-darkBlue/20 dark:text-slate-600" />
            </div>
            <h3 className="font-serif text-3xl font-bold text-brand-darkBlue dark:text-slate-200 mb-4">Your library is empty</h3>
            <p className="text-brand-darkBlue/50 dark:text-slate-400 max-w-md mx-auto font-sans leading-relaxed text-lg">Create a new file to start generating interactive study materials.</p>
          </div>
        ) : (
          docs.map((doc) => (
            <div
              key={doc.id}
              onClick={() => onOpenDoc(doc)}
              className="group bg-white dark:bg-slate-800 rounded-[2rem] p-8 shadow-sm hover:shadow-2xl hover:shadow-brand-darkBlue/5 dark:hover:shadow-black/30 transition-all duration-300 cursor-pointer flex flex-col border border-transparent hover:border-earth-100 dark:hover:border-slate-600 relative min-h-[240px] hover:-translate-y-1"
            >
               {/* Header Icon + Delete */}
               <div className="flex justify-between items-start mb-8">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm transition-transform group-hover:scale-110 duration-300 ${
                       doc.language === 'japanese' ? 'bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400' :
                       doc.language === 'chinese' ? 'bg-orange-50 text-orange-500 dark:bg-orange-900/20 dark:text-orange-400' :
                       doc.language === 'french' ? 'bg-blue-50 text-blue-500 dark:bg-blue-900/20 dark:text-blue-400' :
                       'bg-yellow-50 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400'
                    }`}>
                        <span className="font-serif font-bold text-2xl">{doc.language.charAt(0).toUpperCase()}</span>
                    </div>

                     <button
                        onClick={(e) => handleDelete(e, doc.id)}
                        className={`p-3 rounded-xl transition-all duration-200 ${
                            deleteConfirmId === doc.id 
                                ? 'bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400 opacity-100 scale-100' 
                                : 'text-earth-300 hover:bg-red-50 hover:text-red-500 dark:text-slate-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100'
                        }`}
                        title="Delete"
                    >
                        <Icons.Trash className="w-5 h-5" />
                    </button>
               </div>

               {/* Title & Stats */}
               <div className="flex-1 flex flex-col justify-end">
                   <h3 className="font-serif font-bold text-2xl text-brand-darkBlue dark:text-slate-200 mb-3 truncate pr-2 group-hover:text-brand-500 dark:group-hover:text-brand-400 transition-colors">{doc.title}</h3>
                   <div className="flex items-center gap-6 text-sm text-brand-darkBlue/40 dark:text-slate-500 font-medium pt-4 border-t border-earth-50 dark:border-slate-700">
                        <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
                        <div className="flex items-center gap-2">
                          <Icons.Check className="w-4 h-4" />
                          <span>{Math.round((doc.content.filter(t => t.status === 'learned').length / doc.content.filter(t => t.type === 'word').length) * 100) || 0}%</span>
                        </div>
                   </div>
               </div>
               
               {deleteConfirmId === doc.id && (
                  <div className="absolute inset-0 bg-white/98 dark:bg-slate-800/98 flex flex-col items-center justify-center rounded-[2rem] text-center p-8 animate-fadeIn z-10 border border-red-100 dark:border-red-900/30">
                      <Icons.Trash className="w-10 h-10 text-red-400 mb-4 animate-bounce" />
                      <p className="text-brand-darkBlue dark:text-slate-200 font-bold text-lg mb-2">Delete this text?</p>
                      <span className="text-sm text-brand-darkBlue/50 dark:text-slate-400">Tap trash again to confirm</span>
                  </div>
               )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
