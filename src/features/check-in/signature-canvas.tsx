import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import SignaturePad from 'signature_pad';
import { cn } from '@/lib/cn';
import { encodeGrayPng, pngDataUrl, toGray } from './encode-png';
import { MAX_SIGNATURE_BYTES } from './signature-size';

/**
 * The signature surface. `signature_pad` draws; this keeps the canvas sharp on a phone's screen,
 * keeps the strokes when the phone rotates, and exports a PNG small enough for the API's 50 KB.
 */

/// The exported signature fits in this box: enough to recognise it, a few KB in size.
const EXPORT_SIZE = { width: 600, height: 300 } as const;
/// Room left around the strokes when cropping, in CSS pixels.
const CROP_MARGIN = 12;

export interface SignatureCanvasHandle {
  clear: () => void;
  isEmpty: () => boolean;
  /// A PNG data URL, or null when there is nothing signed or it would be over the API's limit.
  toPng: () => Promise<string | null>;
}

interface SignatureCanvasProps {
  className?: string;
  onChange?: (empty: boolean) => void;
}

export const SignatureCanvas = forwardRef<SignatureCanvasHandle, SignatureCanvasProps>(function SignatureCanvas(
  { className, onChange },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const pad = new SignaturePad(canvas, { penColor: '#111827', minWidth: 1, maxWidth: 2.6 });
    padRef.current = pad;
    const changed = () => onChangeRef.current?.(pad.isEmpty());
    pad.addEventListener('endStroke', changed);

    // The canvas has to match its box at the screen's pixel ratio, or strokes come out blurry and
    // offset from the finger. Resizing clears a canvas, so the strokes are put back.
    const fit = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const strokes = pad.toData();
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      canvas.getContext('2d')!.scale(ratio, ratio);
      pad.clear();
      pad.fromData(strokes);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);

    return () => {
      observer.disconnect();
      pad.removeEventListener('endStroke', changed);
      pad.off();
      padRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    clear: () => {
      padRef.current?.clear();
      onChangeRef.current?.(true);
    },
    isEmpty: () => padRef.current?.isEmpty() ?? true,
    toPng: async () => {
      const canvas = canvasRef.current;
      const pad = padRef.current;
      if (!canvas || !pad || pad.isEmpty()) return null;

      // Only the signature, not the empty screen around it: the strokes' bounding box, with a
      // margin. The points are in CSS pixels; the canvas is in device pixels.
      const ratio = canvas.width / canvas.offsetWidth;
      const points = pad.toData().flatMap((stroke) => stroke.points);
      const xs = points.map((point) => point.x);
      const ys = points.map((point) => point.y);
      const left = Math.max(0, (Math.min(...xs) - CROP_MARGIN) * ratio);
      const top = Math.max(0, (Math.min(...ys) - CROP_MARGIN) * ratio);
      const width = Math.min(canvas.width - left, (Math.max(...xs) - Math.min(...xs) + 2 * CROP_MARGIN) * ratio);
      const height = Math.min(canvas.height - top, (Math.max(...ys) - Math.min(...ys) + 2 * CROP_MARGIN) * ratio);

      const scale = Math.min(1, EXPORT_SIZE.width / width, EXPORT_SIZE.height / height);
      const out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(width * scale));
      out.height = Math.max(1, Math.round(height * scale));
      const context = out.getContext('2d')!;
      context.drawImage(canvas, left, top, width, height, 0, 0, out.width, out.height);
      const pixels = context.getImageData(0, 0, out.width, out.height).data;
      const png = await encodeGrayPng(toGray(pixels, out.width, out.height), out.width, out.height);
      return png.length <= MAX_SIGNATURE_BYTES ? pngDataUrl(png) : null;
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      aria-label="Área para firmar"
      className={cn('block size-full touch-none rounded-xl bg-[#F8F8F8] border border-[#dad8d8]', className)}
    />
  );
});
