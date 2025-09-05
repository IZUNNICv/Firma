import { useCallback } from "react";

/**
 * Hook per gestire il salvataggio della firma nei campi esistenti (Firma_Cliente_1, Firma_Operatore_1, Firma_digitale)
 * o l'aggiunta di un nuovo campo firma se non esistono.
 *
 * Gestisce automaticamente i suffissi aggiunti dal PDF (#0, #1, ecc.) utilizzando startsWith.
 * - signatureType 'cliente': trova e popola TUTTI i campi che iniziano con "Firma_Cliente_1"
 * - signatureType 'operatore': trova e popola TUTTI i campi che iniziano con "Firma_Operatore_1"
 * Ordine di priorità: 1) Campi specifici per tipo, 2) Firma_Cliente_1 (fallback), 3) Firma_digitale
 *
 * @param {Array} fields - Lista dei campi estratti/aggiunti
 * @param {Function} updateFieldValue - Funzione per aggiornare il valore di un campo
 * @param {Function} updateFieldSignatureData - Funzione per aggiornare la signatureData di un campo
 * @param {Function} setFields - Setter diretto per i campi (aggiunta nuovo campo)
 * @returns {Function} handleSignatureSave - Funzione da usare per salvare la firma (signatureDataURL, signatureType)
 */
const useSalvaFirma = (
  fields,
  updateFieldValue,
  updateFieldSignatureData,
  setFields
) => {
  const handleSignatureSave = useCallback(
    (signatureDataURL, signatureType = "cliente") => {
      let updated = false;

      // Se il tipo è 'cliente', cerca e aggiorna TUTTI i campi Firma_Cliente_1
      if (signatureType === "cliente") {
        const firmaClienteFields = fields.filter(
          (f) => f.isExisting && f.name.startsWith("Firma_Cliente")
        );

        if (firmaClienteFields.length > 0) {
          firmaClienteFields.forEach((field) => {
            updateFieldValue(field.id, "[firma]");
            if (typeof updateFieldSignatureData === "function") {
              updateFieldSignatureData(field.id, signatureDataURL);
            }
          });
          updated = true;
        }
      }

      // Se il tipo è 'operatore', cerca e aggiorna TUTTI i campi Firma_Operatore_1
      if (signatureType === "operatore") {
        const firmaOperatoreFields = fields.filter(
          (f) => f.isExisting && f.name.startsWith("Firma_Operatore_1")
        );

        if (firmaOperatoreFields.length > 0) {
          firmaOperatoreFields.forEach((field) => {
            updateFieldValue(field.id, "[firma]");
            if (typeof updateFieldSignatureData === "function") {
              updateFieldSignatureData(field.id, signatureDataURL);
            }
          });
          updated = true;
          console.log(
            `Firma salvata in ${firmaOperatoreFields.length} campi Firma_Operatore_1`
          );
        }
      }

      // Se non è 'cliente' o non sono stati trovati campi cliente, usa la logica standard
      if (!updated) {
        // Cerca TUTTI i campi esistenti che iniziano con 'Firma_Cliente_1' (gestisce suffissi come #0, #1, ecc.)
        const firmaClienteFields = fields.filter(
          (f) => f.isExisting && f.name.startsWith("Firma_Cliente")
        );
        // Cerca anche un campo esistente che inizi con 'Firma_digitale'
        const firmaDigitaleIndex = fields.findIndex(
          (f) => f.isExisting && f.name.startsWith("Firma_digitale")
        );

        // Prova prima con Firma_Cliente_1 (priorità più alta) - aggiorna TUTTI i campi trovati
        if (firmaClienteFields.length > 0) {
          firmaClienteFields.forEach((field) => {
            updateFieldValue(field.id, "[firma]");
            if (typeof updateFieldSignatureData === "function") {
              updateFieldSignatureData(field.id, signatureDataURL);
            }
          });
          updated = true;
        }
        // Se non trovato, prova con Firma_digitale
        else if (firmaDigitaleIndex !== -1) {
          updateFieldValue(fields[firmaDigitaleIndex].id, "[firma]");
          if (typeof updateFieldSignatureData === "function") {
            updateFieldSignatureData(
              fields[firmaDigitaleIndex].id,
              signatureDataURL
            );
          }
          updated = true;
        }
      }
      if (!updated) {
        // Comportamento standard: aggiungi nuovo campo firma
        const newSignatureField = {
          id: `signature_${Date.now()}`,
          name: `Firma_${
            fields.filter((f) => f.type === "signature").length + 1
          }`,
          value: "Firma",
          x: 100,
          y: 100 + fields.length * 40,
          page: 0,
          width: 200,
          height: 80,
          isExisting: false,
          type: "signature",
          signatureData: signatureDataURL,
        };
        if (typeof setFields === "function") {
          setFields((prev) => [...prev, newSignatureField]);
        }
      }
    },
    [fields, updateFieldValue, updateFieldSignatureData, setFields]
  );

  return handleSignatureSave;
};

export default useSalvaFirma;
