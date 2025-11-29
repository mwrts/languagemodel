
import React, { useRef } from 'react';
import { Icons } from './ui/Icons';

interface DataSyncProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DataSync: React.FC<DataSyncProps> = ({ isOpen, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportData = () => {
    try {
        const docs = JSON.parse(localStorage.getItem('lm_docs') || '[]');
        const settings = JSON.parse(localStorage.getItem('lm_settings') || '{}');
        const vocab: Record<string, any> = {};

        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('lm_vocab_')) {
                const val = localStorage.getItem(key);
                if (val) vocab[key] = JSON.parse(val);
            }
        }

        const exportData = {
            version: 1,
            timestamp: Date.now(),
            docs,
            settings,
            vocab
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `languagemodel_backup_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (e) {
        console.error("Export failed", e);
        alert("Failed to export data.");
    }
  };

  const handleImportClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
          try {
              const content = event.target?.result as string;
              const data = JSON.parse(content);

              if (!data.version || !data.docs) {
                  throw new Error("Invalid backup file format");
              }

              if (window.confirm("This will overwrite your current documents and settings. Are you sure?")) {
                  localStorage.setItem('lm_docs', JSON.stringify(data.docs));
                  if (data.settings) {
                      localStorage.setItem('lm_settings', JSON.stringify(data.settings));
                  }
                  if (data.vocab) {
                      Object.keys(data.vocab).forEach(key => {
                          localStorage.setItem(key, JSON.stringify(data.vocab[key]));
                      });
                  }
                  alert("Import successful! The app will now reload.");
                  window.location.reload();
              }
          } catch (e) {
              console.error("Import failed", e);
              alert("Failed to import file. Please make sure it's a valid LanguageModel backup.");
          }
      };
      reader.readAsText(file);
      if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-brand-900/30 dark:bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-earth-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-slideUp">
        <div className="p-6 border-b border-earth-100 dark:border-slate-700 flex justify-between items-center bg-earth-50/50 dark:bg-slate-800">
          <h2 className="text-xl font-bold text-brand-darkBlue dark:text-slate-200 font-serif flex items-center gap-2">
            <Icons.Sync className="w-5 h-5 text-brand-500" />
            Data Sync
          </h2>
          <button onClick={onClose} className="text-earth-400 hover:text-earth-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors">
            <Icons.Close className="w-6 h-6" />
          </button>
        </div>
        
        <div className="p-8 space-y-6">
           <div className="space-y-4">
               <p className="text-sm text-brand-darkBlue/70 dark:text-slate-400 leading-relaxed">
                   Sync your data across devices by exporting a backup file or restoring from one. 
                   This includes all your texts, vocabulary progress, and settings.
               </p>
           </div>

           <div className="grid grid-cols-2 gap-4 pt-2">
               <button
                  onClick={handleExportData}
                  className="flex flex-col items-center justify-center gap-3 p-6 bg-earth-50 dark:bg-slate-700 hover:bg-earth-100 dark:hover:bg-slate-600 rounded-2xl border border-earth-200 dark:border-slate-600 transition-all hover:-translate-y-1"
               >
                   <Icons.Save className="w-8 h-8 text-brand-500 dark:text-slate-200" />
                   <span className="font-bold text-brand-darkBlue dark:text-slate-200">Export</span>
               </button>
               <button
                  onClick={handleImportClick}
                  className="flex flex-col items-center justify-center gap-3 p-6 bg-earth-50 dark:bg-slate-700 hover:bg-earth-100 dark:hover:bg-slate-600 rounded-2xl border border-earth-200 dark:border-slate-600 transition-all hover:-translate-y-1"
               >
                   <Icons.Upload className="w-8 h-8 text-brand-500 dark:text-slate-200" />
                   <span className="font-bold text-brand-darkBlue dark:text-slate-200">Import</span>
               </button>
               <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept=".json" 
                  onChange={handleFileChange}
               />
           </div>
        </div>
      </div>
    </div>
  );
};
