import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { InternalSku } from '../domain/types';
import {
  analyzeCsvImport,
  mapRowsWithMapping,
  type CsvColumnMapping,
  type CsvImportAnalysis,
} from '../domain/csvImporter';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmImport: (skus: InternalSku[], mode: 'replace' | 'append') => void;
}

const MAX_CSV_BYTES = 5 * 1024 * 1024;

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  isOpen,
  onClose,
  onConfirmImport,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [analysis, setAnalysis] = useState<CsvImportAnalysis | null>(null);
  const [mapping, setMapping] = useState<CsvColumnMapping | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const mapped = useMemo(() => {
    if (!analysis || !mapping) return null;
    return mapRowsWithMapping(analysis.headers, analysis.rawRows, analysis.format, mapping);
  }, [analysis, mapping]);

  if (!isOpen) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    if (file.size > MAX_CSV_BYTES) {
      setFileError('CSV file exceeds the 5 MB local browser limit.');
      return;
    }
    try {
      const text = await file.text();
      const result = analyzeCsvImport(text);
      if (result.headers.length === 0) {
        setFileError('Could not detect CSV headers. Please upload a valid comma-separated CSV file.');
        return;
      }
      setFileName(file.name);
      setAnalysis(result);
      setMapping(result.mapping);
    } catch {
      setFileError('Could not read the selected CSV file.');
    }
  };

  const handleReset = () => {
    setAnalysis(null);
    setMapping(null);
    setFileError(null);
    setFileName('');
  };

  const mappingFields: Array<{ key: keyof CsvColumnMapping; label: string }> = [
    { key: 'sku', label: 'SKU' },
    { key: 'name', label: 'Product Name' },
    { key: 'variant', label: 'Variant / Size' },
    { key: 'unitCogs', label: 'Unit COGS' },
    { key: 'wholesalePrice', label: 'Wholesale Price' },
    { key: 'msrp', label: 'MSRP / Retail Price' },
    { key: 'casePackQty', label: 'Case Pack' },
    { key: 'moq', label: 'MOQ' },
  ];

  return (
    <div
      className="pro-modal fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-import-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[720px] rounded-[12px] border border-[#E2DBD0] bg-white p-5 sm:p-6 shadow-[0_24px_60px_rgba(30,27,24,0.22)] my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="csv-import-title"
              className="font-serif-editorial text-[20px] font-semibold text-[#1E1B18]"
            >
              Import Shopify, Etsy, or Generic Product CSV
            </h2>
            <p className="text-[12.5px] text-[#524B44] mt-0.5">
              Parsed 100% locally in your browser. Zero server uploads; remote image URLs are ignored
              so you can attach local photos safely into IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import dialog"
            className="rounded-md p-1.5 text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!analysis || !mapping || !mapped ? (
          <div className="mt-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed border-[#C7BDB0] bg-[#FAF8F4] px-6 py-10 text-center"
            >
              <FileSpreadsheet className="h-9 w-9 text-[#3D5245] mb-2" />
              <p className="text-[14px] font-semibold text-[#1E1B18]">
                Drop your Shopify, Etsy, or Generic Wholesale CSV here
              </p>
              <p className="text-[12px] text-[#665E55] mt-1 max-w-md">
                Auto-detects Shopify Product CSV, Etsy Listings CSV, or Generic Wholesale CSV with an
                interactive column mapper and preview before import.
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#2B2520] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Choose CSV File
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            {fileError && (
              <p role="alert" className="mt-3 text-[12.5px] font-medium text-[#8A1F21]">
                {fileError}
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2DBD0] bg-[#FAF8F4] px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#EAF3EC] border border-[#B7D5BF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1F5132]">
                  {analysis.formatLabel}
                </span>
                <span className="font-mono-num text-[12px] text-[#524B44]">{fileName}</span>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="text-[12px] font-medium underline text-[#524B44] hover:text-[#1E1B18] cursor-pointer"
              >
                Choose another file
              </button>
            </div>

            {analysis.largeCatalogWarning && (
              <div className="flex items-center gap-2 rounded-md border border-[#E5C58A] bg-[#FDF4E3] px-3 py-2 text-[12px] text-[#7A4E0D]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  This CSV has {analysis.rawRows.length} rows (&gt;500). Very large catalogs may slow
                  PDF preview rendering in some browsers.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {mappingFields.map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.03em] text-[#524B44] mb-1">
                    {label}
                  </label>
                  <select
                    value={mapping[key]}
                    onChange={(e) => setMapping({ ...mapping, [key]: e.target.value })}
                    className="w-full rounded-md border border-[#948A7E] bg-white px-2 py-1 text-[12px]"
                  >
                    <option value="">— None —</option>
                    {analysis.headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <div>
                <strong className="text-[#1F5132]">{mapped.validRows.length} valid rows ready</strong>
                {mapped.skippedRows.length > 0 && (
                  <span className="ml-2 text-[#7A4E0D]">
                    · {mapped.skippedRows.length} skipped (
                    {Array.from(new Set(mapped.skippedRows.map((s) => s.reason))).join(', ')})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-[12px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="csv-import-mode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="accent-[#3D5245]"
                  />
                  <span>Replace Current Catalog</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="csv-import-mode"
                    checked={importMode === 'append'}
                    onChange={() => setImportMode('append')}
                    className="accent-[#3D5245]"
                  />
                  <span>Append to Existing</span>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-[#E2DBD0]">
              <table className="w-full border-collapse text-left text-[11.5px]">
                <thead>
                  <tr className="bg-[#EFEAE2] text-[#1E1B18]">
                    <th className="py-1.5 px-2">SKU</th>
                    <th className="py-1.5 px-2">Product</th>
                    <th className="py-1.5 px-2 text-right">COGS</th>
                    <th className="py-1.5 px-2 text-right">Wholesale</th>
                    <th className="py-1.5 px-2 text-right">MSRP</th>
                    <th className="py-1.5 px-2">Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DBD0] bg-white">
                  {mapped.validRows.slice(0, 5).map(({ sku, flags }) => (
                    <tr key={sku.id}>
                      <td className="py-1.5 px-2 font-mono-num">{sku.sku}</td>
                      <td className="py-1.5 px-2">
                        <div className="font-medium text-[#1E1B18]">{sku.name}</div>
                        {sku.variant && <div className="text-[10.5px] text-[#665E55]">{sku.variant}</div>}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-num">${sku.unitCogs.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-right font-mono-num">
                        ${sku.wholesalePrice.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono-num">${sku.msrp.toFixed(2)}</td>
                      <td className="py-1.5 px-2 text-[10.5px] text-[#7A4E0D]">
                        {flags.length > 0 ? flags.join('; ') : 'Ready'}
                      </td>
                    </tr>
                  ))}
                  {mapped.validRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-[#665E55]">
                        No valid rows matched the current column mapping.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#948A7E] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mapped.validRows.length === 0}
                onClick={() => {
                  onConfirmImport(
                    mapped.validRows.map((r) => r.sku),
                    importMode
                  );
                  handleReset();
                  onClose();
                }}
                className="rounded-md bg-[#2B2520] px-4 py-2 text-[12.5px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613] disabled:opacity-40 cursor-pointer"
              >
                Import {mapped.validRows.length} SKU{mapped.validRows.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
