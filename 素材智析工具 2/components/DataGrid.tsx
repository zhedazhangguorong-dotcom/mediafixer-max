
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ParsedRow } from '../types';
import { CheckCircle, XCircle, Check, ChevronDown } from 'lucide-react';

interface DataGridProps {
  data: ParsedRow[];
  allData: ParsedRow[];
  filters: Record<string, string[]>;
  textFilters: Record<string, string>;
  onFilterChange: (key: string, values: string[]) => void;
  onTextFilterChange: (key: string, value: string) => void;
  onRowUpdate: (updatedRow: ParsedRow) => void;
}

const MultiSelectFilter = ({
  label,
  options,
  selectedValues,
  onChange
}: {
  label: string;
  options: string[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const toggleOption = (opt: string) => {
    const next = selectedValues.includes(opt) 
      ? selectedValues.filter(v => v !== opt) 
      : [...selectedValues, opt];
    onChange(next);
  };

  const hasSelection = selectedValues.length > 0;

  return (
    <div className="relative inline-block w-full" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-1 px-2 py-1 text-[10px] font-bold rounded border transition-all ${
          hasSelection ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-slate-200 text-slate-400 hover:border-blue-300'
        }`}
      >
        <span className="truncate uppercase tracking-wider">{label}{hasSelection ? `(${selectedValues.length})` : ''}</span>
        <ChevronDown size={10} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-xl z-50 p-1 max-h-64 overflow-y-auto custom-scrollbar">
          <div className="flex justify-between p-1 border-b border-slate-100 mb-1">
             <button onClick={() => onChange([])} className="text-[10px] text-slate-400 hover:text-blue-600 font-bold">清空</button>
             <button onClick={() => onChange([...options])} className="text-[10px] text-blue-600 font-bold">全选</button>
          </div>
          {options.map(opt => (
            <label key={opt} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 rounded cursor-pointer text-xs">
              <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${selectedValues.includes(opt) ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                {selectedValues.includes(opt) && <Check size={10} className="text-white" />}
              </div>
              <input type="checkbox" checked={selectedValues.includes(opt)} onChange={() => toggleOption(opt)} className="hidden" />
              <span className="truncate">{opt || '未分类'}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

export const DataGrid: React.FC<DataGridProps> = ({ 
  data, 
  allData, 
  filters, 
  textFilters, 
  onFilterChange, 
  onTextFilterChange, 
  onRowUpdate 
}) => {
  const formatMoney = (val: number) => `¥${val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`;
  const formatPercent = (val: number) => `${(val || 0).toFixed(2)}%`;

  const getUnique = (key: keyof ParsedRow): string[] => {
    return Array.from(new Set<string>(allData.map(r => String(r[key] || '')))).sort();
  };

  const summary = useMemo(() => {
    let cost = 0, gmv = 0;
    data.forEach(r => { cost += r.totalCost; gmv += r.gmv; });
    return { cost, gmv, roi: cost > 0 ? gmv / cost : 0 };
  }, [data]);

  const filterCols = [
    { key: 'person', label: '人物' },
    { key: 'materialType', label: '类型' },
    { key: 'finishedForm', label: '成片' },
    { key: 'contentForm', label: '内容' },
    { key: 'mechanismType', label: '机制' },
    { key: 'product', label: '产品' },
    { key: 'director', label: '编导' },
    { key: 'editor', label: '剪辑' },
  ];

  // Common styles for sticky header cells
  const stickyHeaderClass = "sticky top-0 z-20 bg-white px-3 py-3 border-b border-blue-100 text-[10px] font-bold text-slate-400 uppercase";
  const stickyHeaderMetricClass = "sticky top-0 z-20 bg-blue-50/30 px-3 py-3 border-b border-blue-100 text-blue-800 font-bold uppercase text-[10px] backdrop-blur-sm";

  return (
    <div className="flex-1 overflow-auto border border-blue-100 rounded-2xl shadow-sm bg-white flex flex-col relative">
      <table className="w-full text-xs text-left text-slate-600 border-separate border-spacing-0">
        <thead>
          <tr className="shadow-sm">
            <th className={`${stickyHeaderClass} text-center`}>状态</th>
            <th className={stickyHeaderClass}>日期</th>
            <th className={stickyHeaderClass}>素材ID</th>
            <th className={`${stickyHeaderClass} min-w-[150px]`}>标题</th>
            {filterCols.map(col => (
              <th key={col.key} className={`${stickyHeaderClass} px-2 min-w-[100px]`}>
                <MultiSelectFilter 
                  label={col.label} 
                  options={getUnique(col.key as keyof ParsedRow)} 
                  selectedValues={filters[col.key] || []}
                  onChange={(vals) => onFilterChange(col.key, vals)}
                />
              </th>
            ))}
            <th className={stickyHeaderMetricClass}>消耗</th>
            <th className={stickyHeaderMetricClass}>ROI</th>
            <th className={stickyHeaderMetricClass}>成交</th>
            <th className={stickyHeaderMetricClass}>订单成本</th>
            <th className={stickyHeaderMetricClass}>点击单价</th>
            <th className={stickyHeaderMetricClass}>千次展现</th>
            <th className={stickyHeaderMetricClass}>3s率</th>
            <th className={stickyHeaderMetricClass}>完播率</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-50">
          {data.map((row) => (
            <tr key={row.id} className="hover:bg-blue-50/30 transition-colors group">
              <td className="px-3 py-2 text-center bg-white group-hover:bg-blue-50/30">
                {row.status === 'valid' ? <CheckCircle size={14} className="text-emerald-500 mx-auto" /> : <XCircle size={14} className="text-red-400 mx-auto" />}
              </td>
              <td className="px-3 py-2 font-mono text-[10px] text-slate-400">{row.date}</td>
              <td className="px-3 py-2 font-mono text-[10px] text-slate-300">{row.materialId}</td>
              <td className="px-3 py-2 font-medium text-slate-700 truncate max-w-[150px]" title={row.title}>{row.title}</td>
              <td className="px-3 py-2 text-slate-500">{row.person}</td>
              <td className="px-3 py-2 text-slate-500">{row.materialType}</td>
              <td className="px-3 py-2 text-slate-500">{row.finishedForm}</td>
              <td className="px-3 py-2 text-slate-500">{row.contentForm}</td>
              <td className="px-3 py-2 text-slate-500">{row.mechanismType}</td>
              <td className="px-3 py-2 text-slate-500">{row.product}</td>
              <td className="px-3 py-2 text-slate-500">{row.director}</td>
              <td className="px-3 py-2 text-slate-500">{row.editor}</td>
              <td className="px-3 py-2 font-mono font-bold text-slate-900 bg-blue-50/5">{formatMoney(row.totalCost)}</td>
              <td className={`px-3 py-2 font-mono font-bold bg-blue-50/5 ${row.roi > 1.2 ? 'text-emerald-600' : 'text-slate-500'}`}>{row.roi.toFixed(2)}</td>
              <td className="px-3 py-2 font-mono font-bold text-slate-800 bg-blue-50/5">{formatMoney(row.gmv)}</td>
              <td className="px-3 py-2 font-mono text-slate-400 bg-blue-50/5">{formatMoney(row.orderCost)}</td>
              <td className="px-3 py-2 font-mono text-slate-400 bg-blue-50/5">{formatMoney(row.cpc)}</td>
              <td className="px-3 py-2 font-mono text-slate-400 bg-blue-50/5">{formatMoney(row.cpm)}</td>
              <td className="px-3 py-2 font-mono text-slate-400 bg-blue-50/5 font-bold">{formatPercent(row.rate3s)}</td>
              <td className="px-3 py-2 font-mono text-slate-400 bg-blue-50/5 font-bold">{formatPercent(row.rateComplete)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 z-20">
            <tr className="font-bold text-slate-800 shadow-up">
                <td colSpan={12} className="px-4 py-4 text-right text-slate-400 uppercase tracking-widest text-[10px] bg-white border-t border-blue-100">筛选汇总:</td>
                <td className="px-3 py-4 font-mono bg-white border-t border-blue-100">{formatMoney(summary.cost)}</td>
                <td className="px-3 py-4 font-mono text-emerald-600 bg-white border-t border-blue-100">{summary.roi.toFixed(2)}</td>
                <td className="px-3 py-4 font-mono bg-white border-t border-blue-100">{formatMoney(summary.gmv)}</td>
                <td colSpan={5} className="bg-white border-t border-blue-100"></td>
            </tr>
        </tfoot>
      </table>
    </div>
  );
};
