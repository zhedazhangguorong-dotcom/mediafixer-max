
import React, { useCallback } from 'react';
import { UploadCloud, FileSpreadsheet } from 'lucide-react';

interface FileUploadProps {
  onFileUpload: (file: File) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileUpload }) => {
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      onFileUpload(files[0]);
    }
  }, [onFileUpload]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
    }
  };

  return (
    <div 
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      className="border-2 border-dashed border-slate-300 rounded-xl p-8 md:p-12 flex flex-col items-center justify-center bg-white hover:bg-slate-50 hover:border-blue-400 transition-all cursor-pointer text-center group shadow-sm hover:shadow-md"
    >
      <input 
        type="file" 
        id="fileInput" 
        accept=".xlsx, .xls" 
        onChange={handleChange} 
        className="hidden" 
      />
      <label htmlFor="fileInput" className="cursor-pointer flex flex-col items-center w-full h-full">
        <div className="bg-blue-50 p-5 rounded-full mb-6 group-hover:scale-110 group-hover:bg-blue-100 transition-all duration-300">
          <UploadCloud className="w-12 h-12 text-blue-600" />
        </div>
        <h3 className="text-xl font-bold text-slate-700 mb-2">点击上传或拖拽文件到这里</h3>
        <p className="text-slate-500 font-medium">支持 .xlsx / .xls 格式的素材报表</p>
        
        <div className="mt-8 bg-slate-50 rounded-lg p-4 text-left w-full max-w-sm border border-slate-100">
             <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                <FileSpreadsheet size={14} /> 推荐命名格式
             </div>
             <p className="text-sm text-slate-600 font-mono bg-white p-2 rounded border border-slate-200">
                240101-标题-人物-类型-成片-内容...
             </p>
             <p className="text-xs text-slate-400 mt-2">
                * 仅支持 <strong>-</strong> (中划线) 作为分隔符。
             </p>
        </div>
      </label>
    </div>
  );
};
