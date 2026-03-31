'use client'

import React from 'react';
import { CanvasProvider, useCanvas } from '@/lib/canvas-context';
import { TopBar } from '@/components/topbar/TopBar';
import { LeftSidebar } from '@/components/sidebar/LeftSidebar';
import { RightSidebar } from '@/components/sidebar/RightSidebar';
import { Canvas } from '@/components/canvas/Canvas';
import { InitialView } from '@/components/initial-view/InitialView';

export default function Page() {
  return (
    <CanvasProvider>
      <PageContent />
    </CanvasProvider>
  );
}

function PageContent() {
  const { isInitialView, setLayoutReferenceImage, setCanvasSize } = useCanvas();

  const handlePaste = (event: React.ClipboardEvent) => {
    const items = event.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const blob = items[i].getAsFile();
        if (blob) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const imageUrl = e.target?.result as string;
            setLayoutReferenceImage(imageUrl);
            
            const img = new Image();
            img.onload = () => {
              setCanvasSize({ width: img.width, height: img.height });
            };
            img.src = imageUrl;
          };
          reader.readAsDataURL(blob);
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-screen w-full bg-neutral-100 overflow-hidden font-sans" onPaste={handlePaste}>
      {isInitialView && <InitialView />}
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <Canvas />
        <RightSidebar />
      </div>
    </div>
  );
}
