import React from "react";
import { Box, Typography } from "@mui/material";
import { useDraggable } from "@dnd-kit/core";

const DraggableField = ({ field, scale, onPositionUpdate }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: field.id,
    });

  const style = {
    position: "absolute",
    left: field.x * scale,
    top: field.y * scale,
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
      : undefined,
    border: field.isExisting
      ? "2px dashed #1976d2"
      : field.type === "signature"
      ? "2px dashed #ed6c02"
      : "2px dashed #ed6c02",
    backgroundColor: field.isExisting
      ? "rgba(25, 118, 210, 0.1)"
      : field.type === "signature"
      ? "rgba(237, 108, 2, 0.1)"
      : "rgba(237, 108, 2, 0.1)",
    padding: "4px 8px",
    cursor: "move",
    borderRadius: "4px",
    fontSize: "12px",
    minWidth: field.type === "signature" ? "150px" : "100px",
    minHeight: field.type === "signature" ? "50px" : "auto",
    textAlign: "center",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 1,
  };

  return (
    <Box
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      sx={{
        "&:hover": {
          backgroundColor: field.isExisting
            ? "rgba(25, 118, 210, 0.2)"
            : field.type === "signature"
            ? "rgba(237, 108, 2, 0.2)"
            : "rgba(237, 108, 2, 0.2)",
        },
      }}
    >
      {field.type === "signature" && field.signatureData ? (
        <img
          src={field.signatureData}
          alt="Firma"
          style={{
            maxWidth: "100%",
            maxHeight: "100%",
            objectFit: "contain",
          }}
        />
      ) : (
        <Typography variant="caption" noWrap>
          {field.value || field.name}
        </Typography>
      )}
    </Box>
  );
};

export default DraggableField;
