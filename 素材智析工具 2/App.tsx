
import React, { useState, useMemo } from 'react';
import { FileUpload } from './components/FileUpload';
import { DataGrid } from './components/DataGrid';
import { MaterialTiers } from './components/MaterialTiers';
import { SpecialProjectAnalysis } from './components/SpecialProjectAnalysis';
import { AIChat } from './components/AIChat';
import { readExcelFile, processMaterialData, exportToExcel } from './services/excelService';
import { generateStandaloneTool } from './services/toolGenerator';
import { getQuickSummary } from './services/geminiService';
import { ParsedRow, ProcessingStatus } from './types';
import { Download, Loader2, Wallet, TrendingUp, ShoppingBag, BarChart3, FilterX, Layers, ShieldCheck, Zap, RefreshCw, Share2, LayoutGrid, List, Target, Sparkles, X, Settings, Bot } from 'lucide-react';

export default function App() {
  const [data, setData] = useState<ParsedRow[]>([]);
  const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [fileName, setFileName] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'list' | 'tiers' | 'project' | 'chat'>('list');

  // AI Modal & Settings State
  const [showAiModal, setShowAiModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState('');
  
  // Settings Inputs
  const [settingsApiKey, setSettingsApiKey] = useState(localStorage.getItem('gemini_api_key') || '');
  const [settingsBaseUrl, setSettingsBaseUrl] = useState(localStorage.getItem('gemini_base_url') || '');

  // --- HOISTED FILTER STATE ---
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [textFilters, setTextFilters] = useState<Record<string, string>>({});

  const handleFileUpload = async (file: File) => {
    try {
      setStatus(ProcessingStatus.PROCESSING);
      setFileName(file.name);
      
      // Clear previous results & filters
      setFilters({});
      setTextFilters({});
      setActiveTab('list');

      // Artificial delay to show processing state for UX
      await new Promise(resolve => setTimeout(resolve, 800));

      const rawData = await readExcelFile(file);
      const processed = processMaterialData(rawData);
      
      if (processed.length === 0) {
          alert("未在文件中识别到有效数据，请检查文件格式或确保文件包含素材名称列。");
          setStatus(ProcessingStatus.IDLE);
          return;
      }

      setData(processed);
      setStatus(ProcessingStatus.COMPLETED);
    } catch (error) {
      console.error("Error processing file", error);
      setStatus(ProcessingStatus.ERROR);
      alert("文件处理失败，请确保上传的是有效的 Excel 文件。");
    }
  };

  const handleReset = () => {
      setData([]);
      setStatus(ProcessingStatus.IDLE);
      setFileName('');
      setFilters({});
      setTextFilters({});
      setActiveTab('list');
      setAiResult('');
  };

  const handleExport = () => {
    if (filteredData.length === 0) return;
    exportToExcel(filteredData, `清洗结果_${fileName || 'data'}`);
  };

  const handleShareTool = () => {
      const htmlContent = generateStandaloneTool();
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `素材清洗工具_离线版.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
  };

  // Quick Summary (Modal)
  const handleAiSummary = async () => {
    setShowAiModal(true);
    if (aiResult) return; 
    
    setAiLoading(true);
    try {
        const result = await getQuickSummary(filteredData.length > 0 ? filteredData : data);
        setAiResult(result);
    } catch (e) {
        setAiResult("分析失败，请检查网络设置或稍后重试。");
    } finally {
        setAiLoading(false);
    }
  };

  const saveSettings = () => {
      if (settingsApiKey.trim()) localStorage.setItem('gemini_api_key', settingsApiKey.trim());
      else localStorage.removeItem('gemini_api_key');

      if (settingsBaseUrl.trim()) localStorage.setItem('gemini_base_url', settingsBaseUrl.trim());
      else localStorage.removeItem('gemini_base_url');

      setShowSettings(false);
      setAiResult('');
  };

  const handleRowUpdate = (updatedRow: ParsedRow) => {
    setData(prevData => prevData.map(row => 
        row.id === updatedRow.id ? updatedRow : row
    ));
  };

  // --- FILTER LOGIC ---
  const formatPercent = (val: number) => `${val.toFixed(2)}%`;

  const filteredData = useMemo(() => {
    return data.filter(row => {
      // 1. Multi-Select Filters
      const passMultiSelect = Object.entries(filters).every(([key, selectedValues]) => {
        const values = selectedValues as string[];
        if (!values || values.length === 0) return true;
        const rowValue = String(row[key as keyof ParsedRow]);
        return values.includes(rowValue);
      });

      if (!passMultiSelect) return false;

      // 2. Text/Metric Filters
      const passTextFilters = Object.entries(textFilters).every(([key, filterValue]) => {
        if (!filterValue) return true;
        const lowerFilter = String(filterValue).toLowerCase();

        // Metric columns
        if (key === 'totalCost') return row.totalCost.toString().includes(lowerFilter);
        if (key === 'roi') return row.roi.toFixed(2).includes(lowerFilter);
        if (key === 'gmv') return row.gmv.toString().includes(lowerFilter);
        if (key === 'orderCost') return row.orderCost.toString().includes(lowerFilter);
        if (key === 'cpc') return row.cpc.toString().includes(lowerFilter);
        if (key === 'cpm') return row.cpm.toString().includes(lowerFilter);
        if (key === 'rate3s') return formatPercent(row.rate3s).toLowerCase().includes(lowerFilter);
        if (key === 'rateComplete') return formatPercent(row.rateComplete).toLowerCase().includes(lowerFilter);
        
        // String columns
        const val = row[key as keyof ParsedRow];
        return String(val).toLowerCase().includes(lowerFilter);
      });

      return passTextFilters;
    });
  }, [data, filters, textFilters]);

  // --- DASHBOARD STATISTICS (Context Aware) ---
  const dashboardStats = useMemo(() => {
    // If Special Project tab is active, only count items with "测" in the second segment
    const sourceData = activeTab === 'project' 
      ? filteredData.filter(row => {
          const nameParts = row.original.split('-');
          const projectPart = nameParts[1] || ''; 
          return projectPart.includes('测');
        })
      : filteredData;

    let totalCost = 0;
    let totalGmv = 0;
    sourceData.forEach(r => {
        totalCost += r.totalCost;
        totalGmv += r.gmv;
    });
    const avgRoi = totalCost > 0 ? totalGmv / totalCost : 0;
    return { totalCost, totalGmv, avgRoi };
  }, [filteredData, activeTab]);

  const handleFilterChange = (key: string, values: string[]) => {
    setFilters(prev => ({ ...prev, [key]: values }));
  };

  const handleTextFilterChange = (key: string, value: string) => {
    setTextFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearAllFilters = () => {
    setFilters({});
    setTextFilters({});
  };

  const hasFilters = Object.keys(filters).length > 0 || Object.values(textFilters).some(v => v !== '');

  const formatMoneyCompact = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  return (
    <div className="flex flex-col h-full bg-[#f8fafc] font-sans text-slate-800">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 md:px-8 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-blue-600 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-200">
            <Layers className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-slate-800 tracking-tight">千川素材数据清洗工具</h1>
            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium mt-0.5">
                <span className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    <ShieldCheck size={10} /> 纯前端处理 · 数据不上传
                </span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-3 items-center">
            {/* Settings Button */}
            <button 
                onClick={() => setShowSettings(true)}
                className="flex items-center gap-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 px-3 py-2 rounded-lg text-sm font-medium transition-all"
                title="设置 AI Key 和代理地址"
            >
                <Settings size={18} />
            </button>

            {/* Share Tool Button */}
            <button 
                onClick={handleShareTool}
                className="hidden md:flex items-center gap-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 px-3 py-2 rounded-lg text-sm font-medium transition-all mr-2"
                title="生成一个HTML文件，发给同事即可直接使用，无需安装"
            >
                <Share2 size={16} /> 
                <span>生成离线版</span>
            </button>

            {status === ProcessingStatus.COMPLETED && (
                <>
                    <button 
                        onClick={handleReset}
                        className="flex items-center gap-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 px-3 py-2 rounded-lg text-sm font-medium transition-all"
                        title="处理新文件"
                    >
                        <RefreshCw size={16} /> <span className="hidden md:inline">重置</span>
                    </button>
                    <div className="w-px h-6 bg-slate-200 mx-1"></div>
                    <button 
                         onClick={handleAiSummary}
                         className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-purple-200 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                    >
                        <Sparkles size={18} /> 诊断报告
                    </button>
                    <button 
                        onClick={handleExport}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-blue-200 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                    >
                        <Download size={18} /> 导出 Excel
                    </button>
                </>
            )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col p-4 md:p-6 gap-6 relative max-w-[1920px] mx-auto w-full">
        
        {/* Upload State */}
        {status === ProcessingStatus.IDLE && (
          <div className="flex-1 flex flex-col items-center justify-center max-w-4xl mx-auto w-full animate-in fade-in zoom-in duration-500 py-10">
             
             {/* Hero Text */}
             <div className="text-center mb-10 md:mb-16">
                <h2 className="text-4xl md:text-5xl font-extrabold text-slate-800 mb-6 tracking-tight leading-tight">
                    无需人工拆表，<br/>让素材数据<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">一键标准化</span>
                </h2>
                <p className="text-slate-500 text-lg md:text-xl max-w-2xl mx-auto leading-relaxed">
                    专为千川/AD投放优化师设计。上传原始报表，系统自动识别<br/>
                    <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded mx-1 text-base">日期-标题-人物-类型</span> 
                    命名结构，并输出清洗后的标准表。
                </p>
             </div>

             {/* Upload Area */}
             <div className="w-full max-w-xl mx-auto mb-16 relative group">
                 <div className="absolute -inset-1 bg-gradient-to-r from-blue-200 to-indigo-200 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-500"></div>
                 <div className="relative bg-white rounded-xl">
                    <FileUpload onFileUpload={handleFileUpload} />
                 </div>
             </div>

             {/* Features Grid */}
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full px-4">
                <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4 transform rotate-3">
                        <Zap size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">智能分列算法</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        不仅支持标准连字符，还能处理下划线、空格等不规范命名。自动剔除“达人/KOC”等无效列。
                    </p>
                </div>
                
                <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4 transform -rotate-3">
                        <ShieldCheck size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">数据绝对安全</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        基于浏览器本地计算 (Local Processing)，您的Excel文件永远不会上传到我们的服务器。
                    </p>
                </div>

                 <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 transform rotate-3">
                        <Share2 size={24} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">一键生成离线版</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">
                        点击右上角“生成离线版”，即可获得一个独立的HTML工具，发给同事，双击即用，无需安装。
                    </p>
                </div>
             </div>
          </div>
        )}

        {/* Loading State */}
        {status === ProcessingStatus.PROCESSING && (
            <div className="flex-1 flex flex-col items-center justify-center bg-white/50 backdrop-blur-sm z-50">
                <div className="relative mb-8">
                    <div className="w-20 h-20 border-4 border-slate-100 border-t-blue-600 rounded-full animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Loader2 className="w-8 h-8 text-blue-600 animate-pulse" />
                    </div>
                </div>
                <h3 className="text-2xl font-bold text-slate-800 mb-2">正在清洗数据...</h3>
                <p className="text-slate-500">AI 规则引擎正在识别字段结构并计算指标</p>
            </div>
        )}

        {/* Results State */}
        {status === ProcessingStatus.COMPLETED && (
            <>
                {/* 1. Dashboard Statistics & Tab Switcher */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 flex-shrink-0">
                    
                    {/* Stats Cards - Context Aware */}
                    <div className="md:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white rounded-[1.5rem] p-5 md:p-6 border border-slate-100 shadow-sm flex items-center gap-4 relative overflow-hidden min-w-0 group hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0 z-10 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                <Wallet size={24} />
                            </div>
                            <div className="z-10 flex-1 min-w-0">
                                <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider mb-1">
                                    {activeTab === 'project' ? '专项消耗' : '整体消耗'}
                                </p>
                                <h2 className="text-lg md:text-xl lg:text-2xl xl:text-3xl font-black text-slate-800 font-mono tracking-tighter leading-none whitespace-nowrap overflow-hidden">
                                    {formatMoneyCompact(dashboardStats.totalCost)}
                                </h2>
                            </div>
                            <Wallet className="absolute -right-4 -bottom-4 text-slate-50 w-32 h-32 transform -rotate-12 opacity-50 pointer-events-none" />
                        </div>

                        <div className="bg-white rounded-[1.5rem] p-5 md:p-6 border border-slate-100 shadow-sm flex items-center gap-4 relative overflow-hidden min-w-0 group hover:shadow-md transition-shadow">
                            <div className={`w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center flex-shrink-0 z-10 group-hover:text-white transition-colors ${dashboardStats.avgRoi > 1.2 ? 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600' : 'bg-orange-50 text-orange-600 group-hover:bg-orange-600'}`}>
                                <TrendingUp size={24} />
                            </div>
                            <div className="z-10 flex-1 min-w-0">
                                <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider mb-1">
                                    {activeTab === 'project' ? '专项 ROI' : '整体 ROI'}
                                </p>
                                <h2 className={`text-lg md:text-xl lg:text-2xl xl:text-3xl font-black font-mono tracking-tighter leading-none whitespace-nowrap overflow-hidden ${dashboardStats.avgRoi > 1.2 ? 'text-emerald-600' : 'text-orange-600'}`}>
                                    {dashboardStats.avgRoi.toFixed(2)}
                                </h2>
                            </div>
                            <TrendingUp className="absolute -right-4 -bottom-4 text-slate-50 w-32 h-32 transform -rotate-12 opacity-50 pointer-events-none" />
                        </div>

                        <div className="bg-white rounded-[1.5rem] p-5 md:p-6 border border-slate-100 shadow-sm flex items-center gap-4 relative overflow-hidden min-w-0 group hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0 z-10 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                <ShoppingBag size={24} />
                            </div>
                            <div className="z-10 flex-1 min-w-0">
                                <p className="text-slate-400 text-[10px] md:text-xs font-bold uppercase tracking-wider mb-1">
                                    {activeTab === 'project' ? '专项成交 (GMV)' : '成交金额 (GMV)'}
                                </p>
                                <h2 className="text-lg md:text-xl lg:text-2xl xl:text-3xl font-black text-slate-800 font-mono tracking-tighter leading-none whitespace-nowrap overflow-hidden">
                                    {formatMoneyCompact(dashboardStats.totalGmv)}
                                </h2>
                            </div>
                            <ShoppingBag className="absolute -right-4 -bottom-4 text-slate-50 w-32 h-32 transform -rotate-12 opacity-50 pointer-events-none" />
                        </div>
                    </div>

                    {/* View Switcher Panel */}
                    <div className="md:col-span-3 bg-white rounded-[1.5rem] p-2 border border-slate-100 shadow-sm flex flex-row md:flex-col gap-2">
                         <button 
                            onClick={() => setActiveTab('list')}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-sm ${activeTab === 'list' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                         >
                            <List size={16} /> <span>数据清洗</span>
                         </button>
                         <button 
                            onClick={() => setActiveTab('tiers')}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-sm ${activeTab === 'tiers' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                         >
                            <LayoutGrid size={16} /> <span>梯队分析</span>
                         </button>
                         <button 
                            onClick={() => setActiveTab('project')}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-sm ${activeTab === 'project' ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                         >
                            <Target size={16} /> <span>专项素材</span>
                         </button>
                         <button 
                            onClick={() => setActiveTab('chat')}
                            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl transition-all font-bold text-sm ${activeTab === 'chat' ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}
                         >
                            <Bot size={16} /> <span>AI 助手</span>
                         </button>
                    </div>
                </div>

                {/* 2. Content Views */}
                {activeTab === 'list' && (
                    <>
                        <div className="flex flex-col md:flex-row gap-4 items-center justify-between flex-shrink-0 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm animate-in fade-in slide-in-from-bottom-2 duration-300">
                            <div className="flex items-center gap-3 text-sm text-slate-600 font-medium px-2">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                    <BarChart3 size={18} />
                                </div>
                                <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3">
                                    <span>数据预览</span>
                                    <span className="hidden md:inline w-px h-4 bg-slate-200"></span>
                                    <span className="text-slate-400 font-normal">共读取 <strong>{data.length}</strong> 行数据</span>
                                    {filteredData.length !== data.length && <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs">筛选后 {filteredData.length} 行</span>}
                                </div>
                            </div>

                            {hasFilters && (
                                <button 
                                    onClick={clearAllFilters}
                                    className="flex items-center gap-1.5 text-xs text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-4 py-2.5 rounded-xl transition-colors font-bold uppercase tracking-wide ml-auto md:ml-0 shadow-sm"
                                >
                                    <FilterX size={14} /> 清除所有筛选
                                </button>
                            )}
                        </div>

                        <DataGrid 
                            data={filteredData} 
                            allData={data}
                            filters={filters}
                            textFilters={textFilters}
                            onFilterChange={handleFilterChange}
                            onTextFilterChange={handleTextFilterChange}
                            onRowUpdate={handleRowUpdate}
                        />
                    </>
                )}

                {activeTab === 'tiers' && (
                    <div className="flex-1 overflow-auto animate-in fade-in slide-in-from-bottom-2 duration-300 custom-scrollbar">
                        <MaterialTiers data={filteredData} />
                    </div>
                )}

                {activeTab === 'project' && (
                     <div className="flex-1 overflow-auto animate-in fade-in slide-in-from-bottom-2 duration-300 custom-scrollbar">
                        <SpecialProjectAnalysis data={filteredData} />
                    </div>
                )}
                
                {/* AI Chat Integrated as a Persistent View (Hidden when not active to preserve history) */}
                <div className={`${activeTab === 'chat' ? 'flex-1 h-full' : 'hidden'}`}>
                    <AIChat data={filteredData.length > 0 ? filteredData : data} />
                </div>
            </>
        )}

        {/* AI Analysis Modal (Report Mode) */}
        {showAiModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-purple-50 to-indigo-50">
                        <div className="flex items-center gap-2 text-purple-700 font-bold">
                            <Sparkles size={20} />
                            <span>AI 智能账户诊断报告</span>
                        </div>
                        <button onClick={() => setShowAiModal(false)} className="p-2 hover:bg-white rounded-full transition-colors text-slate-400 hover:text-slate-600">
                            <X size={20} />
                        </button>
                    </div>
                    <div className="p-6 overflow-y-auto custom-scrollbar flex-1 relative">
                        {aiLoading ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-4">
                                <Loader2 className="w-10 h-10 text-purple-600 animate-spin" />
                                <p className="text-slate-500 font-medium animate-pulse">正在生成深度诊断报告...</p>
                            </div>
                        ) : (
                            <div className="prose prose-sm md:prose-base max-w-none text-slate-700 leading-relaxed whitespace-pre-line">
                                {aiResult}
                            </div>
                        )}
                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50 text-center text-xs text-slate-400">
                        AI 生成内容仅供参考，请结合实际业务情况决策。
                    </div>
                </div>
            </div>
        )}

        {/* Settings Modal */}
        {showSettings && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
                 <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6">
                    <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><Settings size={20} className="text-slate-500"/> AI 配置</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-1">Google API Key</label>
                            <input 
                                type="password" 
                                value={settingsApiKey} 
                                onChange={e => setSettingsApiKey(e.target.value)}
                                placeholder="sk-..."
                                className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            />
                            <p className="text-xs text-slate-400 mt-1">Key 仅保存在您的浏览器本地缓存中。</p>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-slate-700 mb-1">Base URL (选填)</label>
                            <input 
                                type="text" 
                                value={settingsBaseUrl} 
                                onChange={e => setSettingsBaseUrl(e.target.value)}
                                placeholder="https://generativelanguage.googleapis.com"
                                className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            />
                            <p className="text-xs text-slate-400 mt-1">如果您在受限网络环境，请填写可用的反代地址(例如 Cloudflare Worker 地址)。</p>
                        </div>
                        <div className="flex gap-2 pt-2">
                            <button onClick={saveSettings} className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700">保存配置</button>
                            <button onClick={() => setShowSettings(false)} className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold hover:bg-slate-200">关闭</button>
                        </div>
                    </div>
                 </div>
            </div>
        )}

      </main>
    </div>
  );
}
