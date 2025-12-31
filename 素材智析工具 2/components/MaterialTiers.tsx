
import React, { useMemo, useState, useRef } from 'react';
import { ParsedRow } from '../types';
import { Award, Zap, Sprout, TrendingUp, Coins, ChevronDown, CircleOff, Download, PieChart, CreditCard, ShoppingBag, Wallet } from 'lucide-react';
import * as XLSX from 'xlsx';

interface MaterialTiersProps {
  data: ParsedRow[];
}

type TierType = 'tier1' | 'tier2' | 'tier3' | 'potential' | 'new' | 'zero';

interface TierConfig {
  id: TierType;
  title: string;
  desc: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  borderColor: string;
  match: (row: ParsedRow) => boolean;
}

const Th = ({ label, className = "", dark = false }: { label: string, className?: string, dark?: boolean }) => (
  <th className={`px-4 py-4 whitespace-nowrap ${dark ? 'bg-blue-50 text-blue-900' : 'bg-slate-50 text-slate-500'} font-bold uppercase tracking-wider text-[10px] border-b border-slate-100 align-middle ${className}`}>
      {label}
  </th>
);

export const MaterialTiers: React.FC<MaterialTiersProps> = ({ data }) => {
  const [expandedTiers, setExpandedTiers] = useState<Record<string, boolean>>({
    tier1: true, tier2: true, tier3: true, potential: true, new: true, zero: false
  });

  const tierRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const formatMoney = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 0 })}`;
  const formatMoneyFull = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;
  const formatPercent = (val: number) => `${(val || 0).toFixed(2)}%`;

  const totalAllCost = useMemo(() => data.reduce((s, r) => s + r.totalCost, 0), [data]);

  const summary = useMemo(() => {
    let cost = 0, gmv = 0;
    data.forEach(r => { cost += r.totalCost; gmv += r.gmv; });
    return { cost, gmv, roi: cost > 0 ? gmv / cost : 0 };
  }, [data]);

  const tiers: TierConfig[] = [
    { id: 'tier1', title: '第一梯队', desc: '消耗 > 30,000', icon: Award, color: 'text-amber-600', bgColor: 'bg-amber-50', borderColor: 'border-amber-200', match: (r) => r.totalCost > 30000 },
    { id: 'tier2', title: '第二梯队', desc: '10,000-30,000', icon: TrendingUp, color: 'text-slate-600', bgColor: 'bg-slate-100', borderColor: 'border-slate-300', match: (r) => r.totalCost > 10000 && r.totalCost <= 30000 },
    { id: 'tier3', title: '第三梯队', desc: '5,000-10,000', icon: Coins, color: 'text-orange-600', bgColor: 'bg-orange-50', borderColor: 'border-orange-200', match: (r) => r.totalCost > 5000 && r.totalCost <= 10000 },
    { id: 'potential', title: '潜力素材', desc: '消耗>1,000 且 ROI>2', icon: Zap, color: 'text-purple-600', bgColor: 'bg-purple-50', borderColor: 'border-purple-200', match: (r) => r.totalCost > 1000 && r.totalCost <= 5000 && r.roi > 2 },
    { id: 'new', title: '优质新素材', desc: '消耗<1,000 且 ROI>2.2', icon: Sprout, color: 'text-emerald-600', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200', match: (r) => r.totalCost > 0 && r.totalCost <= 1000 && r.roi > 2.2 },
    { id: 'zero', title: '零消耗素材', desc: '消耗 = 0', icon: CircleOff, color: 'text-slate-400', bgColor: 'bg-slate-50', borderColor: 'border-slate-200', match: (r) => r.totalCost === 0 }
  ];

  const groupedData = useMemo(() => {
    const groups: Record<string, ParsedRow[]> = { tier1: [], tier2: [], tier3: [], potential: [], new: [], zero: [] };
    data.forEach(row => {
        const matched = tiers.find(t => t.match(row));
        if (matched) groups[matched.id].push(row);
    });
    Object.keys(groups).forEach(k => groups[k].sort((a, b) => b.totalCost - a.totalCost));
    return groups;
  }, [data]);

  const toggleTier = (id: string) => {
    setExpandedTiers(prev => {
        const next = { ...prev, [id]: !prev[id] };
        if (next[id]) setTimeout(() => tierRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
        return next;
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-20 h-full overflow-y-auto custom-scrollbar px-1 relative">
      {/* Sticky Metrics Header */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm -mx-1 px-4 py-3 flex flex-wrap items-center justify-between gap-4">
         <div className="flex items-center gap-4 md:gap-8">
             <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg shadow-sm"><Wallet size={16}/></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">消耗总额</p><p className="font-mono font-black text-slate-800 text-lg leading-none">{formatMoney(summary.cost)}</p></div>
             </div>
             <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-lg shadow-sm ${summary.roi > 1.2 ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'}`}><TrendingUp size={16}/></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">ROI</p><p className={`font-mono font-black text-lg leading-none ${summary.roi > 1.2 ? 'text-emerald-600' : 'text-orange-600'}`}>{summary.roi.toFixed(2)}</p></div>
             </div>
             <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shadow-sm"><ShoppingBag size={16}/></div>
                <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">成交金额</p><p className="font-mono font-black text-slate-800 text-lg leading-none">{formatMoney(summary.gmv)}</p></div>
             </div>
         </div>
         <div className="hidden md:block text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-50 px-3 py-1 rounded-full border border-slate-100">
             当前梯队汇总数据
         </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 py-2">
        {tiers.map(tier => {
            const rows = groupedData[tier.id];
            if (rows.length === 0 && tier.id === 'zero') return null;
            const cost = rows.reduce((s, r) => s + r.totalCost, 0);
            const gmv = rows.reduce((s, r) => s + r.gmv, 0);
            const isExp = expandedTiers[tier.id];
            return (
                <div key={tier.id} onClick={() => toggleTier(tier.id)} className={`p-4 rounded-2xl border ${isExp ? 'ring-2 ring-blue-500/20 shadow-lg' : 'shadow-sm'} ${tier.borderColor} ${tier.bgColor} cursor-pointer transition-all hover:shadow-md flex flex-col justify-between min-h-[170px] group`}>
                    <div className="flex items-center gap-2">
                        <tier.icon size={14} className={tier.color} />
                        <h3 className={`font-black text-[9px] ${tier.color} truncate uppercase tracking-widest`}>{tier.title}</h3>
                    </div>
                    <div className="text-2xl font-black text-slate-800 font-mono my-2">{rows.length} <span className="text-[10px] font-sans text-slate-400">条</span></div>
                    <div className="space-y-1 border-t border-black/5 pt-2">
                        <div className="flex justify-between text-[9px] font-bold text-slate-500">
                           <span className="flex items-center gap-1 opacity-60"><ShoppingBag size={10} /> 成交</span>
                           <span className="text-slate-700">{formatMoney(gmv)}</span>
                        </div>
                        <div className="flex justify-between text-[9px] font-bold text-slate-500">
                           <span className="flex items-center gap-1 opacity-60"><CreditCard size={10} /> 条均</span>
                           <span className="text-slate-700">{formatMoney(rows.length > 0 ? cost / rows.length : 0)}</span>
                        </div>
                        <div className="flex justify-between text-[9px] font-bold text-slate-500">
                           <span className="flex items-center gap-1 opacity-60"><PieChart size={10} /> 占比</span>
                           <span className="text-blue-600 font-black">{formatPercent(totalAllCost > 0 ? (cost / totalAllCost) * 100 : 0)}</span>
                        </div>
                    </div>
                </div>
            );
        })}
      </div>

      <div className="flex flex-col gap-10">
        {tiers.map(tier => {
            const rows = groupedData[tier.id];
            if (rows.length === 0 && tier.id === 'zero') return null;
            const isExp = expandedTiers[tier.id];
            return (
                <div key={tier.id} ref={el => { tierRefs.current[tier.id] = el; }} className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden scroll-mt-44 transition-all">
                    <div className="p-6 flex items-center justify-between cursor-pointer hover:bg-slate-50 border-b border-slate-100" onClick={() => toggleTier(tier.id)}>
                        <div className="flex items-center gap-5">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${tier.bgColor} ${tier.color} border ${tier.borderColor}`}><tier.icon size={24}/></div>
                            <div>
                                <h3 className="font-black text-slate-800 text-xl">{tier.title} <span className="text-[10px] text-slate-400 bg-slate-100 px-3 py-1 rounded-full">{tier.desc}</span></h3>
                            </div>
                        </div>
                        <div className={`transition-transform duration-300 ${isExp ? 'rotate-180' : ''}`}><ChevronDown className="text-slate-300"/></div>
                    </div>
                    {isExp && (
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-[11px] text-center">
                                <thead>
                                    <tr>
                                        <Th label="日期" /><Th label="标题" className="text-left w-[200px]" /><Th label="素材ID" /><Th label="人物" />
                                        <Th label="消耗" dark /><Th label="ROI" dark /><Th label="成交金额" dark /><Th label="消耗占比" dark />
                                        <Th label="CPC" dark /><Th label="CPM" dark /><Th label="3s率" dark /><Th label="完播率" dark />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {rows.map(r => (
                                        <tr key={r.id} className="hover:bg-blue-50/20 transition-colors">
                                            <td className="py-4 font-mono text-slate-400 px-4">{r.date}</td>
                                            <td className="py-4 font-black text-slate-700 text-left px-4 truncate max-w-[200px]">{r.title}</td>
                                            <td className="py-4 font-mono text-slate-300 px-4">{r.materialId}</td>
                                            <td className="py-4"><span className="bg-slate-50 px-2 py-0.5 rounded text-[10px] font-bold text-slate-500">{r.person}</span></td>
                                            <td className="py-4 font-mono font-black text-slate-900 bg-blue-50/10 px-4">{formatMoneyFull(r.totalCost)}</td>
                                            <td className={`py-4 font-mono font-bold bg-blue-50/10 px-4 ${r.roi > 1.2 ? 'text-emerald-600' : 'text-slate-500'}`}>{r.roi.toFixed(2)}</td>
                                            <td className="py-4 font-mono font-bold text-slate-800 bg-blue-50/10 px-4">{formatMoneyFull(r.gmv)}</td>
                                            <td className="py-4 font-mono text-blue-600 bg-blue-50/10 px-4 font-black">{formatPercent(totalAllCost > 0 ? (r.totalCost / totalAllCost) * 100 : 0)}</td>
                                            <td className="py-4 font-mono text-slate-500 bg-blue-50/10 px-4">{r.cpc.toFixed(2)}</td>
                                            <td className="py-4 font-mono text-slate-500 bg-blue-50/10 px-4">{r.cpm.toFixed(2)}</td>
                                            <td className="py-4 font-mono text-slate-400 bg-blue-50/10 px-4 font-bold">{formatPercent(r.rate3s)}</td>
                                            <td className="py-4 font-mono text-slate-400 bg-blue-50/10 px-4 font-bold">{formatPercent(r.rateComplete)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            );
        })}
      </div>
    </div>
  );
};
