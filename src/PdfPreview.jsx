import React from "react";
import { Box, Button, Typography, Paper } from "@mui/material";
import { Document, Page } from "react-pdf";
import { DndContext } from "@dnd-kit/core";
import DraggableField from "./DraggableField"; // Importa DraggableField dal nuovo file

const PdfPreview = ({
  memoizedPdfFile,
  numPages,
  onDocumentLoadSuccess,
  scale,
  setScale,
  fields,
  handleDragStart,
  handleDragEnd,
  updateFieldPosition,
  manualSignFields = [],
  updateManualSignFieldValue,
  manualSignMode = false, // nuovo prop
  onManualSignClick, // nuovo prop
}) => {
  // Gestione click per aggiunta firma manuale su pagina specifica
  const handlePageClick = (e, pageNumber) => {
    if (!manualSignMode || !onManualSignClick) return;
    e.stopPropagation(); // Previeni la propagazione del click

    // Calcola posizione relativa al box della pagina specifica
    const pageBox = e.currentTarget;
    const boundingRect = pageBox.getBoundingClientRect();
    const x = (e.clientX - boundingRect.left) / scale;
    const y = (e.clientY - boundingRect.top) / scale;

    onManualSignClick(x, y, pageNumber);
  };

  return (
    <Box sx={{ flex: 1 }}>
      <Paper
        sx={{
          p: 2,
          position: "relative",
          overflow: "auto",
          maxHeight: "800px",
        }}
      >
        <Typography variant="h6" gutterBottom>
          3. Preview e Posizionamento
        </Typography>{" "}
        <Box
          sx={{
            position: "relative",
            display: "inline-block",
            cursor: manualSignMode ? "copy" : "default",
          }}
        >
          <Document
            file={memoizedPdfFile}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={<Typography>Caricamento PDF...</Typography>}
            error={
              <Typography color="error">
                Errore nel caricamento del PDF
              </Typography>
            }
          >
            {/* Renderizza tutte le pagine in scroll verticale */}
            {Array.from(new Array(numPages), (el, index) => (
              <Box
                key={`page_${index + 1}`}
                sx={{
                  position: "relative",
                  mb: 3,
                  border: "2px solid #e0e0e0",
                  borderRadius: 2,
                  boxShadow: 2,
                  background: "#fff",
                  p: 1,
                  mt: index > 0 ? 6 : 0, // gap visivo tra le pagine
                  cursor: manualSignMode ? "copy" : "default",
                }}
                data-page-index={index}
                onClick={(e) => handlePageClick(e, index + 1)}
              >
                <Page
                  pageNumber={index + 1}
                  scale={scale}
                  renderAnnotationLayer={false}
                  renderTextLayer={false}
                />
                {/* Campi trascinabili per questa pagina specifica */}
                <DndContext
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                >
                  {fields
                    .filter((field) => field.page === index)
                    .map((field) => (
                      <DraggableField
                        key={field.id}
                        field={field}
                        scale={scale}
                        onPositionUpdate={updateFieldPosition}
                      />
                    ))}
                  {/* Renderizza le textarea delle firme manuali come DraggableField */}{" "}
                  {manualSignFields
                    .filter((field) => (field.page ?? 0) === index + 1)
                    .map((field) => (
                      <DraggableField
                        key={field.id}
                        field={field}
                        scale={scale}
                        onChange={updateManualSignFieldValue}
                        manualSignMode={manualSignMode}
                      />
                    ))}
                </DndContext>
              </Box>
            ))}
          </Document>
        </Box>
        {/* Controlli zoom */}
        <Box sx={{ mt: 2, display: "flex", gap: 1, alignItems: "center" }}>
          <Button
            size="small"
            onClick={() => setScale((s) => Math.max(0.5, s - 0.1))}
          >
            Zoom -
          </Button>
          <Typography variant="body2">{Math.round(scale * 100)}%</Typography>
          <Button
            size="small"
            onClick={() => setScale((s) => Math.min(2, s + 0.1))}
          >
            Zoom +
          </Button>
          <Typography variant="body2" sx={{ ml: 2 }}>
            Pagine: {numPages}
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default PdfPreview;
