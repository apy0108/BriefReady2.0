import { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import {
  buildWhatsAppShareUrl,
  buildWhatsAppSummaryMessage,
  isWebShareSupported,
} from '../utils/reportSharing.js';

/**
 * WhatsApp sharing modal using official `https://wa.me/?text=...` and Web Share API fallback.
 * Honestly discloses that BriefReady does not host public unauthenticated report URLs.
 */
export function ReportShareModal({ open, report, onClose, onExportPdf }) {
  const [message, setMessage] = useState('');
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (open && report) {
      setMessage(buildWhatsAppSummaryMessage(report));
      setStatusNote('');
    }
  }, [open, report]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setStatusNote('Message copied to clipboard.');
    } catch {
      setStatusNote('Could not copy automatically — select the text and copy manually.');
    }
  };

  const handleOpenWhatsApp = () => {
    const url = buildWhatsAppShareUrl(message);
    window.open(url, '_blank', 'noopener,noreferrer');
    setStatusNote('Opened WhatsApp share dialog. Review and send the message there.');
  };

  const handleWebShare = async () => {
    if (!isWebShareSupported()) return;
    try {
      await navigator.share({
        title: `${report?.metadata?.projectName || 'Project'} — Planning Report`,
        text: message,
      });
      setStatusNote('Shared via your device share sheet.');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setStatusNote('Device sharing was unavailable.');
      }
    }
  };

  return (
    <Modal
      open={open}
      title="Share via WhatsApp"
      description="Review or customise your message before sharing. No message is sent automatically."
      onClose={onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleCopy}>
              Copy Message
            </Button>
            {isWebShareSupported() && (
              <Button size="sm" variant="secondary" onClick={handleWebShare}>
                Device Share
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
            <Button size="sm" variant="primary" onClick={handleOpenWhatsApp}>
              Open WhatsApp
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        <div className="space-y-1.5">
          <label htmlFor="whatsapp-share-message" className="block font-medium text-slate-700">
            Prepared message
          </label>
          <textarea
            id="whatsapp-share-message"
            rows={8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-5 text-slate-800 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>

        <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-600">
          <p className="font-medium text-slate-800">Privacy &amp; attachment note</p>
          <p>
            Reports are stored locally in your browser rather than on public URLs, so private
            project details are never exposed to unauthenticated links. To share the complete report
            and architecture diagram, export the PDF first and attach it in WhatsApp.
          </p>
          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              className="mt-1 font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
            >
              Export PDF to attach →
            </button>
          )}
        </div>

        {statusNote && (
          <p role="status" className="text-[11px] font-medium text-slate-700">
            {statusNote}
          </p>
        )}
      </div>
    </Modal>
  );
}
