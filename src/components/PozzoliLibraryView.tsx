import React, { useMemo, useState } from 'react';
import { mockLibrary, type SheetMusic } from '../pozzoli/data/mockData';
import { Library } from '../pozzoli/components/Library';
import { Player } from '../pozzoli/components/Player';
import { safeLocalStorage, safeJsonParse, safeJsonStringify } from '../pozzoli/utils/storage';

const STORAGE_KEY = 'batera_pozzoli_library_progress_v1';

/**
 * Wrapper integrating Pozzoli Rítmico Library & Interactive Sheet/Video Player
 * inside Batera no Tempo's Estudios section.
 */
export function PozzoliLibraryView() {
  const [library, setLibrary] = useState<SheetMusic[]>(() => {
    const saved = safeLocalStorage.getItem(STORAGE_KEY);
    const savedMap = safeJsonParse<Record<string, Partial<SheetMusic>>>(saved, {});
    return mockLibrary.map((item) => ({
      ...item,
      ...(savedMap[item.id] || {}),
    }));
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedSheet = useMemo(
    () => library.find((s) => s.id === selectedId) ?? null,
    [library, selectedId]
  );

  const selectedIndex = useMemo(
    () => (selectedId ? library.findIndex((s) => s.id === selectedId) : -1),
    [library, selectedId]
  );

  const handleUpdate = (updated: SheetMusic) => {
    setLibrary((prev) => {
      const next = prev.map((s) => (s.id === updated.id ? updated : s));
      const progressMap: Record<string, Partial<SheetMusic>> = {};
      next.forEach((s) => {
        if (s.progress) {
          progressMap[s.id] = {
            progress: s.progress,
          };
        }
      });
      const json = safeJsonStringify(progressMap);
      if (json) safeLocalStorage.setItem(STORAGE_KEY, json);
      return next;
    });
  };

  if (selectedSheet) {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950 flex flex-col">
        <Player
          sheet={selectedSheet}
          onBack={() => setSelectedId(null)}
          onUpdate={handleUpdate}
          onSessionComplete={() => {}}
          hasPrevious={selectedIndex > 0}
          hasNext={selectedIndex >= 0 && selectedIndex < library.length - 1}
          onPrevious={() => {
            if (selectedIndex > 0) setSelectedId(library[selectedIndex - 1].id);
          }}
          onNext={() => {
            if (selectedIndex >= 0 && selectedIndex < library.length - 1) {
              setSelectedId(library[selectedIndex + 1].id);
            }
          }}
        />
      </div>
    );
  }

  return <Library library={library} onSelect={(sheet) => setSelectedId(sheet.id)} />;
}
