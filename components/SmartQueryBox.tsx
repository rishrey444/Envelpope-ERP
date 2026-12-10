import React, { useState } from 'react';
import { Search, Loader2, Bot, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

export const SmartQueryBox = ({ dataContext, placeholder }: { dataContext: any, placeholder: string }) => {
    const [query, setQuery] = useState('');
    const [answer, setAnswer] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleAsk = async () => {
        if (!query.trim()) return;
        setIsLoading(true);
        setAnswer('');
        try {
            const res = await fetch('/api/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: query, dataContext })
            });
            const data = await res.json();
            if (data.answer) {
                setAnswer(data.answer);
            } else {
                setAnswer(`Sorry, I encountered an error answering your question.\n\nDetails: ${data.error || 'Unknown error'}`);
            }
        } catch (err) {
            console.error(err);
            setAnswer('Error connecting to the AI brain.');
        }
        setIsLoading(false);
    };

    return (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-2xl shadow-sm border border-blue-100 mb-8 animate-in fade-in duration-700">
            <h4 className="font-bold text-indigo-900 mb-4 flex items-center gap-2">
                <Sparkles size={20} className="text-indigo-500" /> Ask AI Studio Anything
            </h4>
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400" size={20} />
                    <input 
                        type="text" 
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleAsk()}
                        placeholder={placeholder}
                        className="w-full pl-12 pr-4 py-4 rounded-xl border-2 border-indigo-100 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 outline-none text-lg bg-white shadow-sm transition-all"
                    />
                </div>
                <button 
                    onClick={handleAsk}
                    disabled={isLoading || !query.trim()}
                    className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm flex items-center gap-2"
                >
                    {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Bot size={20} />}
                    Ask
                </button>
            </div>
            
            {answer && (
                <div className="mt-4 p-6 bg-white rounded-xl shadow-sm border border-indigo-100 text-gray-800 animate-in slide-in-from-top-4 duration-500">
                    <div className="markdown-body text-sm md:text-base prose max-w-none">
                        <ReactMarkdown>{answer}</ReactMarkdown>
                    </div>
                </div>
            )}
        </div>
    );
};
