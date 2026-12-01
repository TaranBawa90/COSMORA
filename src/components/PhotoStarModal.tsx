import { useState, useRef, useCallback } from 'react';
import { X, RotateCcw, Save, Download } from 'lucide-react';
import { FriendNode } from '../types/galaxy';

interface PhotoStarModalProps {
  isOpen: boolean;
  onClose: () => void;
  friend: FriendNode | null;
  onPhotoUpdate: (photoDataUrl: string) => void;
}

export function PhotoStarModal({ isOpen, onClose, friend, onPhotoUpdate }: PhotoStarModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  if (!isOpen || !friend) return null;

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleCropAndProcess = useCallback(async () => {
    if (!previewUrl) return;

    setIsProcessing(true);

    const img = new Image();
    img.src = previewUrl;
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = 256;
      canvas.width = size;
      canvas.height = size;

      // Clear canvas
      ctx.fillStyle = 'transparent';
      ctx.fillRect(0, 0, size, size);

      // Draw circle crop
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 10, 0, Math.PI * 2);
      ctx.clip();

      // Draw and resize image
      const scale = Math.min(size / 2, img.width, img.height) / 2 * 1.8;
      const x = size / 2 - img.width * scale / 2;
      const y = size / 2 - img.height * scale / 2;
      ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

      // Apply glow effect
      const gradient = ctx.createRadialGradient(
        size / 2, size / 2, 0,
        size / 2, size / 2, size / 2
      );
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      // Convert to data URL
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      onPhotoUpdate(dataUrl);
      setIsProcessing(false);
      onClose();
    };
    img.onerror = () => {
      setIsProcessing(false);
    };
  }, [previewUrl, onPhotoUpdate, onClose]);

  const handleDownload = useCallback(() => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `cosmora-star-${friend.name.toLowerCase().replace(/\s+/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [previewUrl, friend]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/15 p-6">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-slate-400 hover:text-white transition"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="space-y-6">
          <div className="text-center space-y-3">
            <h3 className="text-xl font-bold text-white">Update Photo for {friend.name}</h3>
            <p className="text-slate-300">Upload a circular photo that will appear as your star's core</p>
          </div>

          {/* Current star preview */}
          <div className="flex justify-center">
            <div className="relative">
              <div
                className="w-24 h-24 rounded-full overflow-hidden border-4 border-white/20"
                style={{ backgroundColor: friend.group === 'school' ? '#F59E0B' : friend.group === 'college' ? '#38BDF8' : '#A855F7' }}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl">
                    {friend.name[0]}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Upload button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 font-medium transition"
          >
            Choose Photo
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Preview and actions */}
          {previewUrl && (
            <div className="space-y-4">
              <div className="relative">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-64 object-cover rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={handleDownload}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-slate-200 transition"
                >
                  <Download className="h-4 w-4" />
                  <span className="text-xs">Save</span>
                </button>
                <button
                  onClick={() => setPreviewUrl('')}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/30 text-red-200 font-medium transition"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="text-xs">Remove</span>
                </button>
                <button
                  onClick={handleCropAndProcess}
                  disabled={isProcessing}
                  className="flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 font-medium transition disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span className="text-xs">{isProcessing ? 'Processing...' : 'Apply'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Hidden canvas for processing */}
          <canvas ref={canvasRef} className="hidden" />

          <div className="text-xs text-slate-400">
            The photo will appear as a circular core on your friend star with a subtle cosmic glow effect
          </div>
        </div>
      </div>
    </div>
  );
}