
import * as XLSX from 'xlsx';
import { ParsedRow } from '../types';

// 调整表头顺序以匹配：产品 -> 编导 -> 剪辑
export const EXPECTED_HEADERS = [
  '日期', '素材ID', '标题', '人物', '素材类型', '成片形式', '内容形式', '机制类型', '产品', '编导', '剪辑',
  '消耗', 'ROI', '成交金额', '订单成本', '点击单价', '千次展现', '3秒率', '完播率'
];

const METRIC_MAPPING: Record<string, string[]> = {
  totalCost: ['整体消耗', '消耗', '花费', '总消耗'],
  roi: ['ROI', 'roi', '投入产出比', '支付ROI'], 
  gmv: ['整体成交金额', '成交金额', 'GMV', '支付金额'],
  orderCost: ['整体成交订单成本', '整体订单成本', '订单成本', 'CPA', '转化成本'],
  orderCount: ['成交订单量', '订单量', '订单数', '支付订单量', '整体成交订单数', '转化数'], 
  cpc: ['整体点击单价', '点击单价', 'CPC', '平均点击单价'],
  cpm: ['整体千次展现费用', '千次展现费用', 'CPM', '平均千次展现费用'],
  rate3s: ['3秒播放率', '3秒完播率', '3s率', '3s完播率'],
  rateComplete: ['视频完播率', '完播率', '完整播放率'],
  impressions: ['整体展现次数', '展现次数', '展现', '播放量', '展现量'],
  clicks: ['整体点击次数', '点击次数', '点击数', '点击量'],
};

const cleanNumber = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  let str = String(val).trim();
  if (str === '--' || str === '-' || str.toLowerCase() === 'null') return 0;
  str = str.replace(/[^0-9.-]/g, '');
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
};

// 有效类型锚点 (Strict Types)
const VALID_TYPES = ['首发', '复刻', '裂变'];
// 需要被清洗的无效标签 (Noise Tags)
const IGNORED_TAGS = ['原生', '二创', '明星', 'KOL', '达人', '素人', '混剪', 'KOC', 'koc', 'kol'];

export const readExcelFile = async (file: File): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }); 
        resolve(jsonData);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsBinaryString(file);
  });
};

export const processMaterialData = (rawData: any[]): ParsedRow[] => {
  if (rawData.length < 1) return [];
  
  // 1. Intelligent Header Detection (Scan first 20 rows)
  let headerRowIndex = 0;
  let nameColIndex = -1;
  
  for(let i=0; i < Math.min(rawData.length, 20); i++) {
      const row = rawData[i] as string[];
      if (!row) continue;
      const idx = row.findIndex(h => h && ['素材名称','标题','计划名称','创意名称'].some(k => String(h).trim().includes(k)));
      if(idx !== -1) {
          headerRowIndex = i;
          nameColIndex = idx;
          break;
      }
  }

  if (nameColIndex === -1) {
      const row = rawData[0] as string[];
      if (row) {
        nameColIndex = row.findIndex(h => h && ['素材名称','标题','计划名称','创意名称'].some(k => String(h).trim().includes(k)));
      }
  }
  
  if (nameColIndex === -1) return [];

  const headerRow = rawData[headerRowIndex] as string[];
  const idColIndex = headerRow.findIndex(h => h && ['素材ID','创意ID','广告ID','计划ID'].some(k => String(h).trim().includes(k)));

  const metricIndices: Record<string, number> = {};
  for (const [key, searchTerms] of Object.entries(METRIC_MAPPING)) {
    metricIndices[key] = headerRow.findIndex(h => h && searchTerms.some(term => String(h).trim().includes(term)));
  }

  const processed: ParsedRow[] = [];
  
  const isIgnored = (str: string) => IGNORED_TAGS.some(t => t.toLowerCase() === str.toLowerCase());

  for (let i = headerRowIndex + 1; i < rawData.length; i++) {
    const row = rawData[i] as any[];
    if (!row || !row[nameColIndex]) continue;

    const rawName = String(row[nameColIndex]).trim();
    
    // 1. 预处理
    const normalizedName = rawName.replace(/[—–－]/g, '-');
    
    // 2. 分列
    let parts = normalizedName.split('-').map(p => p.trim());

    // 3. 智能修复逻辑：严格锚点对齐 (Strict Anchor Alignment)
    // 目标：找到真正的 "Type" (首发/复刻/裂变)，将其强制放在 Index 3。
    // Index 2 (Person) 应该是 Date(0) 和 Type(k) 之间的内容，且剔除 Noise Tags。
    
    let typeIndex = -1;
    // 在更大范围内搜索有效类型锚点，防止因空列或多余标签导致未找到
    for (let k = 2; k < parts.length; k++) {
        if (VALID_TYPES.includes(parts[k])) {
            typeIndex = k;
            break;
        }
    }

    if (typeIndex !== -1) {
        // 提取 Date(0) 和 Title(1)
        const datePart = parts[0];
        const titlePart = parts[1];
        
        // 提取中间的所有内容作为 "Person" 候选，剔除 IGNORED_TAGS
        // 范围：从 Index 2 到 typeIndex (不含)
        const personCandidates = parts.slice(2, typeIndex).filter(p => 
            p !== '' && !isIgnored(p)
        );
        
        // 如果候选为空，说明人物缺失或原本是无效标签，用空格代替
        const cleanPerson = personCandidates.length > 0 ? personCandidates.join(' ') : ' ';
        
        // 重构 parts 数组
        // [Date, Title, Person, Type, ...Remaining]
        const remainingParts = parts.slice(typeIndex + 1);
        parts = [datePart, titlePart, cleanPerson, parts[typeIndex], ...remainingParts];
    } else {
        // 未找到有效锚点时的兜底逻辑：
        // 如果 Index 2 是无效标签（如 原生），将其替换为空格占位
        if (parts.length > 2 && isIgnored(parts[2])) {
            parts[2] = ' '; 
        }
        // 关键修复：如果 Index 3 是无效标签（如 原生），也将其替换为空格占位
        // 这解决了 "Type" 列出现 "原生" 但实际上没有找到有效类型的情况
        if (parts.length > 3 && isIgnored(parts[3])) {
            parts[3] = ' ';
        }
    }

    // 4. 字段映射
    const date = parts[0] || '';
    const title = parts[1] || '';
    
    // Index 2 是人物，如果为空字符串，强制为空格
    const rawPerson = parts[2];
    const person = (!rawPerson || rawPerson === '') ? ' ' : rawPerson;

    // Index 3 是类型
    const materialType = parts[3] || '';
    
    const finishedForm = parts[4] || '';
    const contentForm = parts[5] || '';
    const mechanismType = parts[6] || '';
    
    // 清洗产品字段：去除后缀并转大写
    let product = parts[7] || '';
    product = product.replace(/\.(mp4|mov|avi|wmv)$/i, "").trim().toUpperCase();
    
    // 修复顺序：Index 8 是编导, Index 9 是剪辑
    let director = parts[8] || '';
    let editor = parts[9] || '';
    
    director = director.replace(/\.(mp4|mov|avi|wmv)$/i, "").trim();
    editor = editor.replace(/\.(mp4|mov|avi|wmv)$/i, "").trim();
    
    // 剪辑列清洗逻辑：
    // 1. 如果长度大于0，只保留第一个字符（例如“伍（改1）” -> “伍”，“安-v1” -> “安”）。
    // 2. 将“志”统一映射为“伍”。
    // 这适用于所有单字剪辑名（如安、澳、陶）。
    if (editor.length > 0) {
        editor = editor.substring(0, 1);
    }
    if (editor === '志') {
        editor = '伍';
    }

    const getVal = (key: string) => metricIndices[key] !== -1 ? cleanNumber(row[metricIndices[key]]) : 0;

    const totalCost = getVal('totalCost');
    const gmv = getVal('gmv');
    const impressions = getVal('impressions');
    const clicks = getVal('clicks');
    const orderCount = getVal('orderCount');
    
    let rate3s = getVal('rate3s');
    let rateComplete = getVal('rateComplete');
    if (rate3s > 0 && rate3s <= 1) rate3s *= 100;
    if (rateComplete > 0 && rateComplete <= 1) rateComplete *= 100;

    processed.push({
      id: `row-${i}`,
      original: rawName,
      date,
      materialId: idColIndex !== -1 ? String(row[idColIndex]).replace(/[^0-9]/g, '') : '',
      title,
      person,
      materialType,
      finishedForm,
      contentForm,
      mechanismType,
      product,
      director,
      editor,
      totalCost,
      gmv,
      roi: totalCost > 0 ? gmv / totalCost : 0,
      orderCost: orderCount > 0 ? totalCost / orderCount : getVal('orderCost'),
      cpc: clicks > 0 ? totalCost / clicks : getVal('cpc'),
      cpm: impressions > 0 ? (totalCost / impressions) * 1000 : getVal('cpm'),
      rate3s,
      rateComplete,
      impressions,
      clicks,
      orderCount,
      ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
      cvr: clicks > 0 ? (orderCount / clicks) * 100 : 0,
      status: parts.length >= 6 ? 'valid' : 'error'
    });
  }

  return processed;
};

export const exportToExcel = (data: ParsedRow[], fileName: string = 'processed_materials.xlsx') => {
  const wsData = [
    EXPECTED_HEADERS, 
    ...data.map(row => [
        row.date, row.materialId, row.title, row.person, row.materialType, row.finishedForm, row.contentForm, row.mechanismType, row.product, row.director, row.editor,
        row.totalCost, parseFloat(row.roi.toFixed(2)), row.gmv, parseFloat(row.orderCost.toFixed(2)), 
        parseFloat(row.cpc.toFixed(2)), parseFloat(row.cpm.toFixed(2)), 
        row.rate3s.toFixed(2) + '%', row.rateComplete.toFixed(2) + '%'
    ])
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "清洗数据");
  XLSX.writeFile(wb, fileName);
};
