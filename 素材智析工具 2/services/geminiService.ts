
import { GoogleGenAI, GenerateContentResponse, Content } from "@google/genai";
import { ParsedRow } from "../types";

const getAI = () => {
    // Check localStorage for overrides
    const storedBaseUrl = typeof window !== 'undefined' ? localStorage.getItem('gemini_base_url') : null;
    const storedApiKey = typeof window !== 'undefined' ? localStorage.getItem('gemini_api_key') : null;
    
    // Fallback to process.env
    const apiKey = storedApiKey || process.env.API_KEY as string;
    
    if (!apiKey) {
        console.warn("API Key is missing.");
    }

    const options: any = { apiKey };
    
    if (storedBaseUrl) {
        options.baseUrl = storedBaseUrl.replace(/\/$/, '');
    }

    return new GoogleGenAI(options);
};

// --- Helper: Generate Comprehensive Context ---
const generateContextPrompt = (data: ParsedRow[]): string => {
    // 1. Basic Stats
    const totalCost = data.reduce((s, r) => s + r.totalCost, 0);
    const totalGmv = data.reduce((s, r) => s + r.gmv, 0);
    const avgRoi = totalCost > 0 ? totalGmv / totalCost : 0;

    // 2. Tier Analysis (Simplified Logic)
    const tiers = {
        tier1: data.filter(r => r.totalCost > 30000), // 第一梯队
        tier2: data.filter(r => r.totalCost > 10000 && r.totalCost <= 30000), // 第二梯队
        potential: data.filter(r => r.totalCost > 1000 && r.totalCost <= 5000 && r.roi > 2), // 潜力
        lowRoi: data.filter(r => r.totalCost > 2000 && r.roi < 1), // 空耗/低效
    };

    const getTierSummary = (rows: ParsedRow[]) => {
        const c = rows.reduce((s, r) => s + r.totalCost, 0);
        const g = rows.reduce((s, r) => s + r.gmv, 0);
        return `数量:${rows.length}, 总消耗:${c.toFixed(0)}, ROI:${c>0?(g/c).toFixed(2):0}`;
    };

    // 3. Special Project Analysis (Logic: contains "测")
    const projectMap: Record<string, {cost: number, gmv: number, count: number}> = {};
    data.forEach(row => {
        if (row.original.includes('测')) {
            const parts = row.original.split('-');
            const projectPart = parts[1] || '';
            const section = projectPart.split('+')[0]?.trim() || '未分类专项';
            if (!projectMap[section]) projectMap[section] = { cost: 0, gmv: 0, count: 0 };
            projectMap[section].cost += row.totalCost;
            projectMap[section].gmv += row.gmv;
            projectMap[section].count += 1;
        }
    });
    
    const topProjects = Object.entries(projectMap)
        .sort((a, b) => b[1].cost - a[1].cost)
        .slice(0, 5)
        .map(([k, v]) => `- ${k}: 消耗${v.cost.toFixed(0)}, ROI ${(v.cost>0?v.gmv/v.cost:0).toFixed(2)}, 条数${v.count}`)
        .join('\n');

    // 4. Top Materials
    const topMaterials = [...data].sort((a, b) => b.totalCost - a.totalCost).slice(0, 8)
        .map(r => `- [${r.materialType}] ${r.title}: 消耗${r.totalCost.toFixed(0)}, ROI ${r.roi.toFixed(2)}`).join('\n');

    return `
    你是一个专业的千川/AD素材投放分析助手。你拥有当前账户的完整数据权限。
    
    【账户全貌】
    - 总消耗: ¥${totalCost.toFixed(0)}
    - 总GMV: ¥${totalGmv.toFixed(0)}
    - 整体ROI: ${avgRoi.toFixed(2)}
    - 素材总数: ${data.length}

    【梯队诊断】
    - 第一梯队(爆款 >3w): ${getTierSummary(tiers.tier1)}
    - 第二梯队(腰部 1w-3w): ${getTierSummary(tiers.tier2)}
    - 潜力素材(消耗1k-5k & ROI>2): ${getTierSummary(tiers.potential)}
    - 亏损预警(消耗>2k & ROI<1): ${getTierSummary(tiers.lowRoi)}

    【专项/测款表现 (Top 5)】
    ${topProjects || "无专项数据"}

    【头部素材示例】
    ${topMaterials}

    请基于以上数据回答用户问题。
    用户可能会问关于“梯队”、“专项”、“某个素材”、“大盘趋势”的问题。
    回答风格：专业、简洁、数据驱动。如果是负面数据，请给出优化建议。
    `;
};

// --- Main Chat Function ---
// Use a closure or external map to store chat sessions if we want persistence across re-renders without re-creating context constantly.
// For simple React integration, we recreate the object but pass history.

let chatSession: any = null;
let lastDataLength = 0;

export const streamChatResponse = async (
    history: Content[],
    message: string,
    data: ParsedRow[],
    resetSession: boolean = false
): Promise<AsyncIterable<GenerateContentResponse>> => {
    const ai = getAI();
    
    // 如果数据变了，或者强制重置，或者还没有会话，则重新初始化会话
    if (!chatSession || data.length !== lastDataLength || resetSession) {
        const systemInstruction = generateContextPrompt(data);
        chatSession = ai.chats.create({
            model: 'gemini-3-pro-preview', 
            config: { systemInstruction },
            history: history, // Preserve history if just updating context, usually history should be cleared if data changes drastically
        });
        lastDataLength = data.length;
    }

    return chatSession.sendMessageStream(message);
};

export const getQuickSummary = async (data: ParsedRow[]): Promise<string> => {
    // Keep existing quick summary logic as a standalone one-off request
    try {
        const ai = getAI();
        const prompt = generateContextPrompt(data) + "\n\n请直接输出一份300字左右的账户诊断总结。";
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview',
            contents: prompt,
            config: { thinkingConfig: { thinkingBudget: 1024 } }
        });
        return response.text || "无法生成总结。";
    } catch (error: any) {
        console.error("AI Error:", error);
         if (error.message?.includes('xhr') || error.message?.includes('fetch')) {
            return "网络连接失败。请在右上角设置中配置代理地址 (Base URL)。";
        }
        return "生成总结失败。";
    }
};
