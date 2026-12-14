import React, { useState, useRef, lazy, Suspense } from 'react';
import html2canvas from 'html2canvas';
import { Widget, Dataset, CanvasSettings, DataFilter } from '../../types/dashboard';
import { StandardChartRenderer } from './WidgetRenderers/StandardChartRenderer';
import { AnalyticsRenderer } from './WidgetRenderers/AnalyticsRenderer';
import { DataModelState } from '../../types/dataModel';
import { ErrorBoundary } from '../ErrorBoundary';
import { TextBoxRenderer } from './WidgetRenderers/TextBoxRenderer';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  Move,
  Settings,
  Copy,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Maximize2,
  MoreVertical,
  Layers,
  RefreshCw,
  Download,
  Table2,
  X,
} from 'lucide-react';

// 3D charts pull in Plotly (~3.5 MB); load it only when a 3D widget is actually on screen.
const Plotly3DRenderer = lazy(() =>
  import('./WidgetRenderers/Plotly3DRenderer').then((m) => ({ default: m.Plotly3DRenderer }))
);

interface Props {
  widget: Widget;
  datasets: Dataset[];
  canvas: CanvasSettings;
  globalFilters?: DataFilter[];
  dataModel?: DataModelState;
  isSelected: boolean;
  isConfiguring?: boolean;
  isPreviewMode?: boolean;
  is3dEnabled?: boolean;
  onSelect: (widgetId: string) => void;
  onUpdatePosition: (widgetId: string, x: number, y: number, width: number, height: number) => void;
  onDuplicate: (widgetId: string) => void;
  onDelete: (widgetId: string) => void;
  onOpenConfig: (widgetId: string) => void;
}

export const WidgetCard: React.FC<Props> = ({
  widget,
  datasets,
  canvas,
  globalFilters,
  dataModel,
  isSelected,
  isConfiguring = false,
  isPreviewMode = false,
  is3dEnabled = true,
  onSelect,
  onUpdatePosition,
  onDuplicate,
  onDelete,
  onOpenConfig,
}) => {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const [isFocusOpen, setIsFocusOpen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const isDraggingRef = useRef(false);
  const isResizingRef = useRef(false);
  const startMouseRef = useRef({ x: 0, y: 0 });
  const startPosRef = useRef({ x: widget.position.x, y: widget.position.y, w: widget.position.width, h: widget.position.height });

  const activeDataset = datasets.find((d) => d.id === widget.config.datasetId) || datasets[0];

  // Grid Snapping
  const snap = (val: number) => {
    if (!canvas.snapToGrid || canvas.gridGap <= 0) return val;
    return Math.round(val / canvas.gridGap) * canvas.gridGap;
  };

  // Dragging logic
  const handleMouseDownMove = (e: React.MouseEvent) => {
    if (isPreviewMode) return;
    e.stopPropagation();
    onSelect(widget.id);

    isDraggingRef.current = true;
    startMouseRef.current = { x: e.clientX, y: e.clientY };
    startPosRef.current = {
      x: widget.position.x,
      y: widget.position.y,
      w: widget.position.width,
      h: widget.position.height,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      requestAnimationFrame(() => {
        const dx = (moveEvent.clientX - startMouseRef.current.x) / canvas.zoom;
        const dy = (moveEvent.clientY - startMouseRef.current.y) / canvas.zoom;

        const newX = Math.max(0, snap(startPosRef.current.x + dx));
        const newY = Math.max(0, snap(startPosRef.current.y + dy));

        onUpdatePosition(widget.id, newX, newY, startPosRef.current.w, startPosRef.current.h);
      });
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Resizing logic
  const handleMouseDownResize = (e: React.MouseEvent) => {
    if (isPreviewMode) return;
    e.stopPropagation();
    onSelect(widget.id);

    isResizingRef.current = true;
    startMouseRef.current = { x: e.clientX, y: e.clientY };
    startPosRef.current = {
      x: widget.position.x,
      y: widget.position.y,
      w: widget.position.width,
      h: widget.position.height,
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingRef.current) return;
      requestAnimationFrame(() => {
        const dx = (moveEvent.clientX - startMouseRef.current.x) / canvas.zoom;
        const dy = (moveEvent.clientY - startMouseRef.current.y) / canvas.zoom;

        const newW = Math.max(220, snap(startPosRef.current.w + dx));
        const newH = Math.max(140, snap(startPosRef.current.h + dy));

        onUpdatePosition(widget.id, startPosRef.current.x, startPosRef.current.y, newW, newH);
      });
    };

    const handleMouseUp = () => {
      isResizingRef.current = false;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Render internal component by category
  const renderContent = () => {
    if (widget.category === '3d' && !is3dEnabled) {
      return (
        <div className="w-full h-full min-h-24 flex items-center justify-center p-4 text-center bg-slate-50 border border-dashed border-slate-300 rounded-lg">
          <p className="max-w-xs text-xs font-semibold text-slate-600">{t('basic3dUnavailable')}</p>
        </div>
      );
    }
    if (widget.type === 'textbox') {
      return (
        <TextBoxRenderer
          config={widget.config}
          isPreviewMode={isPreviewMode}
        />
      );
    }
    if (widget.category === 'charts') {
      return (
        <StandardChartRenderer
          type={widget.type}
          config={widget.config}
          dataset={activeDataset}
          dataModel={dataModel}
          datasets={datasets}
          globalFilters={globalFilters}
        />
      );
    }
    if (widget.category === 'analytics') {
      return (
        <AnalyticsRenderer
          type={widget.type}
          config={widget.config}
          dataset={activeDataset}
          dataModel={dataModel}
          datasets={datasets}
          globalFilters={globalFilters}
        />
      );
    }
    if (widget.category === '3d') {
      return (
        <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-xs text-slate-400">{t('widgetLoading3d')}</div>}>
          <Plotly3DRenderer
            type={widget.type}
            config={widget.config}
            dataset={activeDataset}
          dataModel={dataModel}
          datasets={datasets}
            globalFilters={globalFilters}
          />
        </Suspense>
      );
    }
    return null;
  };

  const handleRefresh = () => setRefreshNonce((value) => value + 1);

  const handleExportCsv = () => {
    const rows = activeDataset?.cleanedData?.length ? activeDataset.cleanedData : activeDataset?.data || [];
    if (rows.length === 0) return;
    const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [columns.map(escape).join(','), ...rows.map((row) => columns.map((column) => escape(row[column])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(widget.config.title || widget.title || 'widget').replace(/[^a-z0-9_-]+/gi, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = async () => {
    if (!cardRef.current) return;
    const canvas = await html2canvas(cardRef.current, { backgroundColor: '#ffffff', scale: 2 });
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `${(widget.config.title || widget.title || 'widget').replace(/[^a-z0-9_-]+/gi, '-')}.png`;
    link.click();
  };

  const isTextBox = widget.type === 'textbox';
  const showHeader = !isPreviewMode || !isTextBox;
  const isTransparent = widget.config.backgroundColor === 'transparent';

  return (
    <div
      ref={cardRef}
      onClick={(e) => {
        if (!isPreviewMode) {
          e.stopPropagation();
          onSelect(widget.id);
        }
      }}
      style={{
        position: 'absolute',
        left: `${widget.position.x}px`,
        top: `${widget.position.y}px`,
        width: `${widget.position.width}px`,
        height: `${widget.position.height}px`,
        zIndex: !isPreviewMode && isSelected ? 700 : widget.position.zIndex,
        backgroundColor: isTransparent ? 'transparent' : (widget.config.backgroundColor || '#FFFFFF'),
      }}
      className={`group rounded-xl border transition-all flex flex-col overflow-hidden ${
        isPreviewMode
          ? isTransparent || (isTextBox && isTransparent)
            ? 'border-transparent shadow-none'
            : 'border-slate-200/80 shadow-md'
          : isSelected
          ? 'border-[#0284C7] ring-2 ring-sky-500/40 shadow-2xl'
          : isTransparent
          ? 'border-dashed border-slate-300 hover:border-sky-500 shadow-xs'
          : 'border-slate-200 hover:border-slate-300 shadow-sm hover:shadow-md'
      }`}
    >
      {/* Widget Header Bar */}
      {showHeader && (
        <div
          onMouseDown={handleMouseDownMove}
          className={`h-11 px-4 flex items-center justify-between border-b select-none ${
            isTransparent ? 'border-slate-200/40' : 'border-slate-100'
          } ${
            isPreviewMode ? 'bg-slate-50/50' : 'bg-slate-50/90 cursor-move'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!isPreviewMode && (
              <Move className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 transition-colors shrink-0" />
            )}
            <span
              className="text-xs font-bold truncate"
              dir="auto"
              style={{ color: widget.config.titleColor || '#0F172A' }}
            >
              {widget.config.title || widget.title}
            </span>
          </div>

          {/* Action Controls (Hidden in Preview Mode) */}
          {!isPreviewMode && (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0">
              <button
                onClick={(e) => { e.stopPropagation(); setIsFocusOpen(true); }}
                title="Expand"
                aria-label="Expand widget"
                className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleRefresh(); }}
                title="Refresh"
                aria-label="Refresh widget"
                className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); void handleExportPng(); }}
                title="Export PNG"
                aria-label="Export widget as PNG"
                className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleExportCsv(); }}
                title="Export CSV"
                aria-label="Export widget data as CSV"
                className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenConfig(widget.id);
                }}
                title={isConfiguring ? t('widgetCloseConfigTip') : t('widgetOpenConfigTip')}
                aria-label={isConfiguring ? t('widgetCloseConfigTip') : t('widgetOpenConfigTip')}
                className={`p-1 rounded transition-all cursor-pointer ${
                  isConfiguring
                    ? 'text-sky-600 bg-sky-100 ring-1 ring-sky-400 font-bold shadow-xs'
                    : 'text-slate-500 hover:text-sky-600 hover:bg-slate-200/60'
                }`}
              >
                <Settings className={`w-3.5 h-3.5 ${isConfiguring ? 'animate-spin-slow text-sky-600' : ''}`} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(widget.id);
                }}
                title={t('widgetDuplicateTitle')}
                aria-label={t('widgetDuplicateTitle')}
                className="p-1 text-slate-500 hover:text-sky-600 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(widget.id);
                }}
                title={t('widgetDeleteTitle')}
                aria-label={t('widgetDeleteTitle')}
                className="p-1 text-slate-500 hover:text-rose-600 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <div className="ps-1 text-sky-500/80" title={t('widgetMoveHandleTip')}>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Widget Body Workspace */}
      <div className="flex-1 p-4 min-h-0 min-w-0 relative overflow-hidden tabular-nums">
        <ErrorBoundary variant="inline" resetKey={`${widget.id}-${refreshNonce}-${JSON.stringify(widget.config).length}`}>
          {renderContent()}
        </ErrorBoundary>
      </div>

      {/* Bottom-Right Diagonal Resize Handle (Hidden in Preview Mode) */}
      {isFocusOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/55 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center" role="dialog" aria-modal="true" onMouseDown={() => setIsFocusOpen(false)}>
          <div className="w-full max-w-6xl h-[min(82vh,760px)] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col" onMouseDown={(event) => event.stopPropagation()}>
            <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{widget.config.title || widget.title}</p>
                <p className="text-[11px] text-slate-500">Focus mode · underlying data</p>
              </div>
              <button type="button" onClick={() => setIsFocusOpen(false)} aria-label="Close" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] flex-1 min-h-0">
              <div className="p-5 min-h-0 overflow-hidden tabular-nums">{renderContent()}</div>
              <div className="border-t lg:border-t-0 lg:border-s border-slate-200 overflow-auto bg-slate-50/60">
                <div className="sticky top-0 px-4 py-3 bg-slate-50/95 border-b border-slate-200 text-xs font-bold text-slate-700">Underlying data</div>
                <table className="w-full text-[11px] tabular-nums">
                  <tbody>
                    {(activeDataset?.cleanedData?.length ? activeDataset.cleanedData : activeDataset?.data || []).slice(0, 40).map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-b border-slate-100">
                        {Object.entries(row).slice(0, 4).map(([key, value]) => (
                          <td key={key} className="px-3 py-2 align-top"><span className="block text-slate-400 text-[9px]">{key}</span><span className="text-slate-700">{String(value)}</span></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {!isPreviewMode && (
        <div
          onMouseDown={handleMouseDownResize}
          className="absolute bottom-1 right-1 w-5 h-5 flex items-center justify-center cursor-se-resize text-sky-500/80 hover:text-sky-600 opacity-60 group-hover:opacity-100 transition-opacity"
          title={t('widgetResizeTip')}
        >
          <ArrowDownRight className="w-4 h-4" />
        </div>
      )}
    </div>
  );
};
