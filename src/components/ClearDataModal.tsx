import React from 'react';
import { Trash2, X } from 'lucide-react';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: () => Promise<void>;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="pro-modal fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-data-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[460px] rounded-[12px] border border-[#DF9D98] bg-white p-5 shadow-[0_24px_60px_rgba(30,27,24,0.22)]">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="clear-data-title"
            className="font-serif-editorial text-[19px] font-semibold text-[#8A1F21]"
          >
            Clear all local StockistSheet data?
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-[13.5px] leading-[1.55] text-[#524B44]">
          This permanently deletes your saved SKU catalog, pricing presets, brand ordering info,
          license key (<code className="font-mono-num">localStorage</code>), and all locally stored
          product photos and logos (<code className="font-mono-num">IndexedDB</code>) on this
          browser. Export a JSON backup first if you want to keep a copy.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#948A7E] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirmClear()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#9E2A2B] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#8A1F21] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Yes, Permanently Clear Local Data
          </button>
        </div>
      </div>
    </div>
  );
};
