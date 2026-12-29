import React, { useState } from 'react';

export default function ExportPdfButton({ targetRef, filename = 'dashboard', label = 'Download PDF' }) {
  const [busy, setBusy] = useState(false);

  const handleExport = async () => {
    if (busy || !targetRef?.current) return;
    setBusy(true);
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const el = targetRef.current;
      const bg = getComputedStyle(document.body).backgroundColor || '#0d1117';

      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: bg,
        logging: false,
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'px', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const imgW = pdfW;
      const imgH = (canvas.height * pdfW) / canvas.width;

      let position = 0;
      let heightLeft = imgH;
      pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
      heightLeft -= pdfH;
      while (heightLeft > 0) {
        position -= pdfH;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
        heightLeft -= pdfH;
      }

      pdf.save(`${filename}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('Export failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      className="btn-dl"
      onClick={handleExport}
      disabled={busy}
      title="Download full page as PDF"
    >
      {busy ? '⏳ Generating…' : `⬇ ${label}`}
    </button>
  );
}
