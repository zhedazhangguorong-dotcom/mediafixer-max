
export interface ParsedRow {
  id: string;
  original: string;
  // Basic Info
  date: string;
  materialId: string;
  title: string;
  person: string;
  materialType: string;
  finishedForm: string;
  contentForm: string;
  mechanismType: string;
  product: string;
  director: string;
  editor: string;
  
  // Metrics
  totalCost: number;        // 整体消耗
  roi: number;              // ROI
  gmv: number;              // 整体成交金额
  orderCost: number;        // 整体订单成本
  cpc: number;              // 整体点击单价
  cpm: number;              // 整体千次展现费用
  rate3s: number;           // 3秒完播率
  rateComplete: number;     // 视频完播率

  // New Metrics for Special Project Analysis
  impressions: number;      // 整体展现次数
  clicks: number;           // 整体点击次数
  orderCount: number;       // 整体成交订单数
  ctr: number;              // 整体点击率
  cvr: number;              // 整体转化率

  status: 'valid' | 'corrected' | 'error';
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface AnalysisResult {
  summary: string;
  anomalies: string[];
  suggestions: string[];
}
