'use client'

import React, { useState } from 'react';
import { CanvasElement, useCanvas, ElementType } from '@/lib/canvas-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Image from 'next/image';
import { Download, LayoutDashboard, Sparkles, Loader2, Plus, Minus, Grid, Magnet, Group, Ungroup, ArrowLeft, Figma } from 'lucide-react';
import * as htmlToImage from 'html-to-image';

export function TopBar() {
  const { canvasSize, setCanvasSize, elements, setElements, scale, setScale, showGrid, setShowGrid, snapToGrid, setSnapToGrid, gridSize, setGridSize, selectedIds, groupElements, ungroupElements, setIsInitialView } = useCanvas();
  const [width, setWidth] = useState(canvasSize.width.toString());
  const [height, setHeight] = useState(canvasSize.height.toString());
  const [isExporting, setIsExporting] = useState(false);

  // Sync local state with context when it changes externally (e.g. from InitialView)
  React.useEffect(() => {
    setWidth(canvasSize.width.toString());
    setHeight(canvasSize.height.toString());
  }, [canvasSize.width, canvasSize.height]);

  const isGroupSelected = selectedIds.length === 1 && elements.find(el => el.id === selectedIds[0])?.type === 'group';

  const handleResize = () => {
    const w = parseInt(width, 10);
    const h = parseInt(height, 10);
    // Only update if values are different from context to avoid unnecessary resets
    if (!isNaN(w) && !isNaN(h) && w > 0 && h > 0 && (w !== canvasSize.width || h !== canvasSize.height)) {
      setCanvasSize({ width: w, height: h });
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const node = document.getElementById('main-canvas');
      if (!node) throw new Error('Canvas not found');
      
      const dataUrl = await htmlToImage.toPng(node, {
        quality: 1,
        pixelRatio: 2,
      });

      const link = document.createElement('a');
      link.download = 'poster-design.png';
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Export failed', error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportFigma = () => {
    const svgNamespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNamespace, "svg");
    svg.setAttribute("width", canvasSize.width.toString());
    svg.setAttribute("height", canvasSize.height.toString());
    svg.setAttribute("viewBox", `0 0 ${canvasSize.width} ${canvasSize.height}`);
    svg.setAttribute("xmlns", svgNamespace);

    // Add background
    const bg = document.createElementNS(svgNamespace, "rect");
    bg.setAttribute("width", "100%");
    bg.setAttribute("height", "100%");
    bg.setAttribute("fill", "#ffffff");
    svg.appendChild(bg);

    // Sort elements by z-index (array order)
    elements.forEach(el => {
      let node: SVGElement | null = null;

      if (el.type === 'text') {
        node = document.createElementNS(svgNamespace, "text");
        
        // For Figma SVG import, text-anchor middle is best supported if we use x + width/2
        node.setAttribute("x", (el.x + el.width / 2).toString());
        node.setAttribute("y", (el.y + el.height / 2).toString());
        node.setAttribute("dominant-baseline", "middle");
        node.setAttribute("text-anchor", "middle");
        
        node.setAttribute("fill", el.style?.color || "#000000");
        node.setAttribute("font-size", (el.style?.fontSize || 24).toString());
        node.setAttribute("font-family", el.style?.fontFamily || "Inter, sans-serif");
        node.setAttribute("font-weight", el.style?.fontWeight || "normal");
        node.textContent = el.content || "";
      } else if (el.type === 'shape' || el.type === 'placeholder' || el.type === 'image') {
        node = document.createElementNS(svgNamespace, "rect");
        node.setAttribute("x", el.x.toString());
        node.setAttribute("y", el.y.toString());
        node.setAttribute("width", el.width.toString());
        node.setAttribute("height", el.height.toString());
        node.setAttribute("fill", el.style?.backgroundColor || "#e5e5e5");
        if (el.style?.borderRadius && el.style.borderRadius !== '0px') {
          node.setAttribute("rx", parseInt(el.style.borderRadius).toString());
        }
      } else if (el.type === 'circle') {
        node = document.createElementNS(svgNamespace, "ellipse");
        node.setAttribute("cx", (el.x + el.width / 2).toString());
        node.setAttribute("cy", (el.y + el.height / 2).toString());
        node.setAttribute("rx", (el.width / 2).toString());
        node.setAttribute("ry", (el.height / 2).toString());
        node.setAttribute("fill", el.style?.backgroundColor || "#e5e5e5");
      } else if (el.type === 'line') {
        node = document.createElementNS(svgNamespace, "rect");
        node.setAttribute("x", el.x.toString());
        node.setAttribute("y", el.y.toString());
        node.setAttribute("width", el.width.toString());
        node.setAttribute("height", el.height.toString());
        node.setAttribute("fill", el.style?.backgroundColor || "#000000");
      }

      if (node) {
        if (el.style?.opacity !== undefined) {
          node.setAttribute("opacity", el.style.opacity.toString());
        }
        if (el.style?.rotation) {
          node.setAttribute("transform", `rotate(${el.style.rotation} ${el.x + el.width/2} ${el.y + el.height/2})`);
        }
        svg.appendChild(node);
      }
    });

    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "export-for-figma.svg";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-14 border-b bg-white flex items-center justify-between px-4 shadow-sm z-10">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-blue-600 font-bold text-lg">
          <LayoutDashboard className="w-5 h-5" />
          <span>AI Poster Studio</span>
        </div>
        
        <div className="h-6 w-px bg-neutral-200 mx-2" />
        
        <div className="flex items-center gap-2">
          <Label className="text-xs text-neutral-500">W</Label>
          <Input 
            value={width} 
            onChange={(e) => setWidth(e.target.value)}
            onBlur={handleResize}
            onKeyDown={(e) => e.key === 'Enter' && handleResize()}
            className="w-16 h-8 text-xs"
          />
          <Label className="text-xs text-neutral-500">H</Label>
          <Input 
            value={height} 
            onChange={(e) => setHeight(e.target.value)}
            onBlur={handleResize}
            onKeyDown={(e) => e.key === 'Enter' && handleResize()}
            className="w-16 h-8 text-xs"
          />
        </div>

        <div className="h-6 w-px bg-neutral-200 mx-2" />
        
        <div className="flex items-center gap-2">
          <Label className="text-xs text-neutral-500">Grid</Label>
          <Input 
            type="number"
            value={gridSize} 
            onChange={(e) => setGridSize(parseInt(e.target.value, 10))}
            className="w-16 h-8 text-xs"
          />
        </div>

        <div className="h-6 w-px bg-neutral-200 mx-2" />

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setScale(Math.max(0.1, scale - 0.1))}>
            <Minus className="h-4 w-4" />
          </Button>
          <span className="text-xs w-10 text-center">{Math.round(scale * 100)}%</span>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setScale(Math.min(5, scale + 0.1))}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        <div className="h-6 w-px bg-neutral-200 mx-2" />

        <div className="flex items-center gap-1">
          <Button 
            variant={showGrid ? "secondary" : "ghost"} 
            size="icon" 
            className="h-8 w-8" 
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle Grid"
          >
            <Grid className="h-4 w-4" />
          </Button>
          <Button 
            variant={snapToGrid ? "secondary" : "ghost"} 
            size="icon" 
            className="h-8 w-8" 
            onClick={() => setSnapToGrid(!snapToGrid)}
            title="Snap to Grid"
          >
            <Magnet className="h-4 w-4" />
          </Button>
        </div>

        <div className="h-6 w-px bg-neutral-200 mx-2" />

        <div className="flex items-center gap-1">
          {selectedIds.length > 1 && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 gap-2 text-xs" 
              onClick={() => groupElements(selectedIds)}
              title="Group Selected Elements"
            >
              <Group className="h-4 w-4" />
              Group
            </Button>
          )}
          {isGroupSelected && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-8 gap-2 text-xs text-red-500" 
              onClick={() => ungroupElements(selectedIds[0])}
              title="Ungroup Selected Group"
            >
              <Ungroup className="h-4 w-4" />
              Ungroup
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button 
          variant="ghost" 
          size="sm" 
          className="gap-2 text-neutral-600 hover:text-blue-600 hover:bg-blue-50"
          onClick={() => setIsInitialView(true)}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to AI Layouts
        </Button>

        <Button size="sm" variant="outline" onClick={handleExportFigma} className="gap-2">
          <Figma className="w-4 h-4" />
          Export to Figma
        </Button>

        <Button size="sm" onClick={handleExport} disabled={isExporting} className="gap-2">
          {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Export PNG
        </Button>
      </div>
    </div>
  );
}
