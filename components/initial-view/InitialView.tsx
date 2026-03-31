'use client'

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, ImagePlus, Send, ArrowRight, ArrowLeft, X, Loader2, Plus, ZoomIn, ZoomOut, Maximize, Figma, FileCode2, Image as ImageIcon, FileImage } from 'lucide-react';
import { useCanvas, CanvasElement, ElementType } from '@/lib/canvas-context';
import { streamLayoutPrototypes, streamUIPrototypes } from '@/lib/gemini';
import { LayoutCard } from './LayoutCard';
import Image from 'next/image';
import { v4 as uuidv4 } from 'uuid';

export const InitialView: React.FC = () => {
  const { 
    setElements, 
    setIsInitialView, 
    canvasSize,
    setCanvasSize,
    layoutPrompt: prompt,
    setLayoutPrompt: setPrompt,
    layoutReferenceImage: referenceImage,
    setLayoutReferenceImage: setReferenceImage,
    generatedLayouts: layouts,
    setGeneratedLayouts: setLayouts,
    layoutPage: page,
    setLayoutPage: setPage,
    hasStartedLayoutGen: hasStarted,
    setHasStartedLayoutGen: setHasStarted,
    includePlaceholders,
    setIncludePlaceholders
  } = useCanvas();
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generateMode, setGenerateMode] = useState<'layout' | 'ui'>('layout');
  const [uiLayouts, setUiLayouts] = useState<{html: string}[]>([]);
  const [selectedUI, setSelectedUI] = useState<string | null>(null);
  const [uiPreviewZoom, setUiPreviewZoom] = useState(0.5);
  const [deviceSizes, setDeviceSizes] = useState({
    mobile: { width: 375, height: 812 },
    tablet: { width: 768, height: 1024 },
    desktop: { width: 1280, height: 800 }
  });
  const [exporting, setExporting] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        setReferenceImage(dataUrl);

        // Auto-detect image dimensions to set canvas size
        const img = new window.Image();
        img.onload = () => {
          // We might want to cap the size or just use the aspect ratio
          // For now, let's set the canvas size to match the image dimensions
          // but keep it within reasonable bounds if it's too large
          let targetWidth = img.width;
          let targetHeight = img.height;

          // If it's very large, scale it down while maintaining aspect ratio
          const maxDim = 2000;
          if (targetWidth > maxDim || targetHeight > maxDim) {
            const ratio = Math.min(maxDim / targetWidth, maxDim / targetHeight);
            targetWidth = Math.round(targetWidth * ratio);
            targetHeight = Math.round(targetHeight * ratio);
          }

          setCanvasSize({ width: targetWidth, height: targetHeight });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async (nextPage: number = 1, mode: 'layout' | 'ui' = generateMode) => {
    if (!prompt.trim() && !referenceImage) return;

    setIsGenerating(true);
    setError(null);
    setHasStarted(true);
    setGenerateMode(mode);
    if (nextPage === 1) {
      if (mode === 'layout') setLayouts([]);
      else setUiLayouts([]);
    }
    setPage(nextPage);

    try {
      if (mode === 'layout') {
        await streamLayoutPrototypes(
          prompt,
          canvasSize.width,
          canvasSize.height,
          (newLayout) => {
            setLayouts(prev => [...prev, newLayout]);
          },
          nextPage,
          referenceImage || undefined,
          includePlaceholders
        );
      } else {
        await streamUIPrototypes(
          prompt,
          (newUI) => {
            setUiLayouts(prev => [...prev, newUI]);
          },
          nextPage,
          referenceImage || undefined
        );
      }
    } catch (err: any) {
      console.error('Generation failed:', err);
      let message = "Failed to generate. Please try again.";
      if (err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED")) {
        message = "AI quota exceeded. Please wait a moment or try a simpler prompt.";
      }
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const selectLayout = (layout: any[]) => {
    // Ensure the canvas size is set to the current canvasSize in context
    // which should be the one used for generation
    setCanvasSize({ ...canvasSize });

    const newElements: CanvasElement[] = layout.map(el => {
      let type = (el.type === 'text' || el.type === 'image' || el.type === 'placeholder' || el.type === 'shape' || el.type === 'circle' || el.type === 'line' || el.type === 'group') ? el.type as ElementType : 'placeholder';
      
      if (type === 'placeholder') {
        type = 'image';
      }

      let content = el.content || '';
      if (type === 'image' && includePlaceholders) {
        const seed = Math.random().toString(36).substring(7);
        content = `https://picsum.photos/seed/${seed}/${Math.round(el.width)}/${Math.round(el.height)}`;
      }

      return {
        id: uuidv4(),
        type,
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        content,
        style: {
          fontSize: el.style?.fontSize || 24,
          color: type === 'text' ? '#000000' : el.style?.color,
          backgroundColor: el.style?.backgroundColor || (type === 'text' ? 'transparent' : '#f5f5f5'),
          fontFamily: el.style?.fontFamily || 'Inter',
          textAlign: el.style?.textAlign || 'center',
          fontWeight: el.style?.fontWeight || 'normal',
          borderRadius: el.style?.borderRadius || (type === 'circle' ? '50%' : '0px'),
          opacity: el.style?.opacity !== undefined ? el.style.opacity : 1,
          rotation: el.style?.rotation || 0,
          transform: el.style?.rotation ? `rotate(${el.style.rotation}deg)` : undefined,
          border: el.style?.border || (type === 'image' ? '2px dashed #cbd5e1' : 'none'),
        }
      };
    });
    setElements(newElements);
    setIsInitialView(false);
  };

  const handleExport = async (device: 'mobile' | 'tablet' | 'desktop', format: 'svg' | 'png' | 'css' | 'figma') => {
    setExporting(`${device}-${format}`);
    try {
      if (format === 'css') {
        const srcDoc = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      body { margin: 0; padding: 0; font-family: system-ui, sans-serif; }
    </style>
  </head>
  <body>
    ${selectedUI}
  </body>
</html>`;
        const blob = new Blob([srcDoc], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ui-${device}.html`;
        link.click();
        URL.revokeObjectURL(url);
        setExporting(null);
        return;
      }

      const iframe = document.getElementById(`iframe-${device}`) as HTMLIFrameElement;
      if (!iframe || !iframe.contentDocument) {
        throw new Error('Could not access iframe content.');
      }

      const node = iframe.contentDocument.documentElement;
      const htmlToImage = await import('html-to-image');

      if (format === 'png') {
        const dataUrl = await htmlToImage.toPng(node, { backgroundColor: '#ffffff', cacheBust: true });
        const link = document.createElement('a');
        link.download = `ui-${device}.png`;
        link.href = dataUrl;
        link.click();
      } else if (format === 'figma') {
        const srcDoc = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      body { margin: 0; padding: 0; font-family: system-ui, sans-serif; }
    </style>
  </head>
  <body>
    ${selectedUI}
  </body>
</html>`;
        try {
          await navigator.clipboard.writeText(srcDoc);
          alert('✅ 完整 HTML 代码已复制到剪贴板！\n\n要在 Figma 中获得【完全可编辑的矢量图层】：\n1. 在 Figma 社区搜索并运行 "html.to.design" 插件\n2. 在插件中选择 "Import via Code" (通过代码导入)\n3. 粘贴代码并点击导入！');
        } catch (err) {
          console.error('Clipboard write failed:', err);
          alert('❌ 复制到剪贴板失败，请尝试使用 HTML 导出按钮下载文件。');
        }
      }
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export. This might be due to cross-origin images in the preview.');
    } finally {
      setExporting(null);
    }
  };

  if (selectedUI) {
    const srcDoc = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            body { margin: 0; padding: 0; font-family: system-ui, sans-serif; }
            /* Hide scrollbar for a cleaner look */
            ::-webkit-scrollbar { width: 0px; background: transparent; }
          </style>
        </head>
        <body>
          ${selectedUI}
        </body>
      </html>
    `;

    return (
      <div className="fixed inset-0 z-50 bg-neutral-100 flex flex-col overflow-hidden">
        <div className="w-full px-6 py-4 flex justify-between items-center bg-white border-b border-neutral-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSelectedUI(null)}
              className="p-2 hover:bg-neutral-100 rounded-lg transition-colors text-neutral-500"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xl font-bold text-neutral-900 tracking-tight">Responsive UI Preview</span>
          </div>
          <div className="flex items-center gap-4 bg-neutral-100 p-1.5 rounded-lg">
            {/* Mobile */}
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium text-neutral-500 w-12">Mobile</span>
              <input type="number" value={deviceSizes.mobile.width} onChange={e => setDeviceSizes(s => ({...s, mobile: {...s.mobile, width: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
              <span className="text-neutral-400 text-xs">×</span>
              <input type="number" value={deviceSizes.mobile.height} onChange={e => setDeviceSizes(s => ({...s, mobile: {...s.mobile, height: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
            </div>
            <div className="w-px h-4 bg-neutral-300" />
            {/* Tablet */}
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium text-neutral-500 w-12">Tablet</span>
              <input type="number" value={deviceSizes.tablet.width} onChange={e => setDeviceSizes(s => ({...s, tablet: {...s.tablet, width: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
              <span className="text-neutral-400 text-xs">×</span>
              <input type="number" value={deviceSizes.tablet.height} onChange={e => setDeviceSizes(s => ({...s, tablet: {...s.tablet, height: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
            </div>
            <div className="w-px h-4 bg-neutral-300" />
            {/* Desktop */}
            <div className="flex items-center gap-1">
              <span className="text-xs font-medium text-neutral-500 w-14">Desktop</span>
              <input type="number" value={deviceSizes.desktop.width} onChange={e => setDeviceSizes(s => ({...s, desktop: {...s.desktop, width: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
              <span className="text-neutral-400 text-xs">×</span>
              <input type="number" value={deviceSizes.desktop.height} onChange={e => setDeviceSizes(s => ({...s, desktop: {...s.desktop, height: +e.target.value}}))} className="w-14 h-6 text-xs border border-neutral-200 rounded px-1 text-center" />
            </div>
          </div>
          <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-lg">
            <button 
              onClick={() => setUiPreviewZoom(z => Math.max(0.25, z - 0.1))}
              className="p-1.5 hover:bg-white rounded-md transition-colors text-neutral-600 hover:text-neutral-900 hover:shadow-sm"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-neutral-600 w-12 text-center">
              {Math.round(uiPreviewZoom * 100)}%
            </span>
            <button 
              onClick={() => setUiPreviewZoom(z => Math.min(2, z + 0.1))}
              className="p-1.5 hover:bg-white rounded-md transition-colors text-neutral-600 hover:text-neutral-900 hover:shadow-sm"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-neutral-300 mx-1" />
            <button 
              onClick={() => setUiPreviewZoom(1)}
              className="p-1.5 hover:bg-white rounded-md transition-colors text-neutral-600 hover:text-neutral-900 hover:shadow-sm"
              title="Reset Zoom"
            >
              <Maximize className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-auto p-8">
          <div 
            className="flex gap-8 items-start justify-center min-w-max transition-all duration-200"
            style={{ zoom: uiPreviewZoom } as any}
          >
            {/* Mobile View */}
          <div className="flex flex-col gap-4 items-center">
            <span className="text-sm font-medium text-neutral-500">Mobile ({deviceSizes.mobile.width}px)</span>
            <div 
              className="bg-white rounded-[3rem] border-[8px] border-neutral-800 overflow-hidden shadow-2xl relative transition-all"
              style={{ width: deviceSizes.mobile.width, height: deviceSizes.mobile.height }}
            >
              <div className="absolute top-0 inset-x-0 h-6 bg-neutral-800 rounded-b-3xl w-40 mx-auto z-10 pointer-events-none"></div>
              <iframe id="iframe-mobile" srcDoc={srcDoc} className="w-full h-full border-none" sandbox="allow-scripts allow-same-origin" />
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={() => handleExport('mobile', 'css')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'mobile-css' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />} HTML</button>
              <button onClick={() => handleExport('mobile', 'png')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'mobile-png' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />} PNG</button>
              <button onClick={() => handleExport('mobile', 'figma')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'mobile-figma' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Figma className="w-3.5 h-3.5" />} Figma</button>
            </div>
          </div>

          {/* Tablet View */}
          <div className="flex flex-col gap-4 items-center">
            <span className="text-sm font-medium text-neutral-500">Tablet ({deviceSizes.tablet.width}px)</span>
            <div 
              className="bg-white rounded-3xl border-[8px] border-neutral-800 overflow-hidden shadow-2xl transition-all"
              style={{ width: deviceSizes.tablet.width, height: deviceSizes.tablet.height }}
            >
              <iframe id="iframe-tablet" srcDoc={srcDoc} className="w-full h-full border-none" sandbox="allow-scripts allow-same-origin" />
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={() => handleExport('tablet', 'css')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'tablet-css' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />} HTML</button>
              <button onClick={() => handleExport('tablet', 'png')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'tablet-png' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />} PNG</button>
              <button onClick={() => handleExport('tablet', 'figma')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'tablet-figma' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Figma className="w-3.5 h-3.5" />} Figma</button>
            </div>
          </div>

          {/* Desktop View */}
          <div className="flex flex-col gap-4 items-center">
            <span className="text-sm font-medium text-neutral-500">Desktop ({deviceSizes.desktop.width}px)</span>
            <div 
              className="bg-white rounded-xl border-[8px] border-neutral-800 overflow-hidden shadow-2xl transition-all"
              style={{ width: deviceSizes.desktop.width, height: deviceSizes.desktop.height }}
            >
              <iframe id="iframe-desktop" srcDoc={srcDoc} className="w-full h-full border-none" sandbox="allow-scripts allow-same-origin" />
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={() => handleExport('desktop', 'css')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'desktop-css' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCode2 className="w-3.5 h-3.5" />} HTML</button>
              <button onClick={() => handleExport('desktop', 'png')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'desktop-png' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />} PNG</button>
              <button onClick={() => handleExport('desktop', 'figma')} disabled={!!exporting} className="flex items-center gap-1 px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 shadow-sm transition-colors disabled:opacity-50">{exporting === 'desktop-figma' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Figma className="w-3.5 h-3.5" />} Figma</button>
            </div>
          </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-neutral-50 flex flex-col items-center overflow-hidden">
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImageUpload} 
        className="hidden" 
        accept="image/*"
      />
      {/* Header */}
      <div className="w-full max-w-6xl px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold text-neutral-900 tracking-tight">AI Layout Ideas</span>
        </div>
        {hasStarted && (
          <button 
            onClick={() => setIsInitialView(false)}
            className="text-sm font-medium text-neutral-500 hover:text-neutral-900 transition-colors"
          >
            Skip to Editor
          </button>
        )}
      </div>

      <div className="flex-1 w-full max-w-6xl px-6 flex flex-col items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait">
          {!hasStarted ? (
            <motion.div 
              key="welcome"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center space-y-8 max-w-2xl"
            >
              <h1 className="text-5xl font-bold text-neutral-900 leading-tight">
                What layout should we <span className="text-blue-600">create</span> today?
              </h1>
              <p className="text-lg text-neutral-500">
                Upload a reference image or describe your vision. I&apos;ll generate 16 unique layout ideas for you to start with.
              </p>
              
              <div className="relative group">
                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm flex items-center gap-2 text-left"
                  >
                    <X className="w-4 h-4 cursor-pointer" onClick={() => setError(null)} />
                    {error}
                  </motion.div>
                )}
                <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
                <div className="relative bg-white border border-neutral-200 rounded-2xl shadow-xl p-4 flex flex-col gap-4">
                  <div className="flex items-center gap-4 px-2 pt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Canvas Size:</span>
                      <div className="flex items-center gap-1">
                        <input 
                          type="number" 
                          value={canvasSize.width}
                          onChange={(e) => setCanvasSize({ ...canvasSize, width: parseInt(e.target.value) || 0 })}
                          className="w-16 h-7 text-xs border border-neutral-200 rounded px-1 focus:ring-1 focus:ring-blue-500 outline-none"
                          placeholder="W"
                        />
                        <span className="text-neutral-300">×</span>
                        <input 
                          type="number" 
                          value={canvasSize.height}
                          onChange={(e) => setCanvasSize({ ...canvasSize, height: parseInt(e.target.value) || 0 })}
                          className="w-16 h-7 text-xs border border-neutral-200 rounded px-1 focus:ring-1 focus:ring-blue-500 outline-none"
                          placeholder="H"
                        />
                      </div>
                    </div>

                    <div className="h-4 w-px bg-neutral-200 mx-2" />

                    <button
                      onClick={() => setIncludePlaceholders(!includePlaceholders)}
                      className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                        includePlaceholders 
                          ? 'bg-blue-50 text-blue-600 border border-blue-100' 
                          : 'bg-neutral-50 text-neutral-500 border border-neutral-100'
                      }`}
                    >
                      <div className={`w-2 h-2 rounded-full ${includePlaceholders ? 'bg-blue-600' : 'bg-neutral-300'}`} />
                      Insert Default Images
                    </button>
                  </div>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe your poster layout (e.g., 'A modern minimalist event poster with a large hero image and bold typography')"
                    className="w-full h-32 resize-none border-none focus:ring-0 text-lg text-neutral-800 placeholder:text-neutral-400"
                  />
                  <div className="flex justify-between items-center border-t border-neutral-100 pt-4">
                    <div className="flex gap-2">
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 hover:bg-neutral-100 rounded-lg transition-colors text-neutral-500 flex items-center gap-2"
                      >
                        <ImagePlus className="w-5 h-5" />
                        <span className="text-sm font-medium">Reference Image</span>
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleGenerate(1, 'layout')}
                        disabled={isGenerating || (!prompt.trim() && !referenceImage)}
                        className="bg-neutral-100 hover:bg-neutral-200 disabled:bg-neutral-50 text-neutral-700 px-6 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all active:scale-95"
                      >
                        {isGenerating && generateMode === 'layout' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        Generate Layout
                      </button>
                      <button
                        onClick={() => handleGenerate(1, 'ui')}
                        disabled={isGenerating || (!prompt.trim() && !referenceImage)}
                        className="bg-blue-600 hover:bg-blue-700 disabled:bg-neutral-300 text-white px-6 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all shadow-lg shadow-blue-200 active:scale-95"
                      >
                        {isGenerating && generateMode === 'ui' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                        Generate UI
                      </button>
                    </div>
                  </div>
                  {referenceImage && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-neutral-200 group/img">
                      <Image src={referenceImage} alt="Reference" fill className="object-cover" />
                      <button 
                        onClick={() => setReferenceImage(null)}
                        className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full opacity-0 group-hover/img:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full h-full flex flex-col"
            >
              <div className="flex justify-between items-end mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-neutral-900">
                    {generateMode === 'layout' ? 'Layout Ideas' : 'UI Ideas'}
                  </h2>
                  <p className="text-neutral-500">Page {page} • {generateMode === 'layout' ? layouts.length : uiLayouts.length} generated</p>
                </div>
                <div className="flex gap-2 items-center">
                  <button
                    onClick={() => setIncludePlaceholders(!includePlaceholders)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                      includePlaceholders 
                        ? 'bg-blue-50 text-blue-600 border-blue-100' 
                        : 'bg-white text-neutral-500 border-neutral-200'
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full ${includePlaceholders ? 'bg-blue-600' : 'bg-neutral-300'}`} />
                    Default Images
                  </button>

                  <button 
                    onClick={() => handleGenerate(page + 1)}
                    disabled={isGenerating}
                    className="bg-white border border-neutral-200 hover:border-blue-500 text-neutral-700 px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Generate More
                  </button>
                </div>
              </div>

              <div 
                ref={scrollContainerRef}
                className="flex-1 overflow-y-auto pr-2 -mr-2 scrollbar-thin scrollbar-thumb-neutral-200"
              >
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-6 pb-12">
                  {generateMode === 'layout' ? (
                    layouts.map((layout, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: (idx % 16) * 0.05 }}
                      >
                        <LayoutCard 
                          layout={layout} 
                          canvasSize={canvasSize} 
                          onClick={() => selectLayout(layout)}
                        />
                      </motion.div>
                    ))
                  ) : (
                    uiLayouts.map((ui, idx) => {
                      const srcDoc = `
                        <!DOCTYPE html>
                        <html>
                          <head>
                            <meta charset="UTF-8">
                            <meta name="viewport" content="width=device-width, initial-scale=1.0">
                            <script src="https://cdn.tailwindcss.com"></script>
                            <style>
                              body { margin: 0; padding: 0; font-family: system-ui, sans-serif; overflow: hidden; }
                            </style>
                          </head>
                          <body>
                            ${ui.html}
                          </body>
                        </html>
                      `;
                      return (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: (idx % 16) * 0.05 }}
                          onClick={() => setSelectedUI(ui.html)}
                          className="cursor-pointer group relative aspect-[3/4] bg-white rounded-xl border border-neutral-200 overflow-hidden hover:border-blue-500 hover:shadow-xl transition-all"
                        >
                          <div className="absolute inset-0 origin-top-left scale-[0.25] w-[400%] h-[400%] pointer-events-none">
                            <iframe srcDoc={srcDoc} className="w-full h-full border-none pointer-events-none" tabIndex={-1} />
                          </div>
                          <div className="absolute inset-0 bg-blue-600/0 group-hover:bg-blue-600/5 transition-colors" />
                        </motion.div>
                      );
                    })
                  )}
                  {isGenerating && Array.from({ length: 4 }).map((_, i) => (
                    <div key={`skeleton-${i}`} className="aspect-[3/4] bg-neutral-100 rounded-xl animate-pulse flex items-center justify-center">
                      <Loader2 className="w-8 h-8 text-neutral-300 animate-spin" />
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Floating Input Bar */}
              <div className="py-6 mt-auto">
                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="max-w-3xl mx-auto mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm flex items-center gap-2"
                  >
                    <X className="w-4 h-4 cursor-pointer" onClick={() => setError(null)} />
                    {error}
                  </motion.div>
                )}
                <div className="bg-white border border-neutral-200 rounded-2xl shadow-lg p-2 flex items-center gap-2 max-w-3xl mx-auto" onPaste={(e) => {
                  const items = e.clipboardData.items;
                  for (let i = 0; i < items.length; i++) {
                    if (items[i].type.indexOf('image') !== -1) {
                      const blob = items[i].getAsFile();
                      if (blob) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const dataUrl = event.target?.result as string;
                          setReferenceImage(dataUrl);
                          
                          const img = new window.Image();
                          img.onload = () => {
                            let targetWidth = img.width;
                            let targetHeight = img.height;
                            const maxDim = 2000;
                            if (targetWidth > maxDim || targetHeight > maxDim) {
                              const ratio = Math.min(maxDim / targetWidth, maxDim / targetHeight);
                              targetWidth = Math.round(targetWidth * ratio);
                              targetHeight = Math.round(targetHeight * ratio);
                            }
                            setCanvasSize({ width: targetWidth, height: targetHeight });
                          };
                          img.src = dataUrl;
                        };
                        reader.readAsDataURL(blob);
                      }
                    }
                  }
                }}>
                  <div className="flex items-center gap-1 border-r border-neutral-100 pr-2 mr-1">
                    <input 
                      type="number" 
                      value={canvasSize.width}
                      onChange={(e) => setCanvasSize({ ...canvasSize, width: parseInt(e.target.value) || 0 })}
                      className="w-12 h-7 text-[10px] border border-neutral-100 rounded px-1 focus:ring-1 focus:ring-blue-500 outline-none text-center"
                      placeholder="W"
                    />
                    <span className="text-[10px] text-neutral-300">×</span>
                    <input 
                      type="number" 
                      value={canvasSize.height}
                      onChange={(e) => setCanvasSize({ ...canvasSize, height: parseInt(e.target.value) || 0 })}
                      className="w-12 h-7 text-[10px] border border-neutral-100 rounded px-1 focus:ring-1 focus:ring-blue-500 outline-none text-center"
                      placeholder="H"
                    />
                  </div>
                  <button 
                    onClick={() => {
                      if (referenceImage) {
                        setReferenceImage(null);
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                    className="p-2 hover:bg-neutral-100 rounded-xl transition-colors text-neutral-500 relative"
                  >
                    {referenceImage ? (
                      <div className="w-6 h-6 rounded-md overflow-hidden border border-neutral-200 relative group">
                        <Image src={referenceImage} alt="Reference" width={24} height={24} className="object-cover w-full h-full" />
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <X className="w-3 h-3 text-white" />
                        </div>
                      </div>
                    ) : (
                      <ImagePlus className="w-5 h-5" />
                    )}
                  </button>
                  <input
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Refine your request..."
                    className="flex-1 border-none focus:ring-0 text-neutral-800"
                    onKeyDown={(e) => e.key === 'Enter' && handleGenerate(1, generateMode)}
                  />
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleGenerate(1, 'layout')}
                      disabled={isGenerating}
                      className="bg-neutral-100 hover:bg-neutral-200 text-neutral-700 p-2 rounded-xl transition-all active:scale-95 disabled:opacity-50"
                      title="Generate Layout"
                    >
                      {isGenerating && generateMode === 'layout' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    </button>
                    <button
                      onClick={() => handleGenerate(1, 'ui')}
                      disabled={isGenerating}
                      className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-xl transition-all active:scale-95 disabled:opacity-50"
                      title="Generate UI"
                    >
                      {isGenerating && generateMode === 'ui' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
