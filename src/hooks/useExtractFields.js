import { useState, useCallback } from "react";
import { PDFDocument, PDFTextField } from "pdf-lib";

const useExtractFields = () => {
  const [fields, setFields] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const extractExistingFields = useCallback(async (uint8Array) => {
    try {
      if (!uint8Array || uint8Array.length === 0) {
        setFields([]);
        return;
      }
      const pdfDoc = await PDFDocument.load(uint8Array);
      const form = pdfDoc.getForm();
      const formFields = form.getFields();
      const extractedFields = formFields.map((field, index) => {
        const fieldName = field.getName();
        let fieldValue = "";
        if (field instanceof PDFTextField) {
          fieldValue = field.getText() || "";
        }
        const fieldRect = field.acroField.getWidgets()[0]?.getRectangle();
        const x = fieldRect ? fieldRect.x : 100 + index * 50;
        const y = fieldRect ? fieldRect.y : 100 + index * 30;
        return {
          id: `existing_${index}`,
          name: fieldName,
          value: fieldValue,
          x: x,
          y: y,
          page: 0,
          width: fieldRect ? fieldRect.width : 150,
          height: fieldRect ? fieldRect.height : 30,
          isExisting: true,
        };
      });
      setFields(extractedFields);
    } catch (err) {
      setFields([]);
    }
  }, []);

  return { fields, extractExistingFields, loading, error };
};

export default useExtractFields;
