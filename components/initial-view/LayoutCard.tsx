'use client'

import React from 'react';
import { CanvasElement } from '@/lib/canvas-context';

interface LayoutCardProps {
  layout: CanvasElement[];
  canvasSize: { width: number; height: number };
  onClick: () => void;
}

export const LayoutCard: React.FC<LayoutCardProps> = ({ layout, canvasSize, onClick }) => {
  const aspectRatio = canvasSize.width / canvasSize.height;
  
  return (
    <div 
      onClick={onClick}
      className="group relative bg-white border border-neutral-200 rounded-xl overflow-hidden cursor-pointer hover:border-blue-500 hover:shadow-lg transition-all duration-300 flex flex-col"
    >
      <div className="relative bg-neutral-50 overflow-hidden p-4 flex items-center justify-center h-[280px]">
        <div 
          className="relative border border-neutral-200 bg-white shadow-sm overflow-hidden shrink-0"
          style={{ 
            aspectRatio: `${canvasSize.width} / ${canvasSize.height}`,
            width: '10000px',
            maxWidth: '100%',
            maxHeight: '100%',
            containerType: 'inline-size'
          }}
        >
          {layout.map((el, i) => {
            const scaleX = 100 / canvasSize.width;
            const scaleY = 100 / canvasSize.height;
            
            return (
              <div
                key={i}
                className="absolute"
                style={{
                  left: `${el.x * scaleX}%`,
                  top: `${el.y * scaleY}%`,
                  width: `${el.width * scaleX}%`,
                  height: `${el.height * scaleY}%`,
                  backgroundColor: el.type === 'text' ? '#333333' : (el.style?.backgroundColor || '#f5f5f5'),
                  border: el.style?.border || ((el.type === 'placeholder' || el.type === 'image') ? '1px dashed #cbd5e1' : (el.type === 'text' ? 'none' : '1px solid #e5e5e5')),
                  borderRadius: el.type === 'circle' ? '50%' : (el.style?.borderRadius || '0px'),
                  opacity: el.style?.opacity !== undefined ? el.style.opacity : 1,
                  transform: el.style?.rotation ? `rotate(${el.style.rotation}deg)` : undefined,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden'
                }}
              >
                {el.type === 'text' && (
                  <div 
                    className="leading-tight text-white px-1 text-center truncate w-full flex items-center justify-center h-full"
                    style={{
                      fontSize: `${Math.max(2, (el.style?.fontSize || 24) * scaleX * 1.5)}cqi`, // Scale font size with container width
                      fontWeight: el.style?.fontWeight || 'bold',
                      textAlign: (el.style?.textAlign as any) || 'center',
                    }}
                  >
                    {el.content}
                  </div>
                )}
                {(el.type === 'placeholder' || el.type === 'image') && (
                  <div className="w-1/2 h-1/2 border border-neutral-200 opacity-20" />
                )}
                {el.type === 'shape' && (
                  <div 
                    className="w-full h-full" 
                    style={{
                      clipPath: (() => {
                        const shape = el.content?.toLowerCase() || '';
                        if (shape.includes('triangle')) return 'polygon(50% 0%, 0% 100%, 100% 100%)';
                        if (shape.includes('diamond')) return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
                        if (shape.includes('pentagon')) return 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)';
                        if (shape.includes('hexagon')) return 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)';
                        if (shape.includes('star')) return 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';
                        return 'none';
                      })()
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="p-3 border-t border-neutral-100 bg-white group-hover:bg-blue-50 transition-colors">
        <div className="text-xs font-medium text-neutral-600 group-hover:text-blue-600">Layout Option</div>
      </div>
    </div>
  );
};
