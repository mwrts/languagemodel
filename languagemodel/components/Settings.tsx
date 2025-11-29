
import React, { useState, useEffect } from 'react';
import { Icons } from './ui/Icons';
import { AppSettings } from '../types';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Settings: React.FC<SettingsProps> = ({ isOpen, onClose }) => {
  const [orApiKey, setOrApiKey] = useState('');
  const [segModel, setSegModel] = useState('google/gemini-2.5-flash-lite');
  const [transModel, setTransModel] = useState('google/gemini-2.5-flash-lite');

  useEffect(() => {
    if (isOpen) {
      const saved = localStorage.getItem('lm_settings');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setOrApiKey(parsed.openRouterKey || '');
          setSegModel(parsed.segmentationModel || parsed.modelName || 'google/gemini-2.5-flash-lite');
          setTransModel(parsed.translationModel || parsed.modelName || 'google/gemini-2.5-flash-lite');
        } catch (e) {
          console.error("Error parsing settings", e);
        }
      }
    }
  }, [isOpen]);

  const handleSave = () => {
    const settings: AppSettings = {
      openRouterKey: orApiKey,
      segmentationModel: segModel.trim() || 'google/gemini-2.5-flash-lite',
      translationModel: transModel.trim() || 'google/gemini-2.5-flash-lite'
    };
    localStorage.setItem('lm_settings', JSON.stringify(settings));
    onClose();
  };

  const handleClear = () => {
      localStorage.removeItem('lm_settings');
      setOrApiKey('');
      setSegModel('google/gemini-2.5-flash-lite');
      setTransModel('google/gemini-2.5-flash-lite');
      onClose();
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-brand-900/30 dark:bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-earth-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-slideUp">
        <div className="p-4 border-b border-earth-100 dark:border-slate-700 flex justify-between items-center bg-earth-50/50 dark:bg-slate-800">
          <h2 className="text-lg font-bold text-brand-900 dark:text-slate-200 font-serif flex items-center gap-2">
            <Icons.Settings className="w-5 h-5 text-earth-500 dark:text-slate-400" />
            API Settings
          </h2>
          <button onClick={onClose} className="text-earth-400 hover:text-earth-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors">
            <Icons.Close className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          
          <div className="space-y-4">
              <h3 className="text-xs font-bold text-earth-400 dark:text-slate-500 uppercase tracking-wide">LLM Configuration</h3>
              <div>
                <label className="block text-sm font-medium text-earth-600 dark:text-slate-300 mb-1">OpenRouter API Key</label>
                <input
                  type="password"
                  value={orApiKey}
                  onChange={(e) => setOrApiKey(e.target.value)}
                  className="w-full px-3 py-2 border border-earth-200 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white dark:bg-slate-900 text-brand-900 dark:text-slate-200 font-mono text-sm"
                  placeholder="sk-or-..."
                />
                <p className="text-[10px] text-earth-400 dark:text-slate-500 mt-1">Leave blank to use internal Gemini.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="block text-sm font-medium text-earth-600 dark:text-slate-300 mb-1">Segmentation</label>
                    <input
                    type="text"
                    value={segModel}
                    onChange={(e) => setSegModel(e.target.value)}
                    className="w-full px-3 py-2 border border-earth-200 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white dark:bg-slate-900 text-brand-900 dark:text-slate-200 font-mono text-xs"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-earth-600 dark:text-slate-300 mb-1">Translation</label>
                    <input
                    type="text"
                    value={transModel}
                    onChange={(e) => setTransModel(e.target.value)}
                    className="w-full px-3 py-2 border border-earth-200 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-brand-500 outline-none bg-white dark:bg-slate-900 text-brand-900 dark:text-slate-200 font-mono text-xs"
                    />
                </div>
              </div>
          </div>
        </div>

        <div className="p-4 bg-earth-50/30 dark:bg-slate-800/50 border-t border-earth-100 dark:border-slate-700 flex justify-between gap-3">
          <button
            onClick={handleClear}
            className="px-4 py-2 text-xs font-medium text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            Reset
          </button>
          <div className="flex gap-2">
            <button
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-earth-600 hover:text-earth-800 hover:bg-earth-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
                Cancel
            </button>
            <button
                onClick={handleSave}
                className="px-4 py-2 text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 rounded-lg shadow-sm transition-colors"
            >
                Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
