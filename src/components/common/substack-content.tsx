"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { RecipeCard, type RecipeData } from "@/components/feature/recipe-card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface SubstackContentProps {
  html: string;
}

type ContentSegment =
  | { id: string; type: "html"; content: string }
  | { id: string; type: "recipe"; data: RecipeData };

function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

function parseContentSegments(html: string): ContentSegment[] {
  const regex =
    /<div\s+class="recipe-embed"\s+data-recipe-base64="([^"]+)"\s*><\/div>/g;
  const segments: ContentSegment[] = [];
  let lastIndex = 0;
  let segmentIndex = 0;

  for (const match of html.matchAll(regex)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      segments.push({
        id: `html-${segmentIndex++}`,
        type: "html",
        content: html.slice(lastIndex, matchIndex),
      });
    }

    const base64 = match[1];
    try {
      const data = JSON.parse(decodeBase64Utf8(base64)) as RecipeData;
      if (data?.recipe) {
        segments.push({
          id: `recipe-${data.recipe.id ?? segmentIndex++}`,
          type: "recipe",
          data,
        });
      }
    } catch (err) {
      console.error("Failed to decode embedded recipe data", err);
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < html.length) {
    segments.push({
      id: `html-${segmentIndex}`,
      type: "html",
      content: html.slice(lastIndex),
    });
  }

  return segments;
}

export default function SubstackContent({ html }: SubstackContentProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const segments = useMemo(() => parseContentSegments(html), [html]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest("a.image-link");

      if (anchor) {
        e.preventDefault();
        const href = anchor.getAttribute("href");
        if (href) {
          setSelectedImage(href);
        }
      }
    };

    container.addEventListener("click", handleClick);
    return () => container.removeEventListener("click", handleClick);
  }, []);

  return (
    <>
      <style>{`
        .substack-content .image-link-expand {
          display: none !important;
        }
        .substack-content a.image-link {
          cursor: zoom-in;
        }
      `}</style>
      <div ref={containerRef} className="mt-8 substack-content">
        {segments.map((segment) =>
          segment.type === "recipe" ? (
            <div key={segment.id} className="not-prose">
              <RecipeCard data={segment.data} />
            </div>
          ) : (
            <div
              key={segment.id}
              className="prose prose-lg dark:prose-invert max-w-none"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: We render pure HTML from substack API.
              dangerouslySetInnerHTML={{ __html: segment.content }}
            />
          ),
        )}
      </div>

      <Dialog
        open={!!selectedImage}
        onOpenChange={(open) => !open && setSelectedImage(null)}
      >
        {/* Visually hidden title for accessibility */}
        <DialogTitle className="sr-only">Expand Image</DialogTitle>
        <DialogContent className="max-w-4xl p-1 bg-transparent border-none shadow-none flex justify-center items-center">
          {selectedImage && (
            <div className="relative w-full h-[85vh]">
              <Image
                src={selectedImage}
                alt="Expanded view"
                fill
                className="object-contain rounded-md"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
