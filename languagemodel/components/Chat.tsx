
import React, { useState, useRef, useEffect } from 'react';
import { Icons } from './ui/Icons';
import { ChatMessage } from '../types';
import { sendChatMessage } from '../services/gemini';
import { parse } from 'marked';

export const Chat: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const saved = localStorage.getItem('lm_chat_history');
        if (saved) {
            try {
                setMessages(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to load chat history", e);
            }
        }
    }, []);

    useEffect(() => {
        localStorage.setItem('lm_chat_history', JSON.stringify(messages));
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMsg: ChatMessage = {
            id: crypto.randomUUID(),
            role: 'user',
            content: input.trim(),
            timestamp: Date.now()
        };

        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        try {
            const responseText = await sendChatMessage(messages, userMsg.content);
            
            const aiMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: responseText,
                timestamp: Date.now()
            };
            setMessages(prev => [...prev, aiMsg]);
        } catch (error) {
            console.error(error);
            const errorMsg: ChatMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: "Sorry, I couldn't process that request. Please check your connection or settings.",
                timestamp: Date.now()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setIsLoading(false);
        }
    };

    const clearChat = () => {
        if (window.confirm("Are you sure you want to clear the chat history?")) {
            setMessages([]);
        }
    };

    const renderContent = (content: string) => {
        try {
            const html = parse(content) as string;
            return <div className="prose prose-lg max-w-none text-brand-darkBlue dark:text-slate-200 prose-headings:font-serif prose-headings:font-bold prose-p:leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
        } catch (e) {
            return <div className="whitespace-pre-wrap">{content}</div>;
        }
    };

    return (
        <div className="flex flex-col h-full relative">
            {messages.length > 0 && (
                <div className="absolute top-0 right-0 z-10 p-4">
                    <button 
                        onClick={clearChat}
                        className="p-3 text-earth-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all duration-200 hover:shadow-sm"
                        title="Clear Chat"
                    >
                        <Icons.Trash className="w-5 h-5" />
                    </button>
                </div>
            )}

            <div className="flex-1 overflow-y-auto p-6 lg:p-10 space-y-8 scroll-smooth">
                {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center animate-fadeInUp pb-20">
                        <div className="w-28 h-28 rounded-[2rem] bg-white dark:bg-slate-800 border border-earth-100 dark:border-slate-700 flex items-center justify-center mb-8 shadow-sm text-brand-500/50">
                             <Icons.Chat className="w-12 h-12" />
                        </div>
                        <h2 className="font-serif text-3xl md:text-4xl font-bold text-brand-darkBlue dark:text-slate-200 mb-3">Start a conversation</h2>
                        <p className="text-earth-500 dark:text-slate-400 font-sans text-lg">Ask about grammar, meanings, or anything else!</p>
                    </div>
                ) : (
                    <div className="pt-4 pb-4">
                        {messages.map((msg) => (
                            <div 
                                key={msg.id} 
                                className={`flex w-full mb-8 ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                            >
                                <div 
                                    className={`
                                        max-w-[85%] lg:max-w-[75%] rounded-[1.5rem] px-8 py-5 shadow-sm text-lg leading-relaxed
                                        ${msg.role === 'user' 
                                            ? 'bg-brand-500 text-white rounded-tr-sm shadow-brand-500/10' 
                                            : 'bg-white dark:bg-slate-800 text-brand-darkBlue dark:text-slate-200 border border-earth-100 dark:border-slate-700 rounded-tl-sm shadow-earth-900/5 dark:shadow-black/20'
                                        }
                                    `}
                                >
                                    {msg.role === 'user' ? (
                                        <p className="whitespace-pre-wrap">{msg.content}</p>
                                    ) : (
                                        renderContent(msg.content)
                                    )}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex justify-start w-full mb-8 animate-fadeIn">
                                <div className="bg-white dark:bg-slate-800 border border-earth-100 dark:border-slate-700 rounded-[1.5rem] rounded-tl-sm px-8 py-6 shadow-sm flex items-center gap-3">
                                    <span className="w-2.5 h-2.5 bg-brand-400 rounded-full animate-bounce"></span>
                                    <span className="w-2.5 h-2.5 bg-brand-400 rounded-full animate-bounce delay-75"></span>
                                    <span className="w-2.5 h-2.5 bg-brand-400 rounded-full animate-bounce delay-150"></span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            <div className="p-6 pb-8 lg:px-10">
                <form onSubmit={handleSend} className="relative flex items-end gap-3 max-w-4xl mx-auto">
                    <div className="relative flex-1 bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl shadow-earth-900/5 dark:shadow-black/20 border border-white dark:border-slate-700 hover:border-earth-200 dark:hover:border-slate-600 focus-within:border-brand-300 dark:focus-within:border-brand-500 transition-all duration-300">
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend();
                                }
                            }}
                            placeholder="Type your message..."
                            className="w-full pl-8 pr-16 py-5 bg-transparent outline-none text-brand-darkBlue dark:text-slate-200 resize-none max-h-40 min-h-[64px] rounded-[2rem] placeholder:text-earth-300 dark:placeholder:text-slate-600 text-lg"
                            rows={1}
                        />
                        <button
                            type="submit"
                            disabled={!input.trim() || isLoading}
                            className="absolute right-3 bottom-3 p-3 bg-brand-500 text-white rounded-2xl hover:bg-brand-600 disabled:opacity-0 disabled:scale-90 shadow-lg shadow-brand-500/20 transition-all duration-300 hover:scale-105"
                        >
                            {isLoading ? <Icons.Loader className="w-5 h-5 animate-spin" /> : <Icons.Send className="w-5 h-5" />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
