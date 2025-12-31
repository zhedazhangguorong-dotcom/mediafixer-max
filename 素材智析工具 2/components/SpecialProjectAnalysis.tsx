
import React, { useMemo } from 'react';
import { ParsedRow } from '../types';
import { Target, PieChart, CreditCard, FileSpreadsheet, Download } from 'lucide-react';
import * as XLSX from 'xlsx';

interface SpecialProjectAnalysisProps {
  data: ParsedRow[];
}

interface DisplayRow extends ParsedRow {
  projectSection: string;
  projectContent: string;
  projectRowSpan: number;
  sectionCount: number;
  sectionCountRatio: number;
  sectionAvgCost: number;
}

interface ProjectSummary {
  name: string;
  totalCost: number;
  gmv: number;
  roi: number;
  count: number;
  costRatio: number;
  avgCostPerItem: number;
}

export const SpecialProjectAnalysis: React.FC<SpecialProjectAnalysisProps> = ({ data }) => {
  const formatMoney = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;
  const formatMoneyCompact = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 0 })}`;
  const formatPercent = (val: number) => `${(val || 0).toFixed(2)}%`;

  const totalAllCost = useMemo(() => data.reduce((s, r) => s + r.totalCost, 0), [data]);

  const { displayRows, projectSummaries } = useMemo(() => {
    const projectMap: Record<string, ParsedRow[]> = {};
    let totalSpecialItems = 0;

    data.forEach(row => {
      const parts = row.original.split('-');
      const projectPart = parts[1] || '';
      if (!projectPart.includes('测')) return;
      
      totalSpecialItems++;
      const subParts = projectPart.split('+').map(s => s.trim());
      const section = subParts[0] || '未分类';
      if (!projectMap[section]) projectMap[section] = [];
      projectMap[section].push(row);
    });

    const summaries: ProjectSummary[] = [];
    const flatRows: DisplayRow[] = [];
    Object.entries(projectMap)
      .sort((a, b) => b[1].reduce((s, r) => s + r.totalCost, 0) - a[1].reduce((s, r) => s + r.totalCost, 0))
      .forEach(([name, items]) => {
        const cost = items.reduce((s, r) => s + r.totalCost, 0);
        const gmv = items.reduce((s, r) => s + r.gmv, 0);
        const count = items.length;
        
        const summaryItem = {
          name, totalCost: cost, gmv, roi: cost > 0 ? gmv / cost : 0, count,
          costRatio: totalAllCost > 0 ? (cost / totalAllCost) * 100 : 0,
          avgCostPerItem: count > 0 ? cost / count : 0
        };
        summaries.push(summaryItem);

        items.sort((a, b) => b.totalCost - a.totalCost).forEach((item, i) => {
          const subParts = (item.original.split('-')[1] || '').split('+').map(s => s.trim());
          flatRows.push({
            ...item, 
            projectSection: name, 
            projectContent: subParts[1] || '-',
            projectRowSpan: i === 0 ? items.length : 0,
            sectionCount: count,
            sectionCountRatio: totalSpecialItems > 0 ? count / totalSpecialItems : 0,
            sectionAvgCost: summaryItem.avgCostPerItem
          });
        });
      });
    return { displayRows: flatRows, projectSummaries: summaries };
  }, [data, totalAllCost]);

  const handleExport = () => {
    const headers = ['日期', '专项板块', '专项内容', '素材ID', '消耗', '消耗占比', 'ROI', '成交', '条数', '条数占比', '条均消耗'];
    const rows = displayRows.map(row => [
        row.date,
        row.projectSection,
        row.projectContent,
        row.materialId,
        row.totalCost,
        formatPercent(totalAllCost > 0 ? (row.totalCost / totalAllCost) * 100 : 0),
        parseFloat(row.roi.toFixed(2)),
        row.gmv,
        row.sectionCount,
        formatPercent(row.sectionCountRatio * 100),
        row.sectionAvgCost
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

    // Apply merges
    const merges: XLSX.Range[] = [];
    displayRows.forEach((row, index) => {
        if (row.projectRowSpan > 1) {
            const startRow = index + 1; // +1 for header
            const endRow = startRow + row.projectRowSpan - 1;
            
            // 1: 专项板块
            merges.push({ s: { r: startRow, c: 1 }, e: { r: endRow, c: 1 } });
            // 8: 条数
            merges.push({ s: { r: startRow, c: 8 }, e: { r: endRow, c: 8 } });
            // 9: 条数占比
            merges.push({ s: { r: startRow, c: 9 }, e: { r: endRow, c: 9 } });
            // 10: 条均消耗
            merges.push({ s: { r: startRow, c: 10 }, e: { r: endRow, c: 10 } });
        }
    });

    if (merges.length > 0) {
        ws['!merges'] = merges;
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "专项拆解明细");
    const dateStr = new Date().toLocaleDateString().replace(/\//g, '-');
    XLSX.writeFile(wb, `专项拆解明细_${dateStr}.xlsx`);
  };

  const Th = ({ label, className = "", dark = false }: { label: string, className?: string, dark?: boolean }) => (
    <th className={`sticky top-0 z-20 px-4 py-5 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200 whitespace-nowrap align-middle ${dark ? 'bg-blue-50 text-blue-900' : 'bg-slate-50 text-slate-500'} ${className}`}>
      {label}
    </th>
  );

  if (!projectSummaries.length) return <div className="p-20 text-center text-slate-400 font-bold">未检测到专项素材（标题含“测”）</div>;

  return (
    <div className="flex flex-col h-full gap-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projectSummaries.map(s => (
          <div key={s.name} className="bg-white rounded-[2rem] border-l-[6px] border-l-blue-600 border border-slate-200 p-6 shadow-sm hover:shadow-xl transition-all">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl"><Target size={20} /></div>
              <h3 className="font-black text-slate-800 text-lg truncate">{s.name}</h3>
            </div>
            <div className="flex justify-between py-4 border-y border-slate-50 font-mono">
              <div className="flex flex-col items-start"><span className="text-[10px] text-slate-400 uppercase font-black">消耗</span><span className="text-xl font-black">{formatMoneyCompact(s.totalCost)}</span></div>
              <div className="flex flex-col items-center"><span className="text-[10px] text-slate-400 uppercase font-black">ROI</span><span className="text-xl font-black text-emerald-600">{s.roi.toFixed(2)}</span></div>
              <div className="flex flex-col items-end"><span className="text-[10px] text-slate-400 uppercase font-black">条数</span><span className="text-xl font-black">{s.count}</span></div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-100">
                <PieChart size={14} className="text-blue-500" />
                <div className="flex flex-col">
                    <span className="text-[8px] text-slate-400 uppercase font-bold">消耗占比</span>
                    <span className="text-[10px] font-black text-blue-700">{formatPercent(s.costRatio)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-100">
                <CreditCard size={14} className="text-indigo-500" />
                <div className="flex flex-col">
                    <span className="text-[8px] text-slate-400 uppercase font-bold">条均消耗</span>
                    <span className="text-[10px] font-black text-slate-700">{formatMoneyCompact(s.avgCostPerItem)}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <div className="p-6 border-b flex justify-between items-center bg-white sticky top-0 z-30">
          <div className="flex items-center gap-3"><FileSpreadsheet className="text-blue-600" /><h3 className="font-black text-slate-800 text-lg">专项拆解明细表</h3></div>
          <button 
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-xl font-bold text-xs transition-colors"
          >
            <Download size={14} /> 导出表格
          </button>
        </div>
        <div className="overflow-auto custom-scrollbar">
          <table className="w-full text-center text-xs border-collapse">
            <thead>
              <tr className="divide-x divide-slate-100">
                <Th label="日期" />
                <Th label="专项板块" className="w-[120px] bg-slate-100/50 text-slate-800" />
                <Th label="专项内容" className="w-[150px]" />
                <Th label="素材ID" />
                <Th dark label="消耗" className="w-[100px]" />
                <Th dark label="消耗占比" className="w-[90px]" />
                <Th dark label="ROI" className="w-[80px]" />
                <Th dark label="成交" className="w-[100px]" />
                <Th dark label="条数" className="w-[80px] bg-slate-100/50 text-slate-800" />
                <Th dark label="条数占比" className="w-[90px] bg-slate-100/50 text-slate-800" />
                <Th dark label="条均消耗" className="w-[100px] bg-slate-100/50 text-slate-800" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayRows.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50 transition-colors divide-x divide-slate-50">
                  <td className="py-4 font-mono text-slate-400 px-3">{r.date}</td>
                  
                  {r.projectRowSpan !== 0 && (
                    <td rowSpan={r.projectRowSpan} className="font-black text-slate-800 bg-white border-r-2 border-slate-200 align-middle px-3 text-center">
                      {r.projectSection}
                    </td>
                  )}

                  <td className="py-4 font-bold text-slate-700 truncate px-2">{r.projectContent}</td>
                  <td className="py-4 font-mono text-slate-300 select-all truncate px-2">{r.materialId}</td>
                  
                  <td className="py-4 font-mono font-black text-slate-900 bg-blue-50/5">{formatMoney(r.totalCost)}</td>
                  <td className="py-4 font-mono bg-blue-50/5 text-blue-600 font-bold">{formatPercent(totalAllCost > 0 ? (r.totalCost / totalAllCost) * 100 : 0)}</td>
                  <td className={`py-4 font-mono font-bold bg-blue-50/5 ${r.roi > 1.2 ? 'text-emerald-600' : 'text-slate-500'}`}>{r.roi.toFixed(2)}</td>
                  <td className="py-4 font-mono font-bold text-slate-800 bg-blue-50/5">{formatMoney(r.gmv)}</td>

                  {r.projectRowSpan !== 0 && (
                      <>
                        <td rowSpan={r.projectRowSpan} className="font-mono text-slate-700 bg-white align-middle px-3 border-l-2 border-slate-100 font-bold">{r.sectionCount}</td>
                        <td rowSpan={r.projectRowSpan} className="font-mono text-slate-500 bg-white align-middle px-3">{formatPercent(r.sectionCountRatio * 100)}</td>
                        <td rowSpan={r.projectRowSpan} className="font-mono text-slate-700 bg-white align-middle px-3 font-bold">{formatMoneyCompact(r.sectionAvgCost)}</td>
                      </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
