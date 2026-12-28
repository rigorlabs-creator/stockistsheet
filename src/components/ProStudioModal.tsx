import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Mail, X } from 'lucide-react';
import {
  NOTICE_5_PRO_MODAL_BODY,
  NOTICE_5_PRO_MODAL_HEADING,
  NOTICE_5_PRO_MODAL_SUBNOTE,
  PRIORITY_ACCESS_MAILTO,
  SUPPORT_EMAIL,
} from '../domain/complianceCopy';
import { validateProLicenseKey } from '../domain/licenseKey';
import type { ProLicenseRecord } from '../domain/types';

interface ProStudioModalProps {
  isOpen: boolean;
  proLicense: ProLicenseRecord | null;
  triggerHint?: string | null;
  onClose: () => void;
  onActivateLicense: (record: ProLicenseRecord) => void;
  onDeactivateLicense: () => void;
  onNavigatePrivacy: () => void;
}

export const ProStudioModal: React.FC<ProStudioModalProps> = ({
  isOpen,
  proLicense,
  triggerHint,
  onClose,
  onActivateLicense,
  onDeactivateLicense,
  onNavigatePrivacy,
}) => {
  const [keyInput, setKeyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmitKey = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateProLicenseKey(keyInput);
    if (!res.valid) {
      setErrorMsg(
        'Invalid license key format or checksum. Check for typos or contact support@rigorlabs.dev for assistance.'
      );
      return;
    }
    setErrorMsg(null);
    setKeyInput('');
    onActivateLicense({
      key: res.normalized,
      activatedAtIso: new Date().toISOString(),
    });
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div
      className="pro-modal fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[560px] rounded-[12px] border border-[#E2DBD0] bg-white p-5 sm:p-6 shadow-[0_24px_60px_rgba(30,27,24,0.22)] my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block rounded-full border border-[#DFC89F] bg-[#FBF6EC] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[#78501A]">
              One-Time License · No Subscription
            </span>
            <h2
              id="pro-modal-title"
              className="mt-2 font-serif-editorial text-[20px] font-semibold leading-snug text-[#1E1B18]"
            >
              {NOTICE_5_PRO_MODAL_HEADING}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pro Studio dialog"
            className="rounded-md p-1.5 text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {triggerHint && (
          <div className="mt-3 rounded-md border border-[#DFC89F] bg-[#FBF6EC] px-3 py-2 text-[12.5px] text-[#78501A]">
            {triggerHint}
          </div>
        )}

        <p className="mt-3 text-[13.5px] leading-[1.55] text-[#1E1B18]">{NOTICE_5_PRO_MODAL_BODY}</p>
        <p className="mt-2 text-[13px] italic leading-[1.5] text-[#524B44]">
          {NOTICE_5_PRO_MODAL_SUBNOTE}
        </p>

        <div className="mt-4 overflow-hidden rounded-md border border-[#E2DBD0]">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="bg-[#EFEAE2] text-[#1E1B18]">
                <th className="py-2 px-3 font-semibold">Feature</th>
                <th className="py-2 px-2.5 text-center font-semibold">Free ($0)</th>
                <th className="py-2 px-2.5 text-center font-semibold text-[#78501A]">
                  Pro ($29 Once)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DBD0] bg-white text-[#524B44]">
              <tr>
                <td className="py-1.5 px-3">Margin &amp; Channel Fee Simulator</td>
                <td className="py-1.5 px-2.5 text-center">Unlimited</td>
                <td className="py-1.5 px-2.5 text-center font-medium text-[#1E1B18]">Unlimited</td>
              </tr>
              <tr>
                <td className="py-1.5 px-3">Private Internal Margin Audit CSV</td>
                <td className="py-1.5 px-2.5 text-center">Included</td>
                <td className="py-1.5 px-2.5 text-center font-medium text-[#1E1B18]">Included</td>
              </tr>
              <tr>
                <td className="py-1.5 px-3">Buyer PDF Line Sheet Capacity</td>
                <td className="py-1.5 px-2.5 text-center">Up to 6 SKUs</td>
                <td className="py-1.5 px-2.5 text-center font-semibold text-[#1F5132]">
                  Unlimited SKUs
                </td>
              </tr>
              <tr>
                <td className="py-1.5 px-3">Editorial PDF Themes (Letter &amp; A4)</td>
                <td className="py-1.5 px-2.5 text-center">Minimal Editorial</td>
                <td className="py-1.5 px-2.5 text-center font-semibold text-[#1F5132]">
                  All 3 Themes
                </td>
              </tr>
              <tr>
                <td className="py-1.5 px-3">PDF Attribution Footer</td>
                <td className="py-1.5 px-2.5 text-center">Subtle footer</td>
                <td className="py-1.5 px-2.5 text-center font-semibold text-[#1F5132]">
                  Unbranded
                </td>
              </tr>
              <tr>
                <td className="py-1.5 px-3">Buyer Order Form CSV + Shopify/Etsy Import</td>
                <td className="py-1.5 px-2.5 text-center">Preview</td>
                <td className="py-1.5 px-2.5 text-center font-semibold text-[#1F5132]">Unlocked</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={PRIORITY_ACCESS_MAILTO}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#2B2520] px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#1A1613]"
            >
              <Mail className="h-4 w-4" />
              Request Priority Checkout Access ($29 One-Time)
            </a>
            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#948A7E] bg-white px-3 py-2.5 text-[12px] font-medium text-[#1E1B18] hover:bg-[#EFEAE2] cursor-pointer"
            >
              {copiedEmail ? <Check className="h-3.5 w-3.5 text-[#1F5132]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedEmail ? 'Copied!' : `Copy ${SUPPORT_EMAIL}`}
            </button>
          </div>
          <p className="text-[11.5px] leading-[1.45] text-[#665E55]">
            Opens your default email client to email <strong>{SUPPORT_EMAIL}</strong>. We use your
            email only to send your one-time $29 Pro checkout link or license support—never sold, no
            marketing newsletters. See our{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigatePrivacy();
              }}
              className="underline text-[#3D5245] hover:text-[#1E1B18] cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>

        <div className="mt-5 border-t border-[#E2DBD0] pt-4">
          {proLicense ? (
            <div className="rounded-md border border-[#B7D5BF] bg-[#EAF3EC] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1F5132]">
                  <Check className="h-4 w-4" />
                  Pro Studio unlocked on this browser.
                </span>
                <button
                  type="button"
                  onClick={onDeactivateLicense}
                  className="text-[11.5px] font-medium underline text-[#8A1F21] hover:text-[#1E1B18] cursor-pointer"
                >
                  Deactivate License
                </button>
              </div>
              <p className="text-[12px] text-[#1F5132]">
                Unlimited SKUs, all 3 boutique themes, unbranded PDFs, Shopify/Etsy CSV import, and
                Buyer Order Form CSV export are active.
              </p>
              <div className="font-mono-num text-[11px] text-[#524B44]">
                Active Key: {proLicense.key}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitKey} className="space-y-2">
              <label
                htmlFor="pro-license-key-input"
                className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1E1B18]"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#3D5245]" />
                Already have a Pro License Key?
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="pro-license-key-input"
                  type="text"
                  value={keyInput}
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="STKS-PRO1-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 rounded-md border border-[#948A7E] bg-white px-3 py-2 font-mono-num text-[13px] uppercase text-[#1E1B18]"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#3D5245] px-4 py-2 text-[13px] font-semibold text-[#FAF8F4] hover:bg-[#2E3F35] cursor-pointer"
                >
                  Activate License Key
                </button>
              </div>
              {errorMsg && (
                <p role="alert" className="text-[12px] font-medium text-[#8A1F21]">
                  {errorMsg}
                </p>
              )}
              <p className="text-[11.5px] text-[#665E55]">
                License keys validate offline and activate locally in your browser
                (<code className="font-mono-num">localStorage</code>). Keep your confirmation email
                if you ever clear browser storage.
              </p>
            </form>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E2DBD0] bg-[#FAF8F4] px-3.5 py-1.5 text-[12.5px] font-medium text-[#524B44] hover:bg-[#EFEAE2] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
