import logo from "@/assets/foodrhythm-logo.png.asset.json";
import { cn } from "@/lib/utils";

/**
 * Shared FoodRhythm brand mark + wordmark.
 * The wordmark inherits the surrounding text color, so callers can pass a
 * color class (e.g. "text-primary-foreground" on a dark hero).
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <img
        src={logo.url}
        alt="FoodRhythm logo"
        width={28}
        height={28}
        className="h-7 w-7 rounded-md"
      />
      <span className="text-sm font-bold">FoodRhythm</span>
    </div>
  );
}
