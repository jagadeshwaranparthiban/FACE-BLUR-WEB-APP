import { useState, useRef, useCallback, useEffect } from "react";

// Add to your index.html <head>:
// <link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Mono:wght@400;500&display=swap" rel="stylesheet">

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FaceBlur() {
  const [inputFile, setInputFile] = useState(null);
  const [inputUrl, setInputUrl] = useState(null);
  const [outputUrl, setOutputUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [intensity, setIntensity] = useState(51);
  const [toast, setToast] = useState({ msg: "", type: "", visible: false });
  const [mode, setMode] = useState("upload"); // "upload" | "webcam"
  const fileInputRef = useRef(null);
  const toastTimer = useRef(null);

  const isVideo = inputFile?.type.startsWith("video/") ?? false;

  const showToast = (msg, type = "error") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, type, visible: true });
    toastTimer.current = setTimeout(
      () => setToast((t) => ({ ...t, visible: false })),
      3200
    );
  };

  const handleFile = useCallback((file) => {
    if (!file) return;
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (!isImg && !isVid) { showToast("Please upload an image or video file."); return; }
    const maxSize = isVid ? 500 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxSize) { showToast(`File too large — max ${isVid ? "500 MB" : "15 MB"}.`); return; }
    setInputFile(file);
    setInputUrl(URL.createObjectURL(file));
    setOutputUrl(null);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  }, [handleFile]);

  const handleBlur = async () => {
    if (!inputFile) return;
    setLoading(true);
    setOutputUrl(null);
    try {
      const form = new FormData();
      const isVid = inputFile.type.startsWith("video/");
      if (isVid) {
        form.append("video", inputFile);
        form.append("intensity", intensity);
        const res = await fetch("http://localhost:5000/blur/video", { method: "POST", body: form });
        if (!res.ok) throw new Error(`Server error: ${res.status}`);

        const blob = await res.blob();
        const videoBlob = new Blob([blob], { type: "video/mp4" });
        setOutputUrl(URL.createObjectURL(videoBlob));

        showToast("Video face blurring complete!", "success");
      } else {
        form.append("image", inputFile);
        form.append("intensity", intensity);
        const res = await fetch("http://localhost:5000/blur", { method: "POST", body: form });
        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        const blob = await res.blob();
        setOutputUrl(URL.createObjectURL(blob));
        showToast("Face blurring complete!", "success");
      }
    } catch (err) {
      showToast(err.message || "Failed to connect to backend.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!outputUrl) return;
    const a = document.createElement("a");
    a.href = outputUrl;
    const ext = isVideo ? (inputFile?.name.split(".").pop() || "mp4") : "png";
    a.download = `blurred_${inputFile?.name || `output.${ext}`}`;
    a.click();
  };

  const handleReset = () => {
    setInputFile(null);
    setInputUrl(null);
    setOutputUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-[#09090f] text-[#f0f0f8] flex flex-col font-mono relative overflow-hidden">
      {/* Ambient glows */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -top-1/3 -left-1/4 w-1/2 h-1/2 rounded-full bg-[#e8ff47]/[0.03] blur-[120px]" />
        <div className="absolute -bottom-1/3 -right-1/6 w-1/2 h-1/2 rounded-full bg-[#47c8ff]/[0.04] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      {/* HEADER */}
      <header className="relative z-10 flex items-center justify-between px-10 py-5 border-b border-white/[0.06] bg-[#09090f]/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#e8ff47] flex items-center justify-center text-lg select-none">👁</div>
          <span className="text-xl font-extrabold tracking-tight" style={{ fontFamily: "'Syne', sans-serif" }}>
            Face<span className="text-[#e8ff47]">Blur</span>
          </span>
        </div>
        <span className="text-[10px] tracking-[2px] uppercase text-white/30 border border-white/[0.08] rounded-full px-3 py-1">
          Privacy Tool
        </span>
      </header>

      {/* MAIN */}
      <main className="relative z-[5] flex-1 flex flex-col gap-8 px-10 py-10">
        {/* Hero */}
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight mb-2" style={{ fontFamily: "'Syne', sans-serif" }}>
            Blur Faces <em className="not-italic text-[#e8ff47]">Instantly</em>
          </h1>
          <p className="text-xs tracking-wide text-white/30">Upload · Process · Download — no data stored</p>
        </div>

        {/* Mode Toggle */}
        <div className="flex items-center justify-center">
          <div className="flex items-center gap-1 bg-[#111118] border border-white/[0.07] rounded-xl p-1">
            <button
              onClick={() => setMode("upload")}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-[11px] font-semibold tracking-widest uppercase transition-all duration-200
                ${mode === "upload" ? "bg-[#e8ff47] text-[#09090f] shadow-[0_2px_12px_rgba(232,255,71,0.25)]" : "text-white/35 hover:text-white/60"}`}
            >
              📁 Upload
            </button>
            <button
              onClick={() => setMode("webcam")}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-[11px] font-semibold tracking-widest uppercase transition-all duration-200
                ${mode === "webcam" ? "bg-[#47c8ff] text-[#09090f] shadow-[0_2px_12px_rgba(71,200,255,0.25)]" : "text-white/35 hover:text-white/60"}`}
            >
              📷 Webcam
            </button>
          </div>
        </div>

        {/* Panels */}
        {mode === "webcam" ? (
          <WebcamBlur intensity={intensity} setIntensity={setIntensity} />
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">

          {/* INPUT PANEL */}
          <Panel
            dot="yellow"
            label="Input"
            status={inputFile ? formatBytes(inputFile.size) : "awaiting upload"}
            toolbar={
              <div className="flex flex-col gap-3 w-full">
                {/* Intensity Slider */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] tracking-[2px] uppercase text-white/35">Blur Intensity</span>
                    <span className="text-[11px] font-semibold text-[#e8ff47] tabular-nums">{intensity}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="101"
                    value={intensity}
                    onChange={(e) => setIntensity(Number(e.target.value))}
                    className="w-full h-1 appearance-none rounded-full cursor-pointer
                      [&::-webkit-slider-thumb]:appearance-none
                      [&::-webkit-slider-thumb]:w-4
                      [&::-webkit-slider-thumb]:h-4
                      [&::-webkit-slider-thumb]:rounded-full
                      [&::-webkit-slider-thumb]:bg-[#e8ff47]
                      [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(232,255,71,0.6)]
                      [&::-webkit-slider-thumb]:border-2
                      [&::-webkit-slider-thumb]:border-[#09090f]
                      [&::-webkit-slider-thumb]:hover:scale-110
                      [&::-moz-range-thumb]:w-4
                      [&::-moz-range-thumb]:h-4
                      [&::-moz-range-thumb]:rounded-full
                      [&::-moz-range-thumb]:bg-[#e8ff47]
                      [&::-moz-range-thumb]:border-2
                      [&::-moz-range-thumb]:border-[#09090f]
                      [&::-moz-range-thumb]:shadow-[0_0_8px_rgba(232,255,71,0.6)]"
                    style={{
                      background: `linear-gradient(to right, #e8ff47 ${((intensity - 1) / 100) * 100}%, rgba(255,255,255,0.1) ${((intensity - 1) / 100) * 100}%)`,
                    }}
                  />
                  <div className="flex justify-between text-[9px] text-white/20 tracking-widest uppercase">
                    <span>Low</span>
                    <span>High</span>
                  </div>
                </div>

                {/* File name + Button row */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-white/30 truncate max-w-[180px]">
                    {inputFile ? inputFile.name : "No file selected"}
                  </span>
                  <button
                    onClick={handleBlur}
                    disabled={!inputFile || loading}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#e8ff47] text-[#09090f] text-[11px] font-semibold tracking-widest uppercase transition-all duration-200 hover:-translate-y-px hover:shadow-[0_6px_28px_rgba(232,255,71,0.35)] active:translate-y-0 disabled:opacity-40 disabled:cursor-not-allowed disabled:translate-y-0 disabled:shadow-none"
                  >
                    {loading ? (
                      <><span className="w-3 h-3 rounded-full border-2 border-[#09090f] border-t-transparent animate-spin" />Processing</>
                    ) : (
                      <>⚡ Blur Faces</>
                    )}
                  </button>
                </div>
              </div>
            }
          >
            {inputUrl ? (
              <div className="relative w-full h-full flex items-center justify-center">
                {isVideo ? (
                  <video
                    src={inputUrl}
                    controls
                    width="100%"
                    className="max-w-full max-h-[340px] rounded-lg shadow-[0_8px_40px_rgba(0,0,0,0.5)]"
                  />
                ) : (
                  <img src={inputUrl} alt="Input" className="max-w-full max-h-[340px] object-contain rounded-lg shadow-[0_8px_40px_rgba(0,0,0,0.5)]" />
                )}
                <button
                  onClick={handleReset}
                  className="absolute top-2 right-2 w-7 h-7 rounded-md border border-white/10 bg-black/70 backdrop-blur text-white/40 text-sm flex items-center justify-center hover:text-white hover:border-[#e8ff47]/60 transition-all"
                >✕</button>
              </div>
            ) : (
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`relative w-full min-h-[280px] flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed text-center px-8 py-10 cursor-pointer transition-all duration-200
                  ${dragOver ? "border-[#e8ff47] bg-[#e8ff47]/5" : "border-white/10 hover:border-[#e8ff47]/50 hover:bg-[#e8ff47]/[0.02]"}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <span className={`text-4xl transition-all duration-200 ${dragOver ? "scale-110" : "opacity-40"}`}>
                  {dragOver ? "📂" : "📷"}
                </span>
                <div>
                  <p className="text-sm font-bold mb-1" style={{ fontFamily: "'Syne', sans-serif" }}>Drop image or video here</p>
                  <p className="text-xs text-white/30 leading-relaxed">or click to browse your files<br />Images: JPG, PNG, WEBP · Videos: MP4, MOV, AVI</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tracking-widest uppercase text-[#e8ff47] border border-[#e8ff47]/30 px-3 py-1 rounded-full">img 15 MB</span>
                  <span className="text-[10px] tracking-widest uppercase text-[#47c8ff] border border-[#47c8ff]/30 px-3 py-1 rounded-full">video 500 MB</span>
                </div>
              </div>
            )}
          </Panel>

          {/* OUTPUT PANEL */}
          <Panel
            dot="blue"
            label="Output"
            status={outputUrl ? "ready" : loading ? "processing…" : "pending"}
            toolbar={
              <>
                <span className="text-[11px] text-white/30 truncate max-w-[180px]">
                  {outputUrl ? `blurred_${inputFile?.name || (isVideo ? "output.mp4" : "output.png")}` : "—"}
                </span>
                <div className="flex gap-2">
                  {outputUrl && (
                    <button
                      onClick={handleReset}
                      className="px-4 py-2.5 rounded-lg border border-white/10 text-white/40 text-[11px] tracking-widest uppercase hover:text-white hover:border-[#47c8ff]/50 hover:bg-[#47c8ff]/5 transition-all"
                    >↺ Reset</button>
                  )}
                  <button
                    onClick={handleDownload}
                    disabled={!outputUrl}
                    className="px-5 py-2.5 rounded-lg bg-[#e8ff47] text-[#09090f] text-[11px] font-semibold tracking-widest uppercase transition-all hover:-translate-y-px hover:shadow-[0_6px_24px_rgba(232,255,71,0.3)] disabled:opacity-30 disabled:cursor-not-allowed disabled:translate-y-0"
                  >↓ Download</button>
                </div>
              </>
            }
          >
            {loading ? (
              <div className="flex flex-col items-center gap-5">
                <div className="w-12 h-12 rounded-full border-2 border-white/10 border-t-[#e8ff47] animate-spin" />
                <div className="w-28 h-0.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full w-2/5 bg-[#e8ff47] rounded-full animate-[slideBar_1.2s_ease-in-out_infinite]" />
                </div>
                <p className="text-[10px] tracking-[3px] uppercase text-white/30 animate-pulse">
                  {isVideo ? "Processing video…" : "Detecting faces"}
                </p>
              </div>
            ) : outputUrl ? (
              <div className="relative w-full flex items-center justify-center animate-[fadeIn_0.4s_ease_forwards]">
                {isVideo ? (
                  <video
                    src={outputUrl}
                    controls
                    className="max-w-full max-h-[340px] rounded-lg shadow-[0_8px_40px_rgba(0,0,0,0.5)]"
                  />
                ) : (
                  <img src={outputUrl} alt="Blurred output" className="max-w-full max-h-[340px] object-contain rounded-lg shadow-[0_8px_40px_rgba(0,0,0,0.5)]" />
                )}
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[10px] tracking-[2px] uppercase text-[#2ed573] border border-[#2ed573]/30 bg-[#2ed573]/10 px-3 py-1 rounded-full whitespace-nowrap">
                  ✓ faces blurred
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center px-8">
                <span className="text-4xl opacity-20">🔒</span>
                <p className="text-xs text-white/25 leading-relaxed">Your blurred image or video<br />will appear here</p>
              </div>
            )}
          </Panel>
        </div>
        )}
      </main>

      {/* TOAST */}
      <div
        className={`fixed bottom-7 left-1/2 z-50 flex items-center gap-3 px-5 py-3 rounded-xl border backdrop-blur-md text-xs tracking-wide shadow-[0_8px_32px_rgba(0,0,0,0.4)] whitespace-nowrap transition-all duration-300
          ${toast.visible ? "-translate-x-1/2 translate-y-0 opacity-100" : "-translate-x-1/2 translate-y-16 opacity-0 pointer-events-none"}
          ${toast.type === "success" ? "border-[#2ed573]/40 text-[#2ed573] bg-[#111118]/90" : "border-[#ff4757]/40 text-[#ff4757] bg-[#111118]/90"}`}
      >
        <span>{toast.type === "success" ? "✓" : "⚠"}</span>
        {toast.msg}
      </div>

      <style>{`
        @keyframes slideBar {
          0%   { transform: translateX(-200%); }
          100% { transform: translateX(350%); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(0.97); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}


function WebcamBlur({ intensity, setIntensity }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [active, setActive] = useState(false);
  const [fps, setFps] = useState(0);
  const [faceCount, setFaceCount] = useState(0);
  const [error, setError] = useState(null);
  const streamRef = useRef(null);
  const loopRef = useRef(null);
  const processingRef = useRef(false);
  const lastFpsTime = useRef(Date.now());
  const frameCountRef = useRef(0);

  const stopWebcam = useCallback(() => {
    cancelAnimationFrame(loopRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setFps(0);
    setFaceCount(0);
    processingRef.current = false;
  }, []);

  const startWebcam = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
    } catch (e) {
      setError("Camera access denied. Please allow camera permissions.");
    }
  }, []);

  useEffect(() => {
    if (!active) return;

    const captureCanvas = document.createElement("canvas");

    const loop = async () => {
      const video = videoRef.current;
      const outCanvas = canvasRef.current;
      if (!video || !outCanvas || video.readyState < 2) {
        loopRef.current = requestAnimationFrame(loop);
        return;
      }

      if (!processingRef.current) {
        processingRef.current = true;

        captureCanvas.width = video.videoWidth;
        captureCanvas.height = video.videoHeight;
        const ctx = captureCanvas.getContext("2d");
        ctx.drawImage(video, 0, 0);

        captureCanvas.toBlob(async (blob) => {
          try {
            const res = await fetch(
              `http://localhost:5000/blur/realtime?intensity=${intensity}`,
              { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg" } }
            );
            if (res.ok) {
              const imgBlob = await res.blob();
              const url = URL.createObjectURL(imgBlob);
              const img = new Image();
              img.onload = () => {
                const oc = canvasRef.current;
                if (oc) {
                  oc.width = img.width;
                  oc.height = img.height;
                  oc.getContext("2d").drawImage(img, 0, 0);
                }
                URL.revokeObjectURL(url);
              };
              img.src = url;

              // FPS counter
              frameCountRef.current++;
              const now = Date.now();
              if (now - lastFpsTime.current >= 1000) {
                setFps(frameCountRef.current);
                frameCountRef.current = 0;
                lastFpsTime.current = now;
              }
            }
          } catch (_) {}
          processingRef.current = false;
        }, "image/jpeg", 0.8);
      }

      loopRef.current = requestAnimationFrame(loop);
    };

    loopRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(loopRef.current);
  }, [active, intensity]);

  useEffect(() => () => stopWebcam(), [stopWebcam]);

  return (
    <div className="flex flex-col gap-6 flex-1">
      {/* Webcam panel — full width */}
      <div className="flex flex-col bg-[#111118] border border-white/[0.07] rounded-xl overflow-hidden min-h-[500px] hover:border-white/[0.12] transition-colors duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] bg-[#1a1a24] flex-shrink-0">
          <div className="flex items-center gap-2.5 text-[10px] tracking-[2px] uppercase text-white/35 font-medium">
            <span className={`w-1.5 h-1.5 rounded-full transition-all ${active ? "bg-[#ff4757] shadow-[0_0_8px_#ff4757] animate-pulse" : "bg-white/20"}`} />
            Live Webcam
          </div>
          <div className="flex items-center gap-3">
            {active && (
              <>
                <span className="text-[10px] text-[#2ed573] tracking-wide">{fps} fps</span>
                <span className="text-[10px] text-white/25 tracking-wide">
                  {faceCount > 0 ? `${faceCount} face${faceCount > 1 ? "s" : ""} detected` : "scanning…"}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col lg:flex-row gap-6 p-6">
          {/* Video feed (raw) */}
          <div className="flex-1 flex flex-col gap-2">
            <span className="text-[10px] tracking-[2px] uppercase text-white/25">Raw Feed</span>
            <div className="relative flex-1 bg-black/40 rounded-xl overflow-hidden flex items-center justify-center min-h-[280px]">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`w-full h-full object-cover rounded-xl ${active ? "" : "opacity-0"}`}
              />
              {!active && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <span className="text-4xl opacity-20">📷</span>
                  <p className="text-xs text-white/25">Camera not started</p>
                </div>
              )}
            </div>
          </div>

          {/* Blurred output */}
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[10px] tracking-[2px] uppercase text-white/25">Blurred Output</span>
              {active && <span className="text-[9px] text-[#47c8ff]/60 tracking-wide">· real-time</span>}
            </div>
            <div className="relative flex-1 bg-black/40 rounded-xl overflow-hidden flex items-center justify-center min-h-[280px]">
              <canvas
                ref={canvasRef}
                className={`w-full h-full object-cover rounded-xl ${active ? "" : "opacity-0"}`}
              />
              {!active && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <span className="text-4xl opacity-20">🔒</span>
                  <p className="text-xs text-white/25">Blurred feed appears here</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 px-5 py-4 border-t border-white/[0.06] bg-[#1a1a24] flex-shrink-0">
          {/* Intensity slider */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] tracking-[2px] uppercase text-white/35">Blur Intensity</span>
              <span className="text-[11px] font-semibold text-[#47c8ff] tabular-nums">{intensity}</span>
            </div>
            <input
              type="range"
              min="1"
              max="101"
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full h-1 appearance-none rounded-full cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-[#47c8ff]
                [&::-webkit-slider-thumb]:shadow-[0_0_8px_rgba(71,200,255,0.6)]
                [&::-webkit-slider-thumb]:border-2
                [&::-webkit-slider-thumb]:border-[#09090f]
                [&::-webkit-slider-thumb]:hover:scale-110
                [&::-moz-range-thumb]:w-4
                [&::-moz-range-thumb]:h-4
                [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:bg-[#47c8ff]
                [&::-moz-range-thumb]:border-2
                [&::-moz-range-thumb]:border-[#09090f]"
              style={{
                background: `linear-gradient(to right, #47c8ff ${((intensity - 1) / 100) * 100}%, rgba(255,255,255,0.1) ${((intensity - 1) / 100) * 100}%)`,
              }}
            />
            <div className="flex justify-between text-[9px] text-white/20 tracking-widest uppercase">
              <span>Low</span>
              <span>High</span>
            </div>
          </div>

          {/* Error + Start/Stop */}
          <div className="flex items-center justify-between gap-3">
            {error ? (
              <span className="text-[11px] text-[#ff4757]">⚠ {error}</span>
            ) : (
              <span className="text-[11px] text-white/25">
                {active ? "Faces are being blurred in real-time" : "Start camera to begin live blurring"}
              </span>
            )}
            <button
              onClick={active ? stopWebcam : startWebcam}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-[11px] font-semibold tracking-widest uppercase transition-all duration-200 hover:-translate-y-px flex-shrink-0
                ${active
                  ? "bg-[#ff4757]/20 text-[#ff4757] border border-[#ff4757]/40 hover:bg-[#ff4757]/30"
                  : "bg-[#47c8ff] text-[#09090f] hover:shadow-[0_6px_28px_rgba(71,200,255,0.35)]"
                }`}
            >
              {active ? "⏹ Stop" : "▶ Start Camera"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Panel({ dot, label, status, toolbar, children }) {
  const dotClass =
    dot === "yellow"
      ? "bg-[#e8ff47] shadow-[0_0_8px_#e8ff47]"
      : "bg-[#47c8ff] shadow-[0_0_8px_#47c8ff]";

  return (
    <div className="flex flex-col bg-[#111118] border border-white/[0.07] rounded-xl overflow-hidden min-h-[440px] hover:border-white/[0.12] transition-colors duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] bg-[#1a1a24] flex-shrink-0">
        <div className="flex items-center gap-2.5 text-[10px] tracking-[2px] uppercase text-white/35 font-medium">
          <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
          {label}
        </div>
        <span className="text-[10px] text-white/25 tracking-wide">{status}</span>
      </div>

      {/* Body */}
      <div className="flex-1 flex items-center justify-center p-6">{children}</div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-t border-white/[0.06] bg-[#1a1a24] flex-shrink-0">
        {toolbar}
      </div>
    </div>
  );
}