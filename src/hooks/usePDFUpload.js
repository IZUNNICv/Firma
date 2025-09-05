import { useState, useCallback } from "react";
import { PDFDocument, PDFTextField } from "pdf-lib";

const usePDFUpload = () => {
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfData, setPdfData] = useState(null);
  const [originalPdfData, setOriginalPdfData] = useState(null);
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Estrazione automatica dei campi AcroForm dal PDF
  const extractExistingFields = useCallback(async (uint8Array) => {
    try {
      if (!uint8Array || uint8Array.length === 0) {
        console.warn("Dati PDF non validi per l'estrazione dei campi");
        setFields([]);
        return;
      }
      const pdfDoc = await PDFDocument.load(uint8Array);
      const form = pdfDoc.getForm();
      const formFields = form.getFields();

      // Ottieni tutte le pagine del PDF
      const pages = pdfDoc.getPages();

      const extractedFields = [];
      formFields.forEach((field, index) => {
        const fieldName = field.getName();
        let fieldValue = "";
        if (field instanceof PDFTextField) {
          fieldValue = field.getText() || "";
        }

        // Ogni campo può avere più widget (uno per pagina)
        const widgets = field.acroField.getWidgets();

        widgets.forEach((widget, widgetIndex) => {
          const fieldRect = widget.getRectangle();
          if (!fieldRect) return;

          // Trova la pagina a cui appartiene questo widget
          let pageIndex = 0;
          for (let i = 0; i < pages.length; i++) {
            const pageRef = pages[i].ref;
            const widgetPageRef = widget.P();
            if (
              pageRef &&
              widgetPageRef &&
              pageRef.toString() === widgetPageRef.toString()
            ) {
              pageIndex = i;
              break;
            }
          }

          // Ottieni l'altezza della pagina specifica per il flip delle coordinate
          const { height: pdfHeight } = pages[pageIndex].getSize();

          const x = fieldRect.x;
          const yPdf = fieldRect.y;
          const fieldHeight = fieldRect.height;

          // Converti le coordinate Y dal sistema PDF (0,0 in basso a sinistra)
          // al sistema HTML/React (0,0 in alto a sinistra)
          const y = pdfHeight - yPdf - fieldHeight;

          extractedFields.push({
            id: `existing_${index}_${widgetIndex}`,
            name: fieldName,
            value: fieldValue,
            x: x,
            y: y,
            page: pageIndex,
            width: fieldRect.width,
            height: fieldHeight,
            isExisting: true,
          });
        });
      });
      setFields(extractedFields);
    } catch (err) {
      console.error("Errore nell'estrazione dei campi:", err);
      setFields([]);
    }
  }, []);

  const handleFileUpload = useCallback(
    async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setLoading(true);
      setError("");
      try {
        const arrayBuffer = await file.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);

        const previewCopy = new Uint8Array(uint8Array);
        const generationCopy = new Uint8Array(uint8Array);

        setPdfData(previewCopy);
        setOriginalPdfData(generationCopy);
        setPdfFile(file);

        await extractExistingFields(previewCopy);
      } catch (err) {
        setError("Errore durante il caricamento del PDF: " + err.message);
      } finally {
        setLoading(false);
      }
    },
    [extractExistingFields]
  );

  // Permetti aggiornamento valore campo (anche per campi estratti)
  const updateFieldValue = useCallback((fieldId, newValue) => {
    setFields((prev) =>
      prev.map((field) =>
        field.id === fieldId ? { ...field, value: newValue } : field
      )
    );
  }, []);

  // Permetti aggiornamento della signatureData di un campo
  const updateFieldSignatureData = useCallback((fieldId, signatureData) => {
    setFields((prev) =>
      prev.map((field) =>
        field.id === fieldId ? { ...field, signatureData } : field
      )
    );
  }, []);

  return {
    pdfFile,
    pdfData,
    originalPdfData,
    fields,
    setFields, // <-- export setFields for direct field array updates
    loading,
    error,
    handleFileUpload,
    extractExistingFields,
    updateFieldValue,
    updateFieldSignatureData, // <-- export signatureData updater
  };
};

export default usePDFUpload;
