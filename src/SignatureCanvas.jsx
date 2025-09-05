import React, {
  useRef,
  useEffect,
  forwardRef,
  useImperativeHandle,
  useState,
} from "react";
import {
  Box,
  Button,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";

const SignatureCanvas = forwardRef(({ onSave, onCancel }, ref) => {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef(null);
  const [alignment, setAlignment] = useState("cliente");

  const handleChange = (event, newAlignment) => {
    if (newAlignment !== null) {
      setAlignment(newAlignment);
    }
  };

  useImperativeHandle(ref, () => ({
    getSignatureDataURL: () => {
      if (canvasRef.current) {
        return canvasRef.current.toDataURL("image/png");
      }
      return "";
    },
    clear: () => {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          ctx.clearRect(
            0,
            0,
            canvasRef.current.width,
            canvasRef.current.height
          );
        }
      }
    },
    isEmpty: () => {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          const imageData = ctx.getImageData(
            0,
            0,
            canvasRef.current.width,
            canvasRef.current.height
          );
          return imageData.data.every((pixel) => pixel === 0 || pixel === 255);
        }
      }
      return true;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Configurazione canvas
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round"; // Gestione eventi mouse
    const startDrawing = (e) => {
      isDrawing.current = true;
      const rect = canvas.getBoundingClientRect();
      lastPoint.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const draw = (e) => {
      if (!isDrawing.current || !lastPoint.current) return;

      const rect = canvas.getBoundingClientRect();
      const currentPoint = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      ctx.beginPath();
      ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
      ctx.lineTo(currentPoint.x, currentPoint.y);
      ctx.stroke();

      lastPoint.current = currentPoint;
    };

    const stopDrawing = () => {
      isDrawing.current = false;
      lastPoint.current = null;
    };

    // Gestione eventi touch per mobile
    const handleTouchStart = (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      isDrawing.current = true;
      lastPoint.current = {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    };

    const handleTouchMove = (e) => {
      e.preventDefault();
      if (!isDrawing.current || !lastPoint.current) return;

      const touch = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      const currentPoint = {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };

      ctx.beginPath();
      ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
      ctx.lineTo(currentPoint.x, currentPoint.y);
      ctx.stroke();

      lastPoint.current = currentPoint;
    };

    const handleTouchEnd = (e) => {
      e.preventDefault();
      isDrawing.current = false;
      lastPoint.current = null;
    };

    // Aggiungi event listeners
    canvas.addEventListener("mousedown", startDrawing);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDrawing);
    canvas.addEventListener("mouseout", stopDrawing);

    canvas.addEventListener("touchstart", handleTouchStart);
    canvas.addEventListener("touchmove", handleTouchMove);
    canvas.addEventListener("touchend", handleTouchEnd);

    return () => {
      canvas.removeEventListener("mousedown", startDrawing);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDrawing);
      canvas.removeEventListener("mouseout", stopDrawing);

      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchmove", handleTouchMove);
      canvas.removeEventListener("touchend", handleTouchEnd);
    };
  }, []);
  const handleSave = () => {
    if (canvasRef.current) {
      const dataURL = canvasRef.current.toDataURL("image/png");
      onSave(dataURL, alignment);
    }
  };

  const handleClear = () => {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      }
    }
  };
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Disegna la tua firma
      </Typography>

      <Box sx={{ display: "flex", justifyContent: "center", mb: 2 }}>
        <ToggleButtonGroup
          color="primary"
          value={alignment}
          exclusive
          onChange={handleChange}
          aria-label="Platform"
        >
          <ToggleButton value="cliente">Cliente</ToggleButton>
          <ToggleButton value="operatore">Operatore</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <Box
        sx={{
          border: "2px dashed #ccc",
          borderRadius: 2,
          mb: 2,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#fafafa",
        }}
      >
        <canvas
          ref={canvasRef}
          width={400}
          height={150}
          style={{
            cursor: "crosshair",
            touchAction: "none",
          }}
        />
      </Box>

      <Box sx={{ display: "flex", gap: 2, justifyContent: "flex-end" }}>
        <Button variant="outlined" onClick={handleClear}>
          Cancella
        </Button>
        <Button variant="outlined" onClick={onCancel}>
          Annulla
        </Button>
        <Button variant="contained" onClick={handleSave}>
          Salva Firma
        </Button>
      </Box>
    </Box>
  );
});

SignatureCanvas.displayName = "SignatureCanvas";

export default SignatureCanvas;
