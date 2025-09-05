import { useCallback } from "react";
import { PDFDocument } from "pdf-lib";
import { saveAs } from "file-saver";

const useGeneraPDF = ({
  fields,
  originalPdfData,
  pdfFile,
  setIsProcessing,
}) => {
  const generatePdf = useCallback(async () => {
    console.log("Inizio generazione PDF...", originalPdfData);
    if (!originalPdfData || originalPdfData.length === 0) {
      return;
    }
    setIsProcessing(true);
    try {
      const pdfDoc = await PDFDocument.load(originalPdfData);
      const pages = pdfDoc.getPages();
      
      // Calcola scaling basato sulla prima pagina (assumendo che tutte abbiano dimensioni simili)
      const firstPage = pages[0];
      const { width: pdfWidth, height: pdfHeight } = firstPage.getSize();
      const previewBox = document.querySelector(
        ".react-pdf__Page__canvas, .react-pdf__Page__svg"
      );
      let previewWidth = pdfWidth;
      let previewHeight = pdfHeight;
      if (previewBox) {
        previewWidth = previewBox.offsetWidth;
        previewHeight = previewBox.offsetHeight;
      }
      const scaleX = pdfWidth / previewWidth;
      const scaleY = pdfHeight / previewHeight;
      
      for (const field of fields) {
        // Ottieni la pagina corretta per questo campo
        const targetPage = pages[field.page] || pages[0];
        const { height: pageHeight } = targetPage.getSize();
        
        // 1. Firma disegnata su campo esistente (es: Firma_Testo)
        if (field.isExisting && field.signatureData) {
          // Disegna l'immagine della firma nella posizione del campo
          const base64Data = field.signatureData.split(",")[1];
          const signatureImage = await pdfDoc.embedPng(base64Data);
          const xPdf = field.x * scaleX;
          const yPdf = field.y * scaleY;
          const widthPdf = field.width * scaleX;
          const heightPdf = field.height * scaleY;
          const adjustedY = pageHeight - yPdf - heightPdf;
          targetPage.drawImage(signatureImage, {
            x: xPdf,
            y: adjustedY,
            width: widthPdf,
            height: heightPdf,
          });
          // NON scrivere il testo [firma] nel campo
        } else if (field.type === "signature" && field.signatureData) {
          // Firma aggiunta manualmente (non campo esistente)
          const base64Data = field.signatureData.split(",")[1];
          const signatureImage = await pdfDoc.embedPng(base64Data);
          const xPdf = field.x * scaleX;
          const yPdf = field.y * scaleY;
          const widthPdf = field.width * scaleX;
          const heightPdf = field.height * scaleY;
          const adjustedY = pageHeight - yPdf - heightPdf;
          targetPage.drawImage(signatureImage, {
            x: xPdf,
            y: adjustedY,
            width: widthPdf,
            height: heightPdf,
          });
        } else if (field.isExisting) {
          try {
            const form = pdfDoc.getForm();
            const pdfField = form.getField(field.name);
            if (pdfField) {
              pdfField.setText(field.value || "");
            }
          } catch (e) {
            const xPdf = field.x * scaleX;
            const yPdf = field.y * scaleY;
            const heightPdf = field.height * scaleY;
            const adjustedY = pageHeight - yPdf - heightPdf;
            targetPage.drawText(field.value, {
              x: xPdf,
              y: adjustedY,
              size: 12,
            });
          }
        } else if (field.type === "text" && field.value.trim()) {
          const xPdf = field.x * scaleX;
          const yPdf = field.y * scaleY;
          const heightPdf = field.height * scaleY;
          const adjustedY = pageHeight - yPdf - heightPdf;
          targetPage.drawText(field.value, {
            x: xPdf,
            y: adjustedY,
            size: 12,
          });
        }
      }
      const pdfBytes = await pdfDoc.save();
      console.log("PDF generato con successo.");
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      saveAs(blob, "documento_firmato.pdf");
    } catch (err) {
      // Puoi eventualmente mostrare un alert con window.alert(err.message) se vuoi
    } finally {
      setIsProcessing(false);
    }
  }, [fields, originalPdfData, pdfFile, setIsProcessing]);

  return { generatePdf };
};

export default useGeneraPDF;
