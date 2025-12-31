
import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, Eraser, Loader2, User, Sparkles } from 'lucide-react';
import { ParsedRow, ChatMessage } from '../types';
import { streamChatResponse } from '../services/geminiService';
import { GenerateContentResponse, Content } from '@google/genai';
import ReactMarkdown from 'react-markdown';

interface AIChatProps {
  data: ParsedRow[];
}

export const AIChat: React.FC<AIChatProps> = ({ data }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  // SDK History to maintain context
  const sdkHistory = useRef<Content[]>([]); 
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  
  useEffect(() => { 
      scrollToBottom(); 
  }, [messages]);

  const handleSubmit = async (e?: React.FormEvent, promptOverride?: string) => {
    if (e) e.preventDefault();
    const userMsg = promptOverride || input.trim();
    
    if (!userMsg || isLoading) return;
    if (data.length === 0) {
        setMessages(prev => [...prev, { role: 'model', text: '请先上传 Excel 数据文件，我才能为您分析。', timestamp: Date.now() }]);
        return;
    }

    setInput('');
    setIsLoading(true);
    
    // Optimistic UI update
    setMessages(prev => [...prev, { role: 'user', text: userMsg, timestamp: Date.now() }]);

    try {
        const stream = await streamChatResponse(sdkHistory.current, userMsg, data);
        
        let fullResponse = '';
        setMessages(prev => [...prev, { role: 'model', text: '', timestamp: Date.now() }]); 

        for await (const chunk of stream) {
            const c = chunk as GenerateContentResponse;
            const text = c.text;
            if (text) {
                fullResponse += text;
                setMessages(prev => {
                    const last = prev[prev.length - 1];
                    const others = prev.slice(0, -1);
                    return [...others, { ...last, text: fullResponse }];
                });
            }
        }
        
        // Sync with SDK history
        sdkHistory.current.push({ role: 'user', parts: [{ text: userMsg }] });
        sdkHistory.current.push({ role: 'model', parts: [{ text: fullResponse }] });

    } catch (error: any) {
        let errMsg = "AI 服务繁忙，请稍后重试。";
        if (error.message?.includes('fetch') || error.message?.includes('xhr')) {
            errMsg = "网络连接失败。请检查 API Key 配置或代理设置 (Base URL)。";
        }
        setMessages(prev => [...prev, { role: 'model', text: errMsg, timestamp: Date.now() }]);
    } finally {
        setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
      setMessages([]);
      sdkHistory.current = [];
  };

  const SuggestionCard = ({ text }: { text: string }) => (
      <button 
        onClick={() => handleSubmit(undefined, text)}
        className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all group bg-white shadow-sm"
      >
          <div className="flex items-center gap-2 mb-2 text-slate-800 font-bold group-hover:text-blue-700">
              <Sparkles size={16} className="text-blue-500" />
              <span>{text}</span>
          </div>
      </button>
  );

  return (
    <div className="flex flex-col h-full bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden relative">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-200">
                <Bot size={20} />
            </div>
            <div>
                <h2 className="font-bold text-slate-800 text-lg">AI 全案分析助手</h2>
                <p className="text-xs text-slate-400 font-medium">已连接账户数据 · 具备全组件记忆</p>
            </div>
        </div>
        <button 
            onClick={handleClearHistory}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
            title="清除当前对话记忆"
        >
            <Eraser size={14} /> 清除记忆
        </button>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 bg-[#f8fafc] custom-scrollbar">
        
        {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center opacity-0 animate-in fade-in zoom-in duration-500 delay-100">
                <div className="w-20 h-20 bg-white rounded-3xl shadow-xl flex items-center justify-center mb-8 text-blue-600">
                    <Bot size={40} />
                </div>
                <h3 className="text-2xl font-bold text-slate-800 mb-3">你好！我是你的专属投放顾问</h3>
                <p className="text-slate-500 mb-10 text-center max-w-md leading-relaxed">
                    我已经读取了你的表格数据。我可以帮你分析梯队表现、诊断专项测试结果，或者挖掘高潜素材。
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
                    <SuggestionCard text="分析一下目前账户的第一梯队和潜力素材表现" />
                    <SuggestionCard text="最近的专项测试有哪些？哪个效果最好？" />
                    <SuggestionCard text="帮我诊断一下账户目前存在的主要问题和优化建议" />
                    <SuggestionCard text="列出消耗Top5的素材，并分析它们的爆量原因" />
                </div>
            </div>
        ) : (
            messages.map((msg, idx) => (
                <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.role === 'model' && (
                        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 flex-shrink-0 mt-1">
                            <Bot size={16} />
                        </div>
                    )}
                    <div className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-5 py-4 text-sm shadow-sm leading-relaxed ${
                        msg.role === 'user' 
                        ? 'bg-blue-600 text-white rounded-br-none' 
                        : 'bg-white text-slate-700 border border-slate-100 rounded-tl-none prose prose-sm prose-slate max-w-none'
                    }`}>
                        {msg.role === 'model' ? (
                            <ReactMarkdown 
                                components={{
                                    p: ({node, ...props}) => <p className="mb-2 last:mb-0" {...props} />,
                                    ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                                    ol: ({node, ...props}) => <ol className="list-decimal pl-4 mb-2 space-y-1" {...props} />,
                                    li: ({node, ...props}) => <li className="" {...props} />,
                                    strong: ({node, ...props}) => <span className="font-bold text-slate-900 bg-slate-100 px-1 rounded mx-0.5" {...props} />,
                                    h1: ({node, ...props}) => <h3 className="text-base font-bold text-slate-900 mt-4 mb-2" {...props} />,
                                    h2: ({node, ...props}) => <h4 className="text-sm font-bold text-slate-800 mt-3 mb-2" {...props} />,
                                    h3: ({node, ...props}) => <h5 className="text-sm font-bold text-slate-800 mt-2 mb-1" {...props} />,
                                    blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-indigo-200 pl-3 py-1 my-2 bg-indigo-50/50 rounded-r text-slate-600 italic" {...props} />,
                                }}
                            >
                                {msg.text}
                            </ReactMarkdown>
                        ) : msg.text}
                    </div>
                    {msg.role === 'user' && (
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 flex-shrink-0 mt-1">
                            <User size={16} />
                        </div>
                    )}
                </div>
            ))
        )}
        
        {isLoading && (
            <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 flex-shrink-0">
                    <Bot size={16} />
                </div>
                <div className="bg-white px-5 py-4 rounded-2xl rounded-tl-none border border-slate-100 shadow-sm flex items-center gap-2">
                    <Loader2 className="animate-spin text-indigo-500 w-4 h-4" />
                    <span className="text-xs text-slate-400 font-medium">正在深度思考中...</span>
                </div>
            </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 md:p-6 bg-white border-t border-slate-100">
        <form onSubmit={(e) => handleSubmit(e)} className="relative flex items-center max-w-4xl mx-auto w-full">
          <input 
            type="text" 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            placeholder="输入您的问题，例如：'分析一下转化成本过高的原因'..." 
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-6 pr-14 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all shadow-inner" 
          />
          <button 
            type="submit" 
            disabled={isLoading || !input.trim()} 
            className="absolute right-2 p-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 disabled:shadow-none transition-all"
          >
            <Send size={18} />
          </button>
        </form>
        <p className="text-center text-[10px] text-slate-300 mt-3">
            AI 生成内容仅供参考，请结合实际业务场景进行决策。
        </p>
      </div>
    </div>
  );
};
