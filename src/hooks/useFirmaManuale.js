import { useState, useCallback } from "react";

const useFirmaManuale = (initialFields = []) => {
  const [manualSignFields, setManualSignFields] = useState(initialFields);

  // Aggiungi una nuova firma manuale (textarea vuota) alla posizione x, y e pagina
  const addManualSignField = useCallback((x, y, page = 0) => {
    const newField = {
      id: `manual-sign-${Date.now()}`,
      type: "manual-sign",
      value: "",
      x,
      y,
      page, // salva la pagina
    };
    setManualSignFields((prev) => [...prev, newField]);
  }, []);

  // Aggiorna il valore della textarea
  const updateManualSignFieldValue = useCallback((id, value) => {
    setManualSignFields((prev) =>
      prev.map((field) => (field.id === id ? { ...field, value } : field))
    );
  }, []);

  // Rimuovi una firma manuale
  const removeManualSignField = useCallback((id) => {
    setManualSignFields((prev) => prev.filter((field) => field.id !== id));
  }, []);

  // Aggiorna la posizione della textarea trascinabile
  const updateManualSignFieldPosition = useCallback((id, { x, y }) => {
    setManualSignFields((prev) =>
      prev.map((field) => (field.id === id ? { ...field, x, y } : field))
    );
  }, []);

  // Esporta i campi in un file JSON
  const exportManualSignFields = useCallback(() => {
    // Raggruppa tutte le textarea come richiesto
    const firmaClienteArr = manualSignFields.map((field) => ({
      pagina: field.page ?? 0, // usa page come 1-based già corretto
      x: Math.round(field.x),
      y: Math.round(field.y),
    }));
    const exportObj = {
      editorpdf_json: JSON.stringify([
        {
          Firma_Cliente: firmaClienteArr,
        },
      ]),
    };
    const dataStr = JSON.stringify(exportObj, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "firma-manuale.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [manualSignFields]);

  return {
    manualSignFields,
    addManualSignField,
    updateManualSignFieldValue,
    removeManualSignField,
    exportManualSignFields,
    setManualSignFields,
    updateManualSignFieldPosition, // <-- export
  };
};

export default useFirmaManuale;
