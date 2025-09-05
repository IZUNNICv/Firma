import React from "react";
import {
  Box,
  Button,
  Typography,
  Paper,
  Card,
  CardContent,
  IconButton,
  TextField,
} from "@mui/material";
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  GetApp as DownloadIcon,
} from "@mui/icons-material";

const FieldsPanel = ({
  fields,
  addSignatureField,
  removeField,
  updateFieldValue,
  generatePdf,
  loading,
  originalPdfData,
  addManualSign, // nuovo prop
  exportManualSignFields, // nuovo prop
  manualSignFields = [], // <-- aggiungi manualSignFields
  updateManualSignFieldValue, // <-- aggiungi updateManualSignFieldValue
  removeManualSignField, // <-- aggiungi removeManualSignField
  onSaveManualFieldsToPdf, // <-- nuova prop per salvare firme manuali su PDF
  onRemoveAllAcroforms, // <-- nuova prop per cancellare tutti gli acroform
}) => (
  <Box sx={{ flex: { xs: "1", md: "0 0 400px" } }}>
    <Paper sx={{ p: 2, height: "fit-content" }}>
      <Typography variant="h6" gutterBottom>
        2. Gestisci Campi
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mb: 2 }}>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={addSignatureField}
          fullWidth
          sx={{ color: "#ed6c02", borderColor: "#ed6c02" }}
        >
          Aggiungi Firma
        </Button>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={() => addManualSign && addManualSign()}
          fullWidth
          sx={{ color: "#1976d2", borderColor: "#1976d2" }}
        >
          Aggiungi Firma Manuale
        </Button>
        <Button
          variant="outlined"
          startIcon={<DownloadIcon />}
          onClick={exportManualSignFields}
          fullWidth
          sx={{ color: "#1976d2", borderColor: "#1976d2" }}
        >
          Esporta Firma Manuale (JSON)
        </Button>
        <Button
          variant="outlined"
          color="error"
          onClick={onRemoveAllAcroforms}
          fullWidth
          sx={{ borderColor: "#d32f2f", color: "#d32f2f" }}
        >
          Cancella Acroform
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={onSaveManualFieldsToPdf}
          fullWidth
          sx={{ mt: 1 }}
        >
          Salva Firma Manuale su PDF
        </Button>
      </Box>
      {/* Lista dei campi */}
      <Box sx={{ maxHeight: "600px", overflowY: "auto" }}>
        {/* Mostra solo una volta ogni campo: se è in fields non mostrarlo anche in manualSignFields */}
        {fields.map((field) => (
          <Card key={field.id} sx={{ mb: 2 }}>
            <CardContent sx={{ pb: "16px !important" }}>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
                  {field.isExisting
                    ? "📄"
                    : field.type === "signature"
                    ? "✍️"
                    : "✏️"}{" "}
                  {field.name}
                </Typography>
                {!field.isExisting && (
                  <IconButton
                    size="small"
                    onClick={() => removeField(field.id)}
                    color="error"
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>
              {(field.type === "text" || field.isExisting) && (
                <TextField
                  fullWidth
                  size="small"
                  value={field.value}
                  onChange={(e) => updateFieldValue(field.id, e.target.value)}
                  placeholder="Inserisci valore..."
                  variant="outlined"
                />
              )}
              {field.type === "signature" && (
                <Box
                  sx={{
                    p: 1,
                    border: "1px dashed #ed6c02",
                    borderRadius: 1,
                    backgroundColor: "rgba(237, 108, 2, 0.05)",
                    textAlign: "center",
                  }}
                >
                  <Typography variant="caption" color="textSecondary">
                    Firma salvata
                  </Typography>
                </Box>
              )}
              {/* Renderizza textarea per le firme manuali */}
              {field.type === "manual-sign" && (
                <textarea
                  value={field.value}
                  onChange={(e) => updateFieldValue(field.id, e.target.value)}
                  style={{
                    width: "100%",
                    minHeight: 40,
                    resize: "vertical",
                    fontSize: 14,
                    border: "2px dashed #1976d2",
                    background: "rgba(25,118,210,0.08)",
                    borderRadius: 4,
                    padding: 4,
                  }}
                  placeholder="Firma manuale..."
                />
              )}
              <Typography
                variant="caption"
                color="textSecondary"
                sx={{ mt: 1, display: "block" }}
              >
                Pos: ({Math.round(field.x)}, {Math.round(field.y)})
                {field.isExisting
                  ? " - Campo esistente"
                  : field.type === "signature"
                  ? " - Firma"
                  : field.type === "manual-sign"
                  ? " - Firma manuale"
                  : " - Campo aggiunto"}
              </Typography>
            </CardContent>
          </Card>
        ))}
        {manualSignFields &&
          manualSignFields.length > 0 &&
          manualSignFields
            .filter((manualField) => !fields.some((f) => f.id === manualField.id))
            .map((field) => (
              <Card key={field.id} sx={{ mb: 2 }}>
                <CardContent sx={{ pb: "16px !important" }}>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                    <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
                      ✏️ Firma_Cliente
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={() => removeManualSignField(field.id)}
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <textarea
                    value={field.value}
                    onChange={(e) =>
                      updateManualSignFieldValue(field.id, e.target.value)
                    }
                    style={{
                      width: "100%",
                      minHeight: 40,
                      resize: "vertical",
                      fontSize: 14,
                      border: "2px dashed #1976d2",
                      background: "rgba(25,118,210,0.08)",
                      borderRadius: 4,
                      padding: 4,
                    }}
                    placeholder="Firma manuale..."
                  />
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    sx={{ mt: 1, display: "block" }}
                  >
                    Pos: ({Math.round(field.x)}, {Math.round(field.y)}) - Firma
                    manuale
                  </Typography>
                </CardContent>
              </Card>
            ))}
      </Box>
      {/* Pulsante generazione PDF */}
      <Button
        variant="contained"
        color="success"
        startIcon={<DownloadIcon />}
        onClick={generatePdf}
        disabled={loading || fields.length === 0 || !originalPdfData}
        fullWidth
        sx={{ mt: 2 }}
      >
        Genera PDF
      </Button>
    </Paper>
  </Box>
);

export default FieldsPanel;
