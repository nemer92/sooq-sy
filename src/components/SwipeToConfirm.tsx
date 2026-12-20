import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Check, ChevronsLeft, LoaderCircle } from "lucide-react";

type SwipeColor = "emerald" | "blue" | "amber";

type SwipeToConfirmProps = {
  /** النص الظاهر على الشريط قبل السحب */
  label: string;
  /** النص الظاهر عند اكتمال السحب */
  confirmedLabel?: string;
  /** النص الظاهر أثناء التنفيذ */
  loadingLabel?: string;
  /** تُنفَّذ عند اكتمال السحب */
  onConfirm: () => void;
  disabled?: boolean;
  loading?: boolean;
  color?: SwipeColor;
  /** ارتفاع الشريط بالبكسل */
  height?: number;
  className?: string;
};

const COLORS: Record<
  SwipeColor,
  { track: string; fill: string; handle: string; text: string }
> = {
  emerald: {
    track: "bg-emerald-50 border-emerald-200",
    fill: "bg-emerald-600",
    handle: "text-emerald-700",
    text: "text-emerald-800",
  },
  amber: {
    track: "bg-amber-50 border-amber-200",
    fill: "bg-amber-600",
    handle: "text-amber-700",
    text: "text-amber-800",
  },
  blue: {
    track: "bg-blue-50 border-blue-200",
    fill: "bg-blue-600",
    handle: "text-blue-700",
    text: "text-blue-800",
  },
};

const PADDING = 4;
const THRESHOLD = 0.9;

/**
 * زر تأكيد بالسحب (من اليمين إلى اليسار).
 * يعمل باللمس والماوس، ويدعم لوحة المفاتيح (Enter / Space).
 */
export default function SwipeToConfirm({
  label,
  confirmedLabel = "تم التأكيد",
  loadingLabel = "جارٍ إرسال الطلب...",
  onConfirm,
  disabled = false,
  loading = false,
  color = "emerald",
  height = 52,
  className = "",
}: SwipeToConfirmProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const maxRef = useRef(0);
  const draggingRef = useRef(false);
  const offsetRef = useRef(0);
  const resetTimerRef = useRef<number | null>(null);

  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const handleSize = height - PADDING * 2;
  const palette = COLORS[color];
  const locked = disabled || loading;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  function measureMax() {
    const width = trackRef.current?.clientWidth ?? 0;
    return Math.max(0, width - handleSize - PADDING * 2);
  }

  function complete() {
    const max = measureMax();
    offsetRef.current = max;
    setOffset(max);
    setConfirmed(true);
    onConfirm();

    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    resetTimerRef.current = window.setTimeout(() => {
      setConfirmed(false);
      offsetRef.current = 0;
      setOffset(0);
    }, 1200);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (locked || confirmed) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    startXRef.current = event.clientX;
    maxRef.current = measureMax();
    offsetRef.current = 0;
    draggingRef.current = true;
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    // الاتجاه عربي: السحب نحو اليسار يعني قيمة سالبة لـ clientX
    const delta = startXRef.current - event.clientX;
    const next = Math.min(Math.max(delta, 0), maxRef.current);
    offsetRef.current = next;
    setOffset(next);

    // وصل الزر للآخر: ننفذ الأمر فوراً بدون انتظار رفع الإصبع
    if (maxRef.current > 0 && next / maxRef.current >= 0.97) {
      draggingRef.current = false;
      setDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      complete();
    }
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (
      maxRef.current > 0 &&
      offsetRef.current / maxRef.current >= THRESHOLD
    ) {
      complete();
    } else {
      offsetRef.current = 0;
      setOffset(0);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (locked || confirmed) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      complete();
    }
  }

  const showLoading = loading;
  const showConfirmed = confirmed && !loading;
  const progressWidth = offset + handleSize + PADDING * 2;

  return (
    <div
      ref={trackRef}
      dir="rtl"
      aria-disabled={locked}
      style={{ height, touchAction: "pan-y" }}
      className={`relative w-full select-none overflow-hidden rounded-full border ${
        palette.track
      } ${locked && !loading ? "opacity-50" : ""} ${className}`}
    >
      {/* التعبئة خلف المقبض */}
      <div
        className={`absolute inset-y-0 right-0 rounded-full ${palette.fill} ${
          dragging ? "" : "transition-all duration-200"
        }`}
        style={{
          width: showLoading || showConfirmed ? "100%" : progressWidth,
        }}
      />

      {/* النص */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center gap-2 whitespace-nowrap px-12 text-[13px] font-black ${
          showLoading || showConfirmed ? "text-white" : palette.text
        }`}
      >
        {showLoading ? (
          <>
            <LoaderCircle size={18} className="animate-spin" />
            {loadingLabel}
          </>
        ) : showConfirmed ? (
          <>
            <Check size={18} />
            {confirmedLabel}
          </>
        ) : (
          <span
            style={{ opacity: Math.max(0, 1 - offset / 120) }}
          >
            {label}
          </span>
        )}
      </div>

      {/* المقبض */}
      {!showLoading && !showConfirmed && (
        <div
          role="button"
          tabIndex={locked ? -1 : 0}
          aria-label={label}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={handleKeyDown}
          style={{
            width: handleSize,
            height: handleSize,
            top: PADDING,
            right: PADDING,
            transform: `translateX(${-offset}px)`,
            touchAction: "none",
          }}
          className={`absolute flex items-center justify-center rounded-full bg-white shadow-md ${
            palette.handle
          } ${locked ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"} ${
            dragging ? "" : "transition-transform duration-200"
          }`}
        >
          <ChevronsLeft size={22} />
        </div>
      )}
    </div>
  );
}
