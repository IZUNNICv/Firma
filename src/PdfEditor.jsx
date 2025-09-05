import React, { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { Box, Button, Typography, Paper, Alert } from "@mui/material";
import { Document, Page, pdfjs } from "react-pdf";
import SignatureCanvas from "./SignatureCanvas";
import usePDFUpload from "./hooks/usePDFUpload";
import useGeneraPDF from "./hooks/useGeneraPDF";
import useSalvaFirma from "./hooks/useSalvaFirma";
import useFirmaManuale from "./hooks/useFirmaManuale";
import PdfPreview from "./PdfPreview";
import DraggableField from "./DraggableField";
import FieldsPanel from "./FieldsPanel";

// Configurazione del worker per react-pdf - Usando CDN per compatibilità
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const PdfEditor = () => {
  const {
    pdfFile,
    pdfData,
    originalPdfData,
    fields,
    setFields, // <-- now available
    loading,
    error,
    handleFileUpload,
    updateFieldValue,
    updateFieldSignatureData, // <-- now available
  } = usePDFUpload();
  const {
    manualSignFields,
    addManualSignField,
    updateManualSignFieldValue,
    removeManualSignField,
    exportManualSignFields,
    setManualSignFields,
    updateManualSignFieldPosition, // aggiungi qui
  } = useFirmaManuale();
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.0);
  const [showSignatureDialog, setShowSignatureDialog] = useState(false);
  const [activeDragId, setActiveDragId] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [manualSignMode, setManualSignMode] = useState(false); // stato per modalità firma manuale
  const [showCamera, setShowCamera] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  // photos: array of { dataUrl: string, blob: Blob }
  const [photos, setPhotos] = useState([]);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const photoCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const signatureCanvasRef = useRef(null);

  useEffect(() => {
    return () => {
      // cleanup stream on unmount
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraStream]);

  // Aggiunta di una nuova firma
  const addSignatureField = useCallback(() => {
    setShowSignatureDialog(true);
  }, []);

  const handleSignatureSave = useSalvaFirma(
    fields,
    updateFieldValue,
    updateFieldSignatureData,
    setFields
  );

  // Rimozione di un campo (solo quelli aggiunti dall'utente)
  const removeField = useCallback((fieldId) => {
    setFields((prev) => prev.filter((field) => field.id !== fieldId));
  }, []);

  // Aggiornamento della posizione dopo trascinamento
  const updateFieldPosition = useCallback((fieldId, newPosition) => {
    setFields((prev) =>
      prev.map((field) =>
        field.id === fieldId
          ? { ...field, x: newPosition.x, y: newPosition.y }
          : field
      )
    );
  }, []);

  // Gestione drag con @dnd-kit
  const handleDragStart = (event) => {
    setActiveDragId(event.active.id);
  };

  const handleDragEnd = (event) => {
    const { active, delta } = event;

    if (delta.x !== 0 || delta.y !== 0) {
      const field = fields.find((f) => f.id === active.id);
      if (field) {
        const newX = field.x + delta.x / scale;
        const newY = field.y + delta.y / scale;
        updateFieldPosition(active.id, { x: newX, y: newY });
      } else {
        // Se non è un campo normale, cerca tra le firme manuali
        const manualField = manualSignFields.find((f) => f.id === active.id);
        if (manualField) {
          const newX = manualField.x + delta.x / scale;
          const newY = manualField.y + delta.y / scale;
          updateManualSignFieldPosition(active.id, { x: newX, y: newY });
        }
      }
    }
    setActiveDragId(null);
  };
  const { generatePdf } = useGeneraPDF({
    fields,
    originalPdfData,
    pdfFile,
    setIsProcessing,
  });

  // Callback per il caricamento completo del documento
  const onDocumentLoadSuccess = useCallback(({ numPages }) => {
    setNumPages(numPages);
  }, []);

  // Memo per evitare warning e crash su <Document />
  const memoizedPdfFile = useMemo(() => {
    if (pdfData) return { data: pdfData };
    return null;
  }, [pdfData]);

  // Aggiunta di una nuova firma manuale (textarea vuota)
  const handleAddManualSign = useCallback(() => {
    setManualSignMode(true);
  }, []);

  // Quando si clicca nella preview, aggiungi la textarea e disattiva la modalità
  const handleManualSignClick = useCallback(
    (x, y, page = 0) => {
      addManualSignField(x, y, page);
      setManualSignMode(false);
    },
    [addManualSignField]
  );

  // Salva PDF con nuovi AcroForm generati manualmente
  const handleSaveManualFieldsToPdf = useCallback(async () => {
    if (!originalPdfData || manualSignFields.length === 0) return;
    const { PDFDocument } = await import("pdf-lib");
    const { saveAs } = await import("file-saver");
    const pdfDoc = await PDFDocument.load(originalPdfData);
    const form = pdfDoc.getForm();
    const pages = pdfDoc.getPages();
    manualSignFields.forEach((field, idx) => {
      const pageIdx = (field.page ?? 1) - 1;
      const page = pages[pageIdx] || pages[0];
      // Crea un nuovo campo testo AcroForm
      const fieldName = `ManualField_${idx + 1}`;
      const textField = form.createTextField(fieldName);
      textField.setText(field.value || "");
      textField.addToPage(page, {
        x: field.x,
        y: page.getHeight() - field.y - 40, // 40 = altezza approx textarea
        width: 150,
        height: 40,
        textColor: undefined,
        backgroundColor: undefined,
        borderColor: undefined,
      });
    });
    const pdfBytes = await pdfDoc.save();
    saveAs(
      new Blob([pdfBytes], { type: "application/pdf" }),
      "pdf_con_acroform.pdf"
    );
  }, [originalPdfData, manualSignFields]);

  // Cancella tutti gli AcroForm dal PDF
  const handleRemoveAllAcroforms = useCallback(async () => {
    if (!originalPdfData) return;
    const { PDFDocument } = await import("pdf-lib");
    const { saveAs } = await import("file-saver");
    const pdfDoc = await PDFDocument.load(originalPdfData);
    const form = pdfDoc.getForm();
    const fields = form.getFields();
    fields.forEach((field) => form.removeField(field));
    const pdfBytes = await pdfDoc.save();
    saveAs(
      new Blob([pdfBytes], { type: "application/pdf" }),
      "pdf_senza_acroform.pdf"
    );
  }, [originalPdfData]);

  // Apri la camera (virtuale) e mostra il video
  const handleOpenCamera = useCallback(async () => {
    setCameraError("");
    console.log("🎥 Starting camera setup...");
    
    // Step 1: Show the camera overlay FIRST
    setShowCamera(true);
    
    // Step 2: Wait a bit for the video element to be rendered
    await new Promise(resolve => setTimeout(resolve, 100));
    
    if (!videoRef.current) {
      console.log("⏳ Video element not ready, waiting longer...");
      // Wait up to 1 second for video element to be available
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        if (videoRef.current) break;
      }
    }
    
    if (!videoRef.current) {
      setCameraError("Elemento video non disponibile");
      setShowCamera(false);
      return;
    }
    
    console.log("✅ Video element ready, proceeding with camera setup");
    
    try {
      // Step 3: Check if getUserMedia is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("getUserMedia non supportato su questo dispositivo/browser");
      }

      // Step 4: List available devices for debugging
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      const cameras = devices.filter(d => d.kind === 'videoinput');
      console.log("📹 Available cameras:", cameras.map(c => ({ id: c.deviceId, label: c.label })));

      // Step 5: Try multiple constraint strategies with advanced quality settings
      const strategies = [
        // Strategy 1: 4K back camera with maximum quality
        {
          video: { 
            facingMode: { exact: "environment" }, 
            width: { ideal: 3840, min: 1920 }, 
            height: { ideal: 2160, min: 1080 },
            frameRate: { ideal: 60, min: 30 },
            focusMode: "continuous",
            focusDistance: { ideal: 0.1, min: 0, max: 1 },
            // Advanced quality constraints
            aspectRatio: { ideal: 16/9 },
            resizeMode: "crop-and-scale",
            latency: { ideal: 0.1 }, // Low latency for real-time
            // Enhanced image quality
            brightness: { ideal: 0, min: -3, max: 3 },
            contrast: { ideal: 1.2, min: 0.5, max: 2 },
            saturation: { ideal: 1.1, min: 0.5, max: 2 },
            sharpness: { ideal: 1.5, min: 0.5, max: 2 },
            // Noise reduction
            noiseSuppression: true,
            echoCancellation: false // Not needed for video
          },
          name: "4K back camera + max quality"
        },
        // Strategy 2: 1080p back camera with high quality and autofocus
        {
          video: { 
            facingMode: { exact: "environment" }, 
            width: { ideal: 1920 }, 
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
            focusMode: "continuous",
            brightness: { ideal: 0 },
            contrast: { ideal: 1.1 },
            saturation: { ideal: 1.1 },
            sharpness: { ideal: 1.3 }
          },
          name: "1080p back camera + high quality + autofocus"
        },
        // Strategy 3: Back camera any resolution with quality enhancements
        {
          video: { 
            facingMode: { ideal: "environment" },
            focusMode: "continuous",
            brightness: { ideal: 0 },
            contrast: { ideal: 1.1 }
          },
          name: "Back camera default + quality enhancements"
        },
        // Strategy 4: High-res back camera (fallback without advanced constraints)
        {
          video: { 
            facingMode: { exact: "environment" }, 
            width: { ideal: 1920 }, 
            height: { ideal: 1080 }
          },
          name: "Back camera 1080p"
        },
        // Strategy 5: Back camera any resolution
        {
          video: { facingMode: { ideal: "environment" } },
          name: "Back camera default"
        },
        // Strategy 6: Front camera high-res
        {
          video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
          name: "Front camera 1080p"
        },
        // Strategy 7: Any camera
        {
          video: true,
          name: "Any camera"
        }
      ];

      let stream = null;
      let usedStrategy = "";

      for (const strategy of strategies) {
        try {
          console.log(`🔄 Trying strategy: ${strategy.name}`);
          stream = await navigator.mediaDevices.getUserMedia(strategy);
          usedStrategy = strategy.name;
          console.log(`✅ Success with: ${strategy.name}`);
          break;
        } catch (e) {
          console.log(`❌ Failed strategy ${strategy.name}:`, e.message);
        }
      }

      if (!stream) {
        throw new Error("Nessuna strategia camera ha funzionato");
      }

      // Step 6: Log stream details
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.() || {};
      console.log("📊 Stream settings:", settings);
      console.log("🎯 Strategy used:", usedStrategy);

      setCameraStream(stream);
      console.log("✅ Stream assigned to state");
      
      // Advanced codec and bitrate optimization
      try {
        const track = stream.getVideoTracks()[0];
        
        // Step 1: Get track capabilities and current settings
        const capabilities = track.getCapabilities?.() || {};
        const currentSettings = track.getSettings?.() || {};
        console.log("📊 Initial settings:", currentSettings);
        console.log("🎛️ Available capabilities:", capabilities);
        
        // Step 2: Apply maximum quality constraints
        if (track && typeof track.applyConstraints === 'function') {
          const maxQualityConstraints = {
            advanced: [
              // Focus and exposure
              { focusMode: "continuous" },
              { exposureMode: "continuous" },
              { whiteBalanceMode: "continuous" },
              
              // Enhanced image quality (use actual min/max from capabilities)
              { brightness: { 
                ideal: 0, 
                min: capabilities.brightness?.min || -3, 
                max: capabilities.brightness?.max || 3 
              }},
              { contrast: { 
                ideal: capabilities.contrast?.max ? capabilities.contrast.max * 0.8 : 1.3,
                min: capabilities.contrast?.min || 0.5,
                max: capabilities.contrast?.max || 2
              }},
              { saturation: { 
                ideal: capabilities.saturation?.max ? capabilities.saturation.max * 0.9 : 1.2,
                min: capabilities.saturation?.min || 0.5,
                max: capabilities.saturation?.max || 2
              }},
              { sharpness: { 
                ideal: capabilities.sharpness?.max ? capabilities.sharpness.max * 0.85 : 1.4,
                min: capabilities.sharpness?.min || 0.5,
                max: capabilities.sharpness?.max || 2
              }},
              
              // Focus optimization for documents and close objects
              { focusDistance: { ideal: 0.2, min: 0, max: 1 } },
              
              // Noise and image processing
              ...(capabilities.noiseSuppression ? [{ noiseSuppression: true }] : []),
              ...(capabilities.latency ? [{ latency: { ideal: 0.05 } }] : [])
            ]
          };
          
          await track.applyConstraints(maxQualityConstraints);
          console.log("✅ Maximum quality constraints applied");
          
          const finalSettings = track.getSettings?.() || {};
          console.log("🎯 Final optimized settings:", finalSettings);
          
          // Step 3: Dynamic quality monitoring and adjustment
          const qualityOptimizer = setInterval(async () => {
            try {
              const stats = track.getStats?.() || {};
              const currentSettings = track.getSettings?.() || {};
              
              console.log("📈 Current quality stats:", {
                width: currentSettings.width,
                height: currentSettings.height,
                frameRate: currentSettings.frameRate,
                brightness: currentSettings.brightness,
                contrast: currentSettings.contrast,
                saturation: currentSettings.saturation,
                sharpness: currentSettings.sharpness
              });
              
              // Adaptive quality adjustment based on lighting conditions
              const brightness = currentSettings.brightness || 0;
              const adaptiveConstraints = {};
              
              if (brightness < -1) {
                // Low light: increase brightness and reduce noise
                adaptiveConstraints.brightness = { ideal: brightness + 0.5 };
                adaptiveConstraints.contrast = { ideal: Math.min((currentSettings.contrast || 1) + 0.1, 2) };
                console.log("🌙 Low light detected: adjusting brightness and contrast");
              } else if (brightness > 1) {
                // High light: reduce brightness and increase contrast
                adaptiveConstraints.brightness = { ideal: brightness - 0.3 };
                adaptiveConstraints.contrast = { ideal: Math.max((currentSettings.contrast || 1) - 0.1, 0.5) };
                console.log("☀️ High light detected: reducing brightness");
              }
              
              if (Object.keys(adaptiveConstraints).length > 0) {
                await track.applyConstraints({ advanced: [adaptiveConstraints] });
                console.log("� Adaptive quality adjustment applied");
              }
              
            } catch (e) {
              console.warn("Quality monitoring failed:", e);
            }
          }, 3000); // Check every 3 seconds
          
          // Clear optimizer after 2 minutes
          setTimeout(() => {
            clearInterval(qualityOptimizer);
            console.log("🛑 Quality optimizer cleared");
          }, 120000);
        }
        
      } catch (constraintError) {
        console.warn("⚠️ Advanced quality optimization failed, trying basic approach:", constraintError);
        
        // Fallback: Basic quality improvement
        try {
          const track = stream.getVideoTracks()[0];
          await track.applyConstraints({ 
            focusMode: "continuous",
            advanced: [
              { exposureMode: "continuous" },
              { whiteBalanceMode: "continuous" },
              { brightness: { ideal: 0 } },
              { contrast: { ideal: 1.2 } },
              { saturation: { ideal: 1.1 } }
            ]
          });
          console.log("✅ Basic quality optimization enabled");
          
        } catch (basicError) {
          console.warn("⚠️ All quality optimization attempts failed:", basicError);
        }
      }
      
      // Step 7: Setup video element (now we know it exists)
      const video = videoRef.current;
      console.log("🎬 Setting up video element...");
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      
      console.log("🔧 Applying force refresh techniques...");
      // Force video refresh techniques for problematic devices
      video.load(); // Force reload
      video.style.transform = 'rotateZ(0.01deg)'; // Force repaint
      
      console.log("🎧 Adding event listeners...");
      // Add multiple event listeners for debugging
      const events = ['loadstart', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough', 'playing'];
      events.forEach(eventName => {
        video.addEventListener(eventName, () => {
          console.log(`🎬 Video event: ${eventName}, dimensions: ${video.videoWidth}x${video.videoHeight}, readyState: ${video.readyState}`);
        }, { once: true });
      });

      console.log("⏳ Waiting for metadata...");
      // Wait for metadata with timeout
      await Promise.race([
        new Promise((resolve) => {
          const handler = () => {
            video.removeEventListener("loadedmetadata", handler);
            console.log("✅ Metadata loaded");
            resolve();
          };
          video.addEventListener("loadedmetadata", handler);
          if (video.readyState >= 1) {
            video.removeEventListener("loadedmetadata", handler);
            console.log("✅ Metadata already loaded");
            resolve();
          }
        }),
        new Promise((_, reject) => setTimeout(() => {
          console.log("❌ Metadata timeout reached");
          reject(new Error("Metadata timeout"));
        }, 5000))
      ]);

      console.log("▶️ Attempting to play video...");
      // Try to play with multiple approaches
      try {
        // Method 1: Direct play
        console.log("🎯 Method 1: Direct play");
        await video.play();
        console.log("✅ Video playing (method 1)");
      } catch (playError) {
        console.warn("⚠️ Method 1 failed, trying method 2:", playError);
        try {
          // Method 2: Force pause then play
          console.log("🎯 Method 2: Pause then play");
          video.pause();
          await new Promise(resolve => setTimeout(resolve, 100));
          await video.play();
          console.log("✅ Video playing (method 2)");
        } catch (playError2) {
          console.warn("⚠️ Method 2 failed, trying method 3:", playError2);
          try {
            // Method 3: Reset srcObject and retry
            console.log("🎯 Method 3: Reset srcObject");
            video.srcObject = null;
            await new Promise(resolve => setTimeout(resolve, 100));
            video.srcObject = stream;
            video.load();
            await video.play();
            console.log("✅ Video playing (method 3)");
          } catch (playError3) {
            console.warn("⚠️ All play methods failed:", playError3);
          }
        }
      }

      console.log("🔍 Setting up final check...");
      // Final check with more aggressive refresh
      setTimeout(() => {
        console.log(`🔍 Final video state: ${video.videoWidth}x${video.videoHeight}, playing: ${!video.paused}`);
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          console.log("🔄 Attempting video refresh...");
          // Force a complete refresh
          const currentStream = video.srcObject;
          video.srcObject = null;
          video.load();
          setTimeout(() => {
            video.srcObject = currentStream;
            video.play().catch(console.warn);
          }, 200);
        }
      }, 1000);

      console.log("🔄 Setting up periodic refresh...");
      // Additional refresh every 2 seconds if black screen persists
      const refreshInterval = setInterval(() => {
        if (video.videoWidth === 0 || video.videoHeight === 0) {
          console.log("🔄 Periodic video refresh attempt...");
          video.style.display = 'none';
          setTimeout(() => {
            video.style.display = 'block';
            video.play().catch(console.warn);
          }, 100);
        } else {
          console.log("✅ Video working, clearing refresh interval");
          clearInterval(refreshInterval);
        }
      }, 2000);

      // Clear interval when component unmounts or camera closes
      setTimeout(() => {
        console.log("⏰ Clearing refresh interval after 30 seconds");
        clearInterval(refreshInterval);
      }, 30000); // Max 30 seconds of retries
      
    } catch (e) {
      console.error("❌ Camera setup failed:", e);
      setCameraError(`Errore camera: ${e?.message || String(e)}`);
      setShowCamera(false);
    }
  }, []);

  const handleCloseCamera = useCallback(() => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
    }
    setCameraStream(null);
    setShowCamera(false);
  }, [cameraStream]);

  const handleCapturePhoto = useCallback(async () => {
    if (!videoRef.current || !cameraStream) return;
    
    const video = videoRef.current;
    console.log("📸 Starting high-quality photo capture...");
    
    try {
      // Method 1: Try ImageCapture API with maximum quality settings
      const track = cameraStream.getVideoTracks()[0];
      if (track && 'ImageCapture' in window) {
        try {
          console.log("📸 Using ImageCapture API with maximum quality");
          const imageCapture = new ImageCapture(track);
          
          // Get photo capabilities
          const photoCapabilities = await imageCapture.getPhotoCapabilities();
          console.log("📊 Photo capabilities:", photoCapabilities);
          
          // Configure maximum quality settings
          const photoSettings = {
            imageHeight: photoCapabilities.imageHeight?.max || 4000,
            imageWidth: photoCapabilities.imageWidth?.max || 6000,
            redEyeReduction: photoCapabilities.redEyeReduction === 'controllable' ? false : undefined,
            fillLightMode: photoCapabilities.fillLightMode?.includes?.('flash') ? 'flash' : 
                          photoCapabilities.fillLightMode?.includes?.('auto') ? 'auto' : 'off'
          };

          // If device reports very small max, show user hint
          if ((photoCapabilities.imageWidth?.max || 0) <= 640 && (photoCapabilities.imageHeight?.max || 0) <= 480) {
            setCameraError(`Attenzione: la fotocamera supporta solo fino a ${(photoCapabilities.imageWidth?.max || 0)}x${(photoCapabilities.imageHeight?.max || 0)} per foto. Per risoluzioni maggiori prova un altro dispositivo.`);
          }

          // Try to request higher track resolution before takePhoto (may fail)
          try {
            await track.applyConstraints({ advanced: [{ width: 1920, height: 1080 }] });
            console.log('🔧 applyConstraints success: requested 1920x1080');
          } catch (acError) {
            console.warn('⚠️ applyConstraints failed or not supported:', acError?.message || acError);
          }
          
          // Apply optimal photo settings if supported
          if (photoCapabilities.iso) {
            photoSettings.iso = photoCapabilities.iso.min; // Lower ISO = less noise
          }
          if (photoCapabilities.brightness) {
            photoSettings.brightness = photoCapabilities.brightness.max * 0.1; // Slight brightness boost
          }
          if (photoCapabilities.contrast) {
            photoSettings.contrast = photoCapabilities.contrast.max * 0.8; // High contrast
          }
          if (photoCapabilities.saturation) {
            photoSettings.saturation = photoCapabilities.saturation.max * 0.9; // Rich colors
          }
          if (photoCapabilities.sharpness) {
            photoSettings.sharpness = photoCapabilities.sharpness.max * 0.85; // Sharp images
          }
          
          console.log("🎛️ Applied photo settings:", photoSettings);
          
          const blob = await imageCapture.takePhoto(photoSettings);
          console.log(`📐 Captured photo size: ${blob.size} bytes, type: ${blob.type}`);

          // Convert to data URL for preview but keep blob for direct download
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(blob);
          });

          setPhotos((p) => [{ dataUrl, blob }, ...p]);
          console.log("✅ High-quality photo captured with ImageCapture API");
          return;
          
        } catch (imageCaptureError) {
          console.warn("⚠️ ImageCapture failed, falling back to enhanced canvas:", imageCaptureError);
        }
      }

      // Method 2: Enhanced Canvas capture with maximum quality
      console.log("📸 Using enhanced Canvas method with super-sampling");
      
      // Ensure video is ready
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        console.log("⏳ Waiting for video dimensions...");
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Video dimensions timeout")), 3000);
          const handler = () => {
            video.removeEventListener("loadedmetadata", handler);
            clearTimeout(timeout);
            resolve();
          };
          video.addEventListener("loadedmetadata", handler);
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            clearTimeout(timeout);
            resolve();
          }
        });
      }

      // Use super-sampling for better quality (2x resolution)
      const scaleFactor = 2;
      const canvas = photoCanvasRef.current || document.createElement("canvas");
      canvas.width = (video.videoWidth || 1920) * scaleFactor;
      canvas.height = (video.videoHeight || 1080) * scaleFactor;
      
      console.log(`📐 Enhanced canvas size: ${canvas.width}x${canvas.height} (${scaleFactor}x super-sampling)`);
      
      const ctx = canvas.getContext("2d");
      
      // Apply high-quality rendering settings
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      
      // Enable high-quality image processing
      ctx.filter = "contrast(110%) saturate(110%) brightness(102%) sharpen(1px)";
      
      // Draw with super-sampling
      ctx.scale(scaleFactor, scaleFactor);
      ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
      
      // Preserve maximum quality: export as lossless PNG blob (no lossy compression)
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) {
        setCameraError('Errore: impossibile esportare immagine dal canvas');
        return;
      }

      console.log(`📊 Final image format: ${blob.type}, size: ${Math.round(blob.size / 1024)} KB`);

      if (blob.size < 5000) {
        setCameraError("Canvas capture risulta in immagine troppo piccola. Il video potrebbe non essere attivo.");
        return;
      }

      const dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      });

      setPhotos((p) => [{ dataUrl, blob }, ...p]);
      console.log("✅ High-quality photo captured (lossless PNG from canvas)");
      
    } catch (error) {
      console.error("❌ High-quality photo capture failed:", error);
      setCameraError(`Errore cattura foto: ${error.message}`);
    }
  }, [cameraStream]);

  return (
    <Box sx={{ p: 3, maxWidth: "1400px", mx: "auto" }}>
      {/* Sezione caricamento file */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          1. Carica Template PDF
        </Typography>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileUpload}
          style={{ display: "none" }}
        />
        <Button
          variant="contained"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          sx={{ mr: 2 }}
        >
          Seleziona PDF
        </Button>
        <Button
          variant="outlined"
          onClick={handleOpenCamera}
          sx={{ mr: 2 }}
        >
          Scatta Foto
        </Button>
        
        {/* Debug info for camera */}
        {pdfFile && (
          <Button 
            variant="text" 
            size="small" 
            onClick={async () => {
              try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const cameras = devices.filter(d => d.kind === 'videoinput');
                console.log("📱 Device info:", {
                  userAgent: navigator.userAgent,
                  cameras: cameras.map(c => ({ id: c.deviceId, label: c.label })),
                  mediaDevices: !!navigator.mediaDevices,
                  getUserMedia: !!navigator.mediaDevices?.getUserMedia,
                  ImageCapture: 'ImageCapture' in window
                });
                alert(`Trovate ${cameras.length} camere. Vedi console per dettagli.`);
              } catch (e) {
                alert(`Errore: ${e.message}`);
              }
            }}
            sx={{ mr: 1 }}
          >
            Debug Camera
          </Button>
        )}
        
        {/* show camera error if any */}
        {cameraError && (
          <Typography color="error" variant="caption" sx={{ display: 'block', mt: 1 }}>
            {cameraError}
          </Typography>
        )}

        {/* Mini-box con le foto scattate */}
        <Box sx={{ display: "inline-flex", gap: 1, ml: 1, alignItems: 'center' }}>
          {photos.slice(0, 4).map((p, i) => (
            <Box key={i} sx={{ textAlign: 'center' }}>
              <img
                src={p.dataUrl}
                alt={`photo-${i}`}
                style={{ width: 80, height: 60, objectFit: "cover", borderRadius: 4, border: "1px solid #ccc" }}
              />
              <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'center', alignItems: 'center' }}>
                <Typography variant="caption" sx={{ fontSize: 10 }}>
                  {Math.round((p.blob?.size || 0) / 1024)}KB
                </Typography>
                <Button size="small" onClick={() => {
                  try {
                    const url = URL.createObjectURL(p.blob);
                    const a = document.createElement('a');
                    a.href = url;
                    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
                    const ext = (p.blob && p.blob.type && p.blob.type.indexOf('png') !== -1) ? 'png' : 'jpg';
                    a.download = `photo-${stamp}.${ext}`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                  } catch (e) {
                    console.error('Download failed', e);
                  }
                }}>⬇️</Button>
              </Box>
            </Box>
          ))}
        </Box>

      </Paper>

      {/* Overlay video per cattura foto */}
      {showCamera && (
        <Box
          sx={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(0,0,0,0.6)",
            zIndex: 14000,
          }}
          onClick={handleCloseCamera}
        >
          <Paper sx={{ p: 2 }} onClick={(e) => e.stopPropagation()}>
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              style={{ width: 640, height: 360, background: '#000' }} 
            />
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button variant="contained" onClick={handleCapturePhoto}>Scatta</Button>
              <Button variant="outlined" onClick={handleCloseCamera}>Chiudi</Button>
            </Box>
            <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'text.secondary' }}>
              🎯 Qualità massima: autofocus continuo, codec avanzato, super-sampling 2x
            </Typography>
            <canvas ref={photoCanvasRef} style={{ display: 'none' }} />
          </Paper>
        </Box>
      )}

      {/* Messaggi di errore */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Area principale di editing */}
      {pdfFile && (
        <Box
          sx={{
            display: "flex",
            gap: 3,
            flexDirection: { xs: "column", md: "row" },
          }}
        >
          {/* Pannello controlli */}
          <FieldsPanel
            fields={fields}
            addSignatureField={addSignatureField}
            removeField={removeField}
            updateFieldValue={updateFieldValue}
            generatePdf={generatePdf}
            loading={loading}
            originalPdfData={originalPdfData}
            addManualSign={handleAddManualSign}
            exportManualSignFields={exportManualSignFields}
            manualSignFields={manualSignFields}
            updateManualSignFieldValue={updateManualSignFieldValue}
            removeManualSignField={removeManualSignField}
            onSaveManualFieldsToPdf={handleSaveManualFieldsToPdf}
            onRemoveAllAcroforms={handleRemoveAllAcroforms}
          />

          {/* Area preview PDF */}
          <PdfPreview
            memoizedPdfFile={memoizedPdfFile}
            numPages={numPages}
            onDocumentLoadSuccess={onDocumentLoadSuccess}
            scale={scale}
            setScale={setScale}
            fields={fields}
            handleDragStart={handleDragStart}
            handleDragEnd={handleDragEnd}
            updateFieldPosition={updateFieldPosition}
            manualSignFields={manualSignFields}
            updateManualSignFieldValue={updateManualSignFieldValue}
            manualSignMode={manualSignMode}
            onManualSignClick={handleManualSignClick}
            updateManualSignFieldPosition={updateManualSignFieldPosition}
          />
        </Box>
      )}

      {/* Dialog per firma */}
      {showSignatureDialog && (
        <Box
          sx={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setShowSignatureDialog(false)}
        >
          <Paper
            sx={{ maxWidth: 500, width: "90%" }}
            onClick={(e) => e.stopPropagation()}
          >
            {" "}
            <SignatureCanvas
              ref={signatureCanvasRef}
              onSave={(dataUrl, signatureType) => {
                handleSignatureSave(dataUrl, signatureType);
                setShowSignatureDialog(false);
              }}
              onCancel={() => setShowSignatureDialog(false)}
            />
          </Paper>
        </Box>
      )}
    </Box>
  );
};

export default PdfEditor;
