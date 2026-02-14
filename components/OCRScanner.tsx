import React, { useState } from 'react';
import { createWorker } from 'tesseract.js';
import { parseReceiptWithOllama } from '../services/localAi'; // Ensure this is exported in localAi.ts
import { Upload, Scan, Loader2, CheckCircle } from 'lucide-react';

interface Props {
  onItemsFound: (items: any[]) => void;
  onFoodFound: (food: any) => void;
  onAssetFound: (asset: any) => void;
}

const OCRScanner: React.FC<Props> = ({ onItemsFound }) => {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setStatus('Extracting text with Tesseract...');

    try {
      // 1. LOCAL OCR: Process image in browser
      const worker = await createWorker('eng');
      const { data: { text } } = await worker.recognize(file);
      await worker.terminate();

      // 2. LOCAL AI: Parse text with Ollama
      setStatus('Ollama is processing your receipt...');
      const items = await parseReceiptWithOllama(text);
      
      onItemsFound(items);
      setStatus('Success! Items added to inventory.');
    } catch (err) {
      console.error(err);
      setStatus('Error: Ensure Ollama is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-[3rem] p-12 shadow-sm border border-slate-100 text-center">
      <div className="max-w-md mx-auto">
        <div className="bg-indigo-50 w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-8">
          {loading ? <Loader2 className="text-indigo-600 animate-spin" size={32} /> : <Scan className="text-indigo-600" size={32} />}
        </div>
        
        <h2 className="text-2xl font-black text-slate-900 mb-2">AI Intelligence Engine</h2>
        <p className="text-slate-500 mb-8 text-sm font-medium">{status || 'Upload a receipt to stock your pantry automatically.'}</p>

        <label className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black cursor-pointer hover:bg-indigo-700 transition-all inline-flex items-center gap-3">
          <Upload size={20} />
          {loading ? 'Processing...' : 'Upload Receipt'}
          <input type="file" className="hidden" onChange={handleFileUpload} accept="image/*" disabled={loading} />
        </label>
      </div>
    </div>
  );
};

export default OCRScanner;