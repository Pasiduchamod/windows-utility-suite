import { ToolDefinition } from "../../types/tool";

interface ToolOptionsPanelProps {
  tool: ToolDefinition;
  options: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}

const inputCls =
  "w-full h-8 px-2.5 text-xs rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-accent-500";
const labelCls = "block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1";

export function ToolOptionsPanel({ tool, options, onChange }: ToolOptionsPanelProps) {
  switch (tool.id) {
    case "pdf.split":
      return (
        <div>
          <label className={labelCls}>Page range (optional — leave blank to split every page into a ZIP)</label>
          <input
            type="text"
            placeholder="e.g. 1-3, 5"
            value={String(options.pages ?? "")}
            onChange={(e) => onChange({ pages: e.target.value })}
            className={inputCls}
          />
        </div>
      );

    case "pdf.remove-pages":
    case "pdf.extract-pages":
      return (
        <div>
          <label className={labelCls}>
            Pages to {tool.id === "pdf.remove-pages" ? "remove" : "extract"} (1-indexed)
          </label>
          <input
            type="text"
            placeholder="e.g. 1, 3-5"
            value={String(options.pages ?? "")}
            onChange={(e) => onChange({ pages: e.target.value })}
            className={inputCls}
          />
        </div>
      );

    case "pdf.reorder-pages":
      return (
        <div>
          <label className={labelCls}>New page order (comma-separated 1-indexed numbers)</label>
          <input
            type="text"
            placeholder="e.g. 3, 1, 2"
            value={String(options.pages ?? "")}
            onChange={(e) => onChange({ pages: e.target.value })}
            className={inputCls}
          />
        </div>
      );

    case "pdf.rotate":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Rotation angle (clockwise)</label>
            <select
              value={String(options.angle ?? 90)}
              onChange={(e) => onChange({ angle: Number(e.target.value) })}
              className={inputCls}
            >
              <option value="90">90° clockwise</option>
              <option value="180">180°</option>
              <option value="270">270° (90° counter-clockwise)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Pages (optional — blank = all pages)</label>
            <input
              type="text"
              placeholder="e.g. 1-2, 4"
              value={String(options.pages ?? "")}
              onChange={(e) => onChange({ pages: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "pdf.compress":
      return (
        <div>
          <label className={labelCls}>Compression profile</label>
          <select
            value={String(options.compression ?? "balanced")}
            onChange={(e) => onChange({ compression: e.target.value })}
            className={inputCls}
          >
            <option value="balanced">Balanced (deflate streams + garbage collect)</option>
            <option value="high">High (aggressive cleanup + linearize)</option>
          </select>
        </div>
      );

    case "pdf.to-jpg":
      return (
        <div>
          <label className={labelCls}>Render resolution (DPI)</label>
          <select
            value={String(options.dpi ?? 150)}
            onChange={(e) => onChange({ dpi: Number(e.target.value) })}
            className={inputCls}
          >
            <option value="96">96 DPI (Small / Screen)</option>
            <option value="150">150 DPI (Standard)</option>
            <option value="200">200 DPI (High)</option>
            <option value="300">300 DPI (Print Quality)</option>
          </select>
        </div>
      );

    case "pdf.page-numbers":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Position</label>
            <select
              value={String(options.position ?? "bottom-center")}
              onChange={(e) => onChange({ position: e.target.value })}
              className={inputCls}
            >
              <option value="bottom-center">Bottom center</option>
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
              <option value="top-right">Top right</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Start number</label>
            <input
              type="number"
              min={1}
              value={Number(options.start_number ?? 1)}
              onChange={(e) => onChange({ start_number: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Font size (pt)</label>
            <input
              type="number"
              min={6}
              max={36}
              value={Number(options.font_size ?? 11)}
              onChange={(e) => onChange({ font_size: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "pdf.watermark":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={labelCls}>Watermark text</label>
            <input
              type="text"
              placeholder="CONFIDENTIAL"
              value={String(options.text ?? "CONFIDENTIAL")}
              onChange={(e) => onChange({ text: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Opacity (0.05–1.0)</label>
            <input
              type="number"
              step="0.05"
              min={0.05}
              max={1}
              value={Number(options.opacity ?? 0.25)}
              onChange={(e) => onChange({ opacity: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "pdf.crop":
      return (
        <div>
          <label className={labelCls}>Margin trim on all sides (points, 72 pt = 1 inch)</label>
          <input
            type="number"
            min={0}
            max={200}
            value={Number(options.margin ?? 36)}
            onChange={(e) => onChange({ margin: Number(e.target.value) })}
            className={inputCls}
          />
        </div>
      );

    case "pdf.protect":
    case "pdf.unlock":
      return (
        <div>
          <label className={labelCls}>
            {tool.id === "pdf.protect" ? "Password to encrypt PDF" : "Authorized password to unlock PDF"}
          </label>
          <input
            type="password"
            placeholder="Enter password"
            value={String(options.password ?? "")}
            onChange={(e) => onChange({ password: e.target.value })}
            className={inputCls}
          />
        </div>
      );

    case "pdf.redact":
      return (
        <div>
          <label className={labelCls}>Exact text to permanently redact from all pages</label>
          <input
            type="text"
            placeholder="e.g. account number or confidential phrase"
            value={String(options.search_text ?? "")}
            onChange={(e) => onChange({ search_text: e.target.value })}
            className={inputCls}
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Uses PyMuPDF true redaction to permanently remove underlying text streams.
          </p>
        </div>
      );

    case "image.convert":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Target format</label>
            <select
              value={String(options.format ?? "png")}
              onChange={(e) => onChange({ format: e.target.value })}
              className={inputCls}
            >
              <option value="png">PNG (lossless, transparency)</option>
              <option value="jpg">JPG / JPEG</option>
              <option value="webp">WebP</option>
              <option value="bmp">BMP</option>
              <option value="gif">GIF</option>
              <option value="tiff">TIFF</option>
              <option value="ico">ICO (icon, max 256×256)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Quality (for JPG / WebP)</label>
            <input
              type="number"
              min={10}
              max={100}
              value={Number(options.quality ?? 90)}
              onChange={(e) => onChange({ quality: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "image.compress":
      return (
        <div>
          <label className={labelCls}>Output quality (5–95)</label>
          <input
            type="number"
            min={5}
            max={95}
            value={Number(options.quality ?? 70)}
            onChange={(e) => onChange({ quality: Number(e.target.value) })}
            className={inputCls}
          />
        </div>
      );

    case "image.resize":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Width (px, 0 = auto)</label>
            <input
              type="number"
              min={0}
              value={Number(options.width ?? 0)}
              onChange={(e) => onChange({ width: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Height (px, 0 = auto)</label>
            <input
              type="number"
              min={0}
              value={Number(options.height ?? 0)}
              onChange={(e) => onChange({ height: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Scale % (if W & H are 0)</label>
            <input
              type="number"
              min={5}
              max={400}
              value={Number(options.scale_percent ?? 50)}
              onChange={(e) => onChange({ scale_percent: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "image.crop":
      return (
        <div>
          <label className={labelCls}>Trim margin from each edge (%)</label>
          <input
            type="number"
            min={1}
            max={45}
            value={Number(options.margin_percent ?? 10)}
            onChange={(e) => onChange({ margin_percent: Number(e.target.value) })}
            className={inputCls}
          />
        </div>
      );

    case "image.rotate-flip":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className={labelCls}>Rotate (clockwise)</label>
            <select
              value={String(options.angle ?? 90)}
              onChange={(e) => onChange({ angle: Number(e.target.value) })}
              className={inputCls}
            >
              <option value="0">0° (no rotation)</option>
              <option value="90">90°</option>
              <option value="180">180°</option>
              <option value="270">270°</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 h-8 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(options.flip_horizontal)}
              onChange={(e) => onChange({ flip_horizontal: e.target.checked })}
              className="h-4 w-4 accent-accent-600"
            />
            Flip horizontal
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 h-8 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(options.flip_vertical)}
              onChange={(e) => onChange({ flip_vertical: e.target.checked })}
              className="h-4 w-4 accent-accent-600"
            />
            Flip vertical
          </label>
        </div>
      );

    case "pdf.ocr":
      return (
        <div>
          <label className={labelCls}>OCR language (Tesseract tessdata code)</label>
          <input
            type="text"
            placeholder="eng"
            value={String(options.lang ?? "eng")}
            onChange={(e) => onChange({ lang: e.target.value })}
            className={inputCls}
          />
        </div>
      );

    case "video.convert":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Target format</label>
            <select
              value={String(options.format ?? "mp4")}
              onChange={(e) => onChange({ format: e.target.value })}
              className={inputCls}
            >
              {["mp4", "mkv", "avi", "mov", "webm", "wmv", "flv", "3gp"].map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Quality preset</label>
            <select
              value={String(options.preset ?? "balanced")}
              onChange={(e) => onChange({ preset: e.target.value })}
              className={inputCls}
            >
              <option value="high">MP4 - High Quality</option>
              <option value="balanced">MP4 - Balanced</option>
              <option value="small">MP4 - Small Size</option>
              <option value="web">Web Optimized</option>
              <option value="mobile">Mobile Compatible</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Frame rate (optional)</label>
            <input
              type="text"
              placeholder="e.g. 30 or 60"
              value={String(options.fps ?? "")}
              onChange={(e) => onChange({ fps: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "video.compress":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>CRF quality (18=best, 34=smallest)</label>
            <input
              type="number"
              min={18}
              max={38}
              value={Number(options.crf ?? 28)}
              onChange={(e) => onChange({ crf: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Max height (px, 0 = keep original)</label>
            <select
              value={String(options.max_height ?? 720)}
              onChange={(e) => onChange({ max_height: Number(e.target.value) })}
              className={inputCls}
            >
              <option value="0">Original resolution</option>
              <option value="1080">1080p</option>
              <option value="720">720p</option>
              <option value="480">480p</option>
            </select>
          </div>
        </div>
      );

    case "video.trim":
    case "audio.trim":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Start time (HH:MM:SS)</label>
            <input
              type="text"
              placeholder="00:00:00"
              value={String(options.start_time ?? "00:00:00")}
              onChange={(e) => onChange({ start_time: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>End time (optional, HH:MM:SS)</label>
            <input
              type="text"
              placeholder="00:00:15"
              value={String(options.end_time ?? "")}
              onChange={(e) => onChange({ end_time: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      );

    case "video.transform":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className={labelCls}>Width (px, 0 = auto)</label>
            <input
              type="number"
              min={0}
              value={Number(options.width ?? 0)}
              onChange={(e) => onChange({ width: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Height (px, 0 = auto)</label>
            <input
              type="number"
              min={0}
              value={Number(options.height ?? 0)}
              onChange={(e) => onChange({ height: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Rotate</label>
            <select
              value={String(options.rotate ?? 0)}
              onChange={(e) => onChange({ rotate: Number(e.target.value) })}
              className={inputCls}
            >
              <option value="0">0°</option>
              <option value="90">90°</option>
              <option value="180">180°</option>
              <option value="270">270°</option>
            </select>
          </div>
        </div>
      );

    case "video.extract-audio":
    case "audio.convert":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Target format</label>
            <select
              value={String(options.format ?? "mp3")}
              onChange={(e) => onChange({ format: e.target.value })}
              className={inputCls}
            >
              {["mp3", "wav", "flac", "aac", "ogg", "m4a", "wma", "aiff"].map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Bitrate</label>
            <select
              value={String(options.bitrate ?? "192k")}
              onChange={(e) => onChange({ bitrate: e.target.value })}
              className={inputCls}
            >
              <option value="96k">96 kbps</option>
              <option value="128k">128 kbps</option>
              <option value="192k">192 kbps</option>
              <option value="256k">256 kbps</option>
              <option value="320k">320 kbps</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Channels</label>
            <select
              value={String(options.channels ?? "")}
              onChange={(e) => onChange({ channels: e.target.value })}
              className={inputCls}
            >
              <option value="">Keep original</option>
              <option value="1">Mono (1)</option>
              <option value="2">Stereo (2)</option>
            </select>
          </div>
        </div>
      );

    case "audio.compress":
      return (
        <div>
          <label className={labelCls}>Target MP3 bitrate</label>
          <select
            value={String(options.bitrate ?? "96k")}
            onChange={(e) => onChange({ bitrate: e.target.value })}
            className={inputCls}
          >
            <option value="64k">64 kbps (Voice / Smallest)</option>
            <option value="96k">96 kbps (Compact)</option>
            <option value="128k">128 kbps (Standard)</option>
          </select>
        </div>
      );

    case "audio.volume":
      return (
        <div>
          <label className={labelCls}>Volume multiplier (e.g. 0.5 = quieter, 1.5 = louder)</label>
          <input
            type="number"
            step="0.1"
            min={0.1}
            max={5}
            value={Number(options.volume ?? 1.5)}
            onChange={(e) => onChange({ volume: Number(e.target.value) })}
            className={inputCls}
          />
        </div>
      );

    case "doc.from-pdf":
    case "doc.convert-format":
      return (
        <div>
          <label className={labelCls}>Target document format</label>
          <select
            value={String(options.format ?? "docx")}
            onChange={(e) => onChange({ format: e.target.value })}
            className={inputCls}
          >
            <option value="docx">DOCX (Word)</option>
            <option value="odt">ODT (OpenDocument)</option>
            <option value="rtf">RTF (Rich Text)</option>
            <option value="html">HTML</option>
            <option value="txt">TXT (Plain Text)</option>
            <option value="pdf">PDF</option>
          </select>
        </div>
      );

    case "archive.create-zip":
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Archive filename (without .zip)</label>
            <input
              type="text"
              placeholder="archive"
              value={String(options.archive_name ?? "archive")}
              onChange={(e) => onChange({ archive_name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Compression level (0–9)</label>
            <input
              type="number"
              min={0}
              max={9}
              value={Number(options.compression_level ?? 6)}
              onChange={(e) => onChange({ compression_level: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
        </div>
      );

    default:
      return (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No extra options required. Select your input file(s) and click <strong>Process Now</strong>.
        </p>
      );
  }
}
