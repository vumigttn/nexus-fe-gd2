"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChartScatter,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { TooltipContentProps } from "recharts";
import {
  CartesianGrid,
  Cell,
  getRelativeCoordinate,
  ReferenceArea,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  usePlotArea,
  useXAxisInverseScale,
  useYAxisInverseScale,
  XAxis,
  YAxis,
  type InverseScaleFunction,
  type MousePointer,
  type PlotArea,
} from "recharts";

import { StockFilter } from "@/components/StockFilter";
import { Button } from "@/components/ui/button";
import { ALL_STANDARD_SECTORS } from "@/lib/analytics-data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export interface RiskReturnPoint {
  symbol: string;
  /** Annualized volatility expressed as a percentage. */
  risk: number;
  /** Return for the selected analysis period expressed as a percentage. */
  return: number;
  sector?: string;
  sharpeRatio?: number;
  beta?: number;
}

export interface RiskReturnChartProps {
  data?: RiskReturnPoint[];
  className?: string;
}

interface AxisDomainBounds {
  x: [number, number];
  y: [number, number];
}

interface DragSelectionPoint {
  x: number;
  y: number;
  px: number;
  py: number;
}

interface ChartScaleBridgeState {
  plotArea?: PlotArea;
  xInverseScale?: InverseScaleFunction;
  yInverseScale?: InverseScaleFunction;
}

const MIN_ZOOM_SPAN = 1;
const ZOOM_IN_FACTOR = 0.65;
const WHEEL_ZOOM_BASE = 0.84;
const DRAG_PIXEL_THRESHOLD = 12;
const NICE_STEPS = [1, 2, 2.5, 5, 10];
const SECTOR_PALETTE = [
  "#2563eb",
  "#16a34a",
  "#d97706",
  "#9333ea",
  "#dc2626",
  "#0891b2",
  "#db2777",
  "#4f46e5",
  "#65a30d",
  "#ea580c",
  "#0d9488",
];

const chartConfig = {
  risk: {
    label: "Risk (Annual Volatility)",
    color: "#2563eb",
  },
  return: {
    label: "Return",
    color: "#16a34a",
  },
} satisfies ChartConfig;

const formatPercent = (value: number) => {
  if (!Number.isFinite(value)) return "0%";
  const normalized = Object.is(Number(value.toFixed(2)), -0)
    ? 0
    : Number(value.toFixed(2));
  if (Math.abs(normalized - Math.round(normalized)) < 1e-6) {
    return `${Math.round(normalized)}%`;
  }
  if (Math.abs(normalized * 10 - Math.round(normalized * 10)) < 1e-6) {
    return `${normalized.toFixed(1)}%`;
  }
  return `${normalized.toFixed(2)}%`;
};

const createAdaptiveTicks = (min: number, max: number, targetCount = 6) => {
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) {
    return Number.isFinite(min) ? [Number(min.toFixed(2))] : [];
  }

  const rawStep = span / Math.max(targetCount - 1, 2);
  const exponent = Math.floor(Math.log10(rawStep));
  const magnitude = 10 ** exponent;
  const normalized = rawStep / magnitude;
  const niceBase =
    NICE_STEPS.find((candidate) => candidate >= normalized) ?? 10;
  const step = niceBase * magnitude;

  const firstTick = Math.ceil((min - step * 1e-9) / step) * step;
  const ticks: number[] = [];

  for (
    let value = firstTick;
    value <= max + step * 1e-9 && ticks.length < 20;
    value += step
  ) {
    const rounded = Number(value.toFixed(6));
    ticks.push(Object.is(rounded, -0) ? 0 : rounded);
  }

  return ticks;
};

const clampNumber = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const scaleAxisDomainAroundAnchor = (
  current: [number, number],
  full: [number, number],
  factor: number,
  anchor: number,
): [number, number] => {
  const [curMin, curMax] = current;
  const [fullMin, fullMax] = full;
  const curSpan = Math.max(curMax - curMin, MIN_ZOOM_SPAN);
  const fullSpan = Math.max(fullMax - fullMin, MIN_ZOOM_SPAN);
  const targetSpan = Math.min(
    fullSpan,
    Math.max(MIN_ZOOM_SPAN, curSpan * factor),
  );

  const clampedAnchor = clampNumber(anchor, curMin, curMax);
  const ratio = (clampedAnchor - curMin) / curSpan;

  let nextMin = clampedAnchor - ratio * targetSpan;
  let nextMax = clampedAnchor + (1 - ratio) * targetSpan;

  if (nextMin < fullMin) {
    nextMax = Math.min(fullMax, nextMax + (fullMin - nextMin));
    nextMin = fullMin;
  }
  if (nextMax > fullMax) {
    nextMin = Math.max(fullMin, nextMin - (nextMax - fullMax));
    nextMax = fullMax;
  }

  return [Number(nextMin.toFixed(2)), Number(nextMax.toFixed(2))];
};

const scaleAxisDomain = (
  current: [number, number],
  full: [number, number],
  factor: number,
): [number, number] =>
  scaleAxisDomainAroundAnchor(current, full, factor, (current[0] + current[1]) / 2);

function ChartScaleBridge({
  bridgeRef,
}: {
  bridgeRef: React.MutableRefObject<ChartScaleBridgeState>;
}) {
  const plotArea = usePlotArea();
  const xInverseScale = useXAxisInverseScale();
  const yInverseScale = useYAxisInverseScale();

  useEffect(() => {
    bridgeRef.current = {
      plotArea,
      xInverseScale,
      yInverseScale,
    };
  }, [bridgeRef, plotArea, xInverseScale, yInverseScale]);

  return null;
}

function RiskReturnTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload as RiskReturnPoint | undefined;

  if (!point) {
    return null;
  }

  return (
    <div className="min-w-40 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p className="font-semibold text-foreground">{point.symbol}</p>
        {point.sector && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {point.sector}
          </span>
        )}
      </div>
      <div className="grid gap-1 text-muted-foreground">
        <div className="flex items-center justify-between gap-4">
          <span>Risk</span>
          <span className="font-mono font-medium text-foreground">
            {formatPercent(point.risk)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Return</span>
          <span className="font-mono font-medium text-foreground">
            {formatPercent(point.return)}
          </span>
        </div>
        {point.sharpeRatio !== undefined && (
          <div className="flex items-center justify-between gap-4">
            <span>Sharpe</span>
            <span className="font-mono font-medium text-foreground">
              {point.sharpeRatio.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function RiskReturnChart({
  data = [],
  className,
}: RiskReturnChartProps) {
  const [selectedSector, setSelectedSector] = useState<string>("all");
  const [zoomDomain, setZoomDomain] = useState<AxisDomainBounds | null>(null);
  const [dragSelection, setDragSelection] = useState<{
    start: DragSelectionPoint;
    end: DragSelectionPoint;
  } | null>(null);

  const dragSelectionRef = useRef<{
    start: DragSelectionPoint;
    end: DragSelectionPoint;
  } | null>(null);
  const bridgeRef = useRef<ChartScaleBridgeState>({});
  const chartWrapperRef = useRef<HTMLDivElement | null>(null);
  const wheelContextRef = useRef<{
    activeXDomain: [number, number];
    activeYDomain: [number, number];
    fullXDomain: [number, number];
    fullYDomain: [number, number];
    isZoomed: boolean;
    canZoomIn: boolean;
  }>({
    activeXDomain: [0, 50],
    activeYDomain: [-10, 50],
    fullXDomain: [0, 50],
    fullYDomain: [-10, 50],
    isZoomed: false,
    canZoomIn: false,
  });

  const validData = useMemo(
    () =>
      data.filter(
        (point) =>
          point.symbol.trim().length > 0 &&
          Number.isFinite(point.risk) &&
          Number.isFinite(point.return),
      ),
    [data],
  );

  const sectorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const point of validData) {
      const trimmed = point.sector?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [validData]);

  const availableSectors = useMemo(() => {
    const dataSectors = new Map<string, string>();
    for (const point of validData) {
      const trimmed = point.sector?.trim();
      if (trimmed) {
        dataSectors.set(trimmed.toLowerCase(), trimmed);
      }
    }

    if (dataSectors.size === 0) {
      return [];
    }

    const merged = new Map<string, string>();
    for (const sector of ALL_STANDARD_SECTORS) {
      merged.set(sector.toLowerCase(), sector);
    }
    for (const [key, label] of dataSectors.entries()) {
      if (!merged.has(key)) {
        merged.set(key, label);
      }
    }

    return Array.from(merged.values());
  }, [validData]);

  const activeSector = useMemo(() => {
    if (selectedSector === "all") return "all";
    const matched = availableSectors.find(
      (sector) => sector.toLowerCase() === selectedSector.trim().toLowerCase(),
    );
    return matched ?? "all";
  }, [availableSectors, selectedSector]);

  const sectorColorMap = useMemo(() => {
    const map = new Map<string, string>();
    availableSectors.forEach((sector, index) => {
      map.set(
        sector.toLowerCase(),
        SECTOR_PALETTE[index % SECTOR_PALETTE.length],
      );
    });
    return map;
  }, [availableSectors]);

  const filteredData = useMemo(() => {
    if (activeSector === "all") return validData;
    const target = activeSector.toLowerCase();
    return validData.filter(
      (point) => point.sector?.trim().toLowerCase() === target,
    );
  }, [validData, activeSector]);

  const fullXDomain = useMemo<[number, number]>(() => {
    if (filteredData.length === 0) return [0, 50];
    const minRisk = Math.min(...filteredData.map((point) => point.risk));
    const maxRisk = Math.max(0, ...filteredData.map((point) => point.risk));
    const upperBound = Math.max(maxRisk * 1.12, 1);
    const lowerBound =
      minRisk < 0 ? Math.floor((minRisk * 1.12) / 10) * 10 : 0;

    return [lowerBound, Math.ceil(upperBound / 10) * 10];
  }, [filteredData]);

  const fullYDomain = useMemo<[number, number]>(() => {
    if (filteredData.length === 0) return [-10, 50];
    const returns = filteredData.map((point) => point.return);
    const minReturn = Math.min(0, ...returns);
    const maxReturn = Math.max(0, ...returns);
    const range = Math.max(maxReturn - minReturn, 1);
    const padding = Math.max(range * 0.12, 1);

    return [
      Math.floor((minReturn - padding) / 10) * 10,
      Math.ceil((maxReturn + padding) / 10) * 10,
    ];
  }, [filteredData]);

  const activeXDomain = zoomDomain?.x ?? fullXDomain;
  const activeYDomain = zoomDomain?.y ?? fullYDomain;
  const isZoomed = zoomDomain !== null;

  const canZoomIn =
    filteredData.length > 0 &&
    (activeXDomain[1] - activeXDomain[0] > MIN_ZOOM_SPAN + 0.05 ||
      activeYDomain[1] - activeYDomain[0] > MIN_ZOOM_SPAN + 0.05);

  useEffect(() => {
    wheelContextRef.current = {
      activeXDomain,
      activeYDomain,
      fullXDomain,
      fullYDomain,
      isZoomed,
      canZoomIn,
    };
  }, [
    activeXDomain,
    activeYDomain,
    fullXDomain,
    fullYDomain,
    isZoomed,
    canZoomIn,
  ]);

  const visibleData = useMemo(() => {
    if (!zoomDomain) return filteredData;
    return filteredData.filter(
      (point) =>
        point.risk >= activeXDomain[0] &&
        point.risk <= activeXDomain[1] &&
        point.return >= activeYDomain[0] &&
        point.return <= activeYDomain[1],
    );
  }, [filteredData, zoomDomain, activeXDomain, activeYDomain]);

  const xTicks = useMemo(
    () => createAdaptiveTicks(activeXDomain[0], activeXDomain[1]),
    [activeXDomain],
  );
  const yTicks = useMemo(
    () => createAdaptiveTicks(activeYDomain[0], activeYDomain[1]),
    [activeYDomain],
  );

  const handleZoomIn = useCallback(() => {
    if (!canZoomIn) return;
    setZoomDomain((prev) => {
      const currentX = prev?.x ?? fullXDomain;
      const currentY = prev?.y ?? fullYDomain;
      return {
        x: scaleAxisDomain(currentX, fullXDomain, ZOOM_IN_FACTOR),
        y: scaleAxisDomain(currentY, fullYDomain, ZOOM_IN_FACTOR),
      };
    });
  }, [canZoomIn, fullXDomain, fullYDomain]);

  const handleZoomOut = useCallback(() => {
    if (!isZoomed) return;
    setZoomDomain((prev) => {
      if (!prev) return null;
      const nextX = scaleAxisDomain(prev.x, fullXDomain, 1 / ZOOM_IN_FACTOR);
      const nextY = scaleAxisDomain(prev.y, fullYDomain, 1 / ZOOM_IN_FACTOR);

      const xFullSpan = fullXDomain[1] - fullXDomain[0];
      const yFullSpan = fullYDomain[1] - fullYDomain[0];
      const xCovered = (nextX[1] - nextX[0]) >= xFullSpan * 0.96;
      const yCovered = (nextY[1] - nextY[0]) >= yFullSpan * 0.96;

      if (xCovered && yCovered) {
        return null;
      }

      return { x: nextX, y: nextY };
    });
  }, [isZoomed, fullXDomain, fullYDomain]);

  const handleResetZoom = useCallback(() => {
    setZoomDomain(null);
    setDragSelection(null);
    dragSelectionRef.current = null;
  }, []);

  const handleSectorChange = useCallback((sector: string) => {
    setSelectedSector(sector);
    setZoomDomain(null);
    setDragSelection(null);
    dragSelectionRef.current = null;
  }, []);

  const resolveChartPoint = useCallback(
    (
      event: React.MouseEvent<SVGGraphicsElement>,
      clampToPlotArea: boolean,
    ): DragSelectionPoint | null => {
      const { plotArea, xInverseScale, yInverseScale } = bridgeRef.current;
      if (!plotArea || !xInverseScale || !yInverseScale) {
        return null;
      }

      const coord = getRelativeCoordinate(event as unknown as MousePointer);

      const minPxX = plotArea.x;
      const maxPxX = plotArea.x + plotArea.width;
      const minPxY = plotArea.y;
      const maxPxY = plotArea.y + plotArea.height;

      if (!clampToPlotArea) {
        if (
          coord.relativeX < minPxX ||
          coord.relativeX > maxPxX ||
          coord.relativeY < minPxY ||
          coord.relativeY > maxPxY
        ) {
          return null;
        }
      }

      const px = clampNumber(coord.relativeX, minPxX, maxPxX);
      const py = clampNumber(coord.relativeY, minPxY, maxPxY);
      const rawX = xInverseScale(px);
      const rawY = yInverseScale(py);

      if (
        typeof rawX !== "number" ||
        typeof rawY !== "number" ||
        !Number.isFinite(rawX) ||
        !Number.isFinite(rawY)
      ) {
        return null;
      }

      return {
        x: clampNumber(rawX, activeXDomain[0], activeXDomain[1]),
        y: clampNumber(rawY, activeYDomain[0], activeYDomain[1]),
        px,
        py,
      };
    },
    [activeXDomain, activeYDomain],
  );

  const commitDragZoom = useCallback(() => {
    const activeDrag = dragSelectionRef.current;
    dragSelectionRef.current = null;
    setDragSelection(null);

    if (!activeDrag) return;

    const pixelWidth = Math.abs(activeDrag.end.px - activeDrag.start.px);
    const pixelHeight = Math.abs(activeDrag.end.py - activeDrag.start.py);

    if (
      pixelWidth < DRAG_PIXEL_THRESHOLD ||
      pixelHeight < DRAG_PIXEL_THRESHOLD
    ) {
      return;
    }

    const rawMinX = Math.min(activeDrag.start.x, activeDrag.end.x);
    const rawMaxX = Math.max(activeDrag.start.x, activeDrag.end.x);
    const rawMinY = Math.min(activeDrag.start.y, activeDrag.end.y);
    const rawMaxY = Math.max(activeDrag.start.y, activeDrag.end.y);

    const ensureMinSpan = (
      minVal: number,
      maxVal: number,
      fullBounds: [number, number],
    ): [number, number] => {
      if (maxVal - minVal >= MIN_ZOOM_SPAN) {
        return [Number(minVal.toFixed(2)), Number(maxVal.toFixed(2))];
      }
      const mid = (minVal + maxVal) / 2;
      return scaleAxisDomain(
        [mid - MIN_ZOOM_SPAN / 2, mid + MIN_ZOOM_SPAN / 2],
        fullBounds,
        1,
      );
    };

    setZoomDomain({
      x: ensureMinSpan(rawMinX, rawMaxX, fullXDomain),
      y: ensureMinSpan(rawMinY, rawMaxY, fullYDomain),
    });
  }, [fullXDomain, fullYDomain]);

  useEffect(() => {
    if (!dragSelection) return;
    const handleWindowMouseUp = () => {
      commitDragZoom();
    };
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [dragSelection, commitDragZoom]);

  const handleChartMouseDown = useCallback(
    (_state: unknown, event: React.MouseEvent<SVGGraphicsElement>) => {
      if (event.button !== 0 || filteredData.length === 0) return;
      const point = resolveChartPoint(event, false);
      if (!point) return;

      const nextSelection = { start: point, end: point };
      dragSelectionRef.current = nextSelection;
      setDragSelection(nextSelection);
    },
    [resolveChartPoint, filteredData.length],
  );

  const handleChartMouseMove = useCallback(
    (_state: unknown, event: React.MouseEvent<SVGGraphicsElement>) => {
      if (!dragSelectionRef.current) return;
      const point = resolveChartPoint(event, true);
      if (!point) return;

      const nextSelection = {
        start: dragSelectionRef.current.start,
        end: point,
      };
      dragSelectionRef.current = nextSelection;
      setDragSelection(nextSelection);
    },
    [resolveChartPoint],
  );

  const hasChartData = filteredData.length > 0;

  useEffect(() => {
    if (!hasChartData) return;
    const container = chartWrapperRef.current;
    if (!container) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;

      const { plotArea, xInverseScale, yInverseScale } = bridgeRef.current;
      if (!plotArea || !xInverseScale || !yInverseScale) return;

      const surfaceEl =
        container.querySelector(".recharts-wrapper") ?? container;
      const rect = surfaceEl.getBoundingClientRect();
      const relX = event.clientX - rect.left;
      const relY = event.clientY - rect.top;

      if (
        relX < plotArea.x ||
        relX > plotArea.x + plotArea.width ||
        relY < plotArea.y ||
        relY > plotArea.y + plotArea.height
      ) {
        return;
      }

      const ctx = wheelContextRef.current;
      const isZoomingIn = event.deltaY < 0;

      if (isZoomingIn && !ctx.canZoomIn) {
        if (ctx.isZoomed) {
          event.preventDefault();
        }
        return;
      }
      if (!isZoomingIn && !ctx.isZoomed) {
        return;
      }

      const rawAnchorX = xInverseScale(relX);
      const rawAnchorY = yInverseScale(relY);

      if (
        typeof rawAnchorX !== "number" ||
        typeof rawAnchorY !== "number" ||
        !Number.isFinite(rawAnchorX) ||
        !Number.isFinite(rawAnchorY)
      ) {
        return;
      }

      event.preventDefault();

      const intensity = clampNumber(Math.abs(event.deltaY) / 100, 0.15, 1.8);
      const factor = isZoomingIn
        ? Math.pow(WHEEL_ZOOM_BASE, intensity)
        : Math.pow(1 / WHEEL_ZOOM_BASE, intensity);

      setZoomDomain((prev) => {
        const curX = prev?.x ?? ctx.fullXDomain;
        const curY = prev?.y ?? ctx.fullYDomain;
        const anchorX = clampNumber(rawAnchorX, curX[0], curX[1]);
        const anchorY = clampNumber(rawAnchorY, curY[0], curY[1]);

        const nextX = scaleAxisDomainAroundAnchor(
          curX,
          ctx.fullXDomain,
          factor,
          anchorX,
        );
        const nextY = scaleAxisDomainAroundAnchor(
          curY,
          ctx.fullYDomain,
          factor,
          anchorY,
        );

        if (!isZoomingIn) {
          const xFullSpan = ctx.fullXDomain[1] - ctx.fullXDomain[0];
          const yFullSpan = ctx.fullYDomain[1] - ctx.fullYDomain[0];
          const xCovered = nextX[1] - nextX[0] >= xFullSpan * 0.97;
          const yCovered = nextY[1] - nextY[0] >= yFullSpan * 0.97;
          if (xCovered && yCovered) {
            return null;
          }
        }

        return { x: nextX, y: nextY };
      });
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, [hasChartData]);

  const handleChartMouseUp = useCallback(() => {
    if (!dragSelectionRef.current) return;
    commitDragZoom();
  }, [commitDragZoom]);

  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ChartScatter className="h-5 w-5 text-blue-600" />
            Risk vs Return
          </CardTitle>
          <CardDescription>
            Nhìn nhanh mối quan hệ giữa mức sinh lời và rủi ro của từng mã cổ
            phiếu. Kéo chọn vùng, lăn chuột tại vị trí con trỏ hoặc dùng nút để
            thu phóng.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableSectors.length > 0 && (
            <StockFilter
              selectedSector={activeSector}
              onSectorChange={handleSectorChange}
              availableSectors={availableSectors}
              includeDefaults={false}
            />
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            {isZoomed && (
              <span className="mr-1 rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-xs text-muted-foreground tabular-nums">
                {formatPercent(activeXDomain[0])}–{formatPercent(activeXDomain[1])}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleZoomIn}
              disabled={!canZoomIn}
              title="Phóng to quanh tâm"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              Phóng to
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleZoomOut}
              disabled={!isZoomed}
              title="Thu nhỏ"
            >
              <ZoomOut className="h-3.5 w-3.5" />
              Thu nhỏ
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetZoom}
              disabled={!isZoomed}
              title="Đặt lại vùng nhìn ban đầu"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        {availableSectors.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {availableSectors.map((sector) => {
              const key = sector.toLowerCase();
              const color = sectorColorMap.get(key) ?? "var(--color-risk)";
              const count = sectorCounts.get(key) ?? 0;
              const isSelected =
                activeSector === "all" || activeSector.toLowerCase() === key;
              return (
                <button
                  key={sector}
                  type="button"
                  onClick={() =>
                    handleSectorChange(
                      activeSector.toLowerCase() === key ? "all" : sector,
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors",
                    isSelected
                      ? count > 0
                        ? "border-border bg-background text-foreground"
                        : "border-border/70 bg-muted/40 text-muted-foreground"
                      : "border-transparent bg-muted/40 opacity-50 hover:opacity-80",
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span>{sector}</span>
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {filteredData.length === 0 ? (
          <div
            className="flex h-[360px] flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground"
            role="status"
          >
            <span>
              {activeSector !== "all"
                ? `Không có mã cổ phiếu nào thuộc ngành "${activeSector}" trong dữ liệu hiện tại.`
                : "Chưa có đủ dữ liệu risk và return để hiển thị biểu đồ."}
            </span>
            {activeSector !== "all" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSectorChange("all")}
              >
                Xem tất cả ngành
              </Button>
            )}
          </div>
        ) : (
          <div ref={chartWrapperRef} className="relative">
            <ChartContainer
              config={chartConfig}
              className="h-[360px] w-full min-w-0 cursor-crosshair select-none text-foreground"
            >
              <ScatterChart
                accessibilityLayer
                margin={{ top: 28, right: 24, bottom: 32, left: 18 }}
                onMouseDown={handleChartMouseDown}
                onMouseMove={handleChartMouseMove}
                onMouseUp={handleChartMouseUp}
              >
                <ChartScaleBridge bridgeRef={bridgeRef} />
                <CartesianGrid
                  stroke="var(--border)"
                  strokeDasharray="3 3"
                  vertical
                />
                <XAxis
                  type="number"
                  dataKey="risk"
                  name="Risk"
                  domain={activeXDomain}
                  ticks={xTicks}
                  allowDataOverflow
                  tickFormatter={formatPercent}
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                  label={{
                    value: "Risk (%)",
                    position: "insideBottomRight",
                    offset: -18,
                    fill: "var(--muted-foreground)",
                    fontSize: 12,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="return"
                  name="Return"
                  domain={activeYDomain}
                  ticks={yTicks}
                  allowDataOverflow
                  tickFormatter={formatPercent}
                  tick={{ fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                  label={{
                    value: "Return (%)",
                    angle: -90,
                    position: "insideLeft",
                    offset: 2,
                    fill: "var(--muted-foreground)",
                    fontSize: 12,
                  }}
                />
                <ReferenceLine
                  x={0}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <ReferenceLine
                  y={0}
                  stroke="var(--muted-foreground)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <Tooltip
                  cursor={{
                    stroke: "var(--muted-foreground)",
                    strokeDasharray: "4 4",
                  }}
                  content={RiskReturnTooltip}
                />
                <Scatter
                  name="Stocks"
                  data={visibleData}
                  fill="var(--color-risk)"
                  isAnimationActive={false}
                  label={{
                    dataKey: "symbol",
                    position: "top",
                    offset: 8,
                    fill: "var(--foreground)",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {visibleData.map((point) => (
                    <Cell
                      key={point.symbol}
                      fill={
                        point.sector
                          ? (sectorColorMap.get(point.sector.trim().toLowerCase()) ??
                            "var(--color-risk)")
                          : "var(--color-risk)"
                      }
                    />
                  ))}
                </Scatter>
                {dragSelection && (
                  <ReferenceArea
                    x1={Math.min(dragSelection.start.x, dragSelection.end.x)}
                    x2={Math.max(dragSelection.start.x, dragSelection.end.x)}
                    y1={Math.min(dragSelection.start.y, dragSelection.end.y)}
                    y2={Math.max(dragSelection.start.y, dragSelection.end.y)}
                    stroke="var(--color-risk)"
                    strokeOpacity={0.65}
                    strokeDasharray="4 4"
                    fill="var(--color-risk)"
                    fillOpacity={0.14}
                  />
                )}
              </ScatterChart>
            </ChartContainer>

            {isZoomed && visibleData.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="pointer-events-auto flex items-center gap-3 rounded-lg border bg-background/95 px-4 py-2.5 text-sm shadow-sm">
                  <span className="text-muted-foreground">
                    Không có mã cổ phiếu nào trong vùng đang zoom.
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={handleResetZoom}
                  >
                    Đặt lại
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
