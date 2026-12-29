import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRightIcon,
  DownloadIcon,
  LockIcon,
  PenToolIcon,
  SquareIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";

const COLORS = [
  { id: "emerald", value: "#22c55e", label: "Emerald" },
  { id: "sky", value: "#38bdf8", label: "Sky" },
  { id: "amber", value: "#f59e0b", label: "Amber" },
  { id: "rose", value: "#f43f5e", label: "Rose" },
  { id: "violet", value: "#a78bfa", label: "Violet" },
  { id: "light", value: "#e5e7eb", label: "White" },
];

const TOOLS = [
  { id: "pen", label: "Pen", icon: PenToolIcon },
  { id: "rect", label: "Box", icon: SquareIcon },
  { id: "arrow", label: "Arrow", icon: ArrowUpRightIcon },
];

/**
 * Render a single vector stroke onto a 2D canvas context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ tool: string, color: string, width: number, points: Array<[number, number]> }} stroke
 */
function drawStroke(ctx, stroke) {
  const pts = stroke?.points;
  if (!Array.isArray(pts) || pts.length === 0) return;

  ctx.save();
  ctx.strokeStyle = stroke.color || "#22c55e";
  ctx.fillStyle = stroke.color || "#22c55e";
  ctx.lineWidth = stroke.width || 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (stroke.tool === "rect" && pts.length >= 2) {
    const [x1, y1] = pts[0];
    const [x2, y2] = pts[pts.length - 1];
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  } else if (stroke.tool === "arrow" && pts.length >= 2) {
    const [x1, y1] = pts[0];
    const [x2, y2] = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 10 + (stroke.width || 2);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 1) {
      ctx.lineTo(pts[0][0] + 0.5, pts[0][1] + 0.5);
    } else {
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

function WhiteboardPanel({
  strokes = [],
  isReadOnly = false,
  onAddStroke,
  onUndoStroke,
  onRequestClear,
}) {
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState(COLORS[0].value);
  const [strokeWidth, setStrokeWidth] = useState(2);

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const draftStrokeRef = useRef(null);
  const [canvasSize, setCanvasSize] = useState({ width: 600, height: 320 });

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);

    // Subtle architecture dot grid
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    const spacing = 22;
    for (let x = spacing; x < canvasSize.width; x += spacing) {
      for (let y = spacing; y < canvasSize.height; y += spacing) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    for (const s of strokes) {
      drawStroke(ctx, s);
    }
    if (draftStrokeRef.current) {
      drawStroke(ctx, draftStrokeRef.current);
    }
  }, [strokes, canvasSize]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    canvas.width = Math.max(1, Math.floor(canvasSize.width * dpr));
    canvas.height = Math.max(1, Math.floor(canvasSize.height * dpr));
    redraw();
  }, [canvasSize, redraw]);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    const rect = canvas.getBoundingClientRect();
    return [Math.round(e.clientX - rect.left), Math.round(e.clientY - rect.top)];
  };

  const handlePointerDown = (e) => {
    if (isReadOnly) return;
    const pt = getPoint(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    draftStrokeRef.current = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tool,
      color,
      width: strokeWidth,
      points: [pt],
    };
    redraw();
  };

  const handlePointerMove = (e) => {
    const draft = draftStrokeRef.current;
    if (!draft || isReadOnly) return;
    const pt = getPoint(e);
    if (draft.tool === "pen") {
      const last = draft.points[draft.points.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 2) {
        draft.points.push(pt);
        redraw();
      }
    } else {
      draft.points = [draft.points[0], pt];
      redraw();
    }
  };

  const finishStroke = () => {
    const draft = draftStrokeRef.current;
    if (!draft) return;
    draftStrokeRef.current = null;
    if (draft.points.length > 0) {
      onAddStroke?.(draft);
    }
    redraw();
  };

  const handleExportPng = () => {
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvasSize.width;
    exportCanvas.height = canvasSize.height;
    const ctx = exportCanvas.getContext?.("2d");
    if (!ctx) return;

    ctx.fillStyle = "#171212";
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    for (const s of strokes) {
      drawStroke(ctx, s);
    }

    const link = document.createElement("a");
    link.download = "livecodex-whiteboard.png";
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="h-full flex flex-col bg-base-200 min-h-0">
      {/* Whiteboard Toolbar */}
      <div className="px-3 py-2 bg-base-100 border-b border-base-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="join" role="group" aria-label="Whiteboard drawing tools">
            {TOOLS.map((t) => {
              const ToolIcon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setTool(t.id)}
                  title={t.label}
                  aria-label={t.label}
                  className={`join-item btn btn-xs gap-1 ${tool === t.id ? "btn-primary" : "btn-ghost"}`}
                >
                  <ToolIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 pl-1" role="group" aria-label="Stroke colors">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={isReadOnly}
                onClick={() => setColor(c.value)}
                aria-label={`Color ${c.label}`}
                title={c.label}
                className={`size-5 rounded-full transition-transform ${
                  color === c.value
                    ? "ring-2 ring-base-content scale-110"
                    : "opacity-80 hover:opacity-100"
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>

          <select
            aria-label="Stroke width"
            disabled={isReadOnly}
            value={strokeWidth}
            onChange={(e) => setStrokeWidth(Number(e.target.value))}
            className="select select-bordered select-xs w-16 ml-1"
          >
            <option value={2}>2px</option>
            <option value={4}>4px</option>
            <option value={6}>6px</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          {isReadOnly ? (
            <span className="badge badge-neutral badge-xs gap-1">
              <LockIcon className="size-3" />
              Read-only
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={onUndoStroke}
                disabled={strokes.length === 0}
                aria-label="Undo stroke"
                title="Undo last stroke"
                className="btn btn-ghost btn-xs btn-square"
              >
                <Undo2Icon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={onRequestClear}
                disabled={strokes.length === 0}
                aria-label="Clear whiteboard"
                title="Clear whiteboard"
                className="btn btn-ghost btn-xs btn-square text-error"
              >
                <Trash2Icon className="size-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportPng}
            disabled={strokes.length === 0}
            aria-label="Export whiteboard as PNG"
            title="Export diagram as PNG"
            className="btn btn-ghost btn-xs gap-1"
          >
            <DownloadIcon className="size-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>
        </div>
      </div>

      {/* Drawing Surface */}
      <div ref={containerRef} className="flex-1 relative min-h-[180px] overflow-hidden bg-base-300">
        <canvas
          ref={canvasRef}
          aria-label="Collaborative system design whiteboard"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          style={{ width: canvasSize.width, height: canvasSize.height }}
          className={`block touch-none ${isReadOnly ? "cursor-default" : "cursor-crosshair"}`}
        />

        {strokes.length === 0 && !isReadOnly && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="text-xs text-base-content/45 bg-base-100/70 px-3 py-1.5 rounded-full border border-base-300">
              Sketch system diagrams, trees, or flowcharts — synced live with all participants
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default WhiteboardPanel;
