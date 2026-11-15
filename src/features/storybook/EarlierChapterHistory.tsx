import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Episode, EpisodePage } from '@/shared/seasonalEpisodes';
import { Button } from '@/components/ui/button';
import { loadAdjacentChapter, useStoryImage } from './useStorybook';

function EarlierIllustration({page}: {page: EpisodePage}) {
  const image = useStoryImage(page.image_path);
  return <div className="aspect-square max-h-[42dvh]">
    {image.data && <img src={image.data} loading="lazy" alt={page.scene} className="h-full w-full object-contain" />}
    {image.isError && <Button variant="ghost" onClick={() => image.refetch()}>Reload illustration</Button>}
  </div>;
}

/** Published history is read-only. Browsing it never moves another chapter’s bookmark. */
export function EarlierChapterHistory({previous}: {previous: Episode}) {
  const [chapters, setChapters] = useState([previous]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const section = useRef<HTMLElement>(null);
  const inFlight = useRef(false);
  const active = useRef(true);
  const anchor = useRef<{node: HTMLElement; offset: number} | null>(null);
  const first = chapters[0];

  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  useLayoutEffect(() => {
    const element = section.current;
    const reader = element?.parentElement;
    if (!reader || !element) return;
    if (anchor.current) {
      reader.scrollTop += anchor.current.node.offsetTop - anchor.current.offset;
      anchor.current = null;
    } else {
      // Keep the opened Episode in view when its history first arrives.
      reader.scrollTop += element.offsetHeight + (parseFloat(getComputedStyle(reader).rowGap) || 0);
    }
  }, [chapters]);

  const loadEarlier = useCallback(async () => {
    if (inFlight.current || done) return;
    inFlight.current = true;
    setLoading(true);
    setError(false);
    try {
      const book = await loadAdjacentChapter(first, 'previous');
      if (!active.current) return;
      if (!book) { setDone(true); return; }
      const node = section.current?.querySelector('article');
      if (node) anchor.current = {node, offset: node.offsetTop};
      setChapters(current => [book, ...current]);
    } catch {
      if (active.current) setError(true);
    } finally {
      inFlight.current = false;
      if (active.current) setLoading(false);
    }
  }, [first, done]);

  useEffect(() => {
    const reader = section.current?.parentElement;
    if (!reader || done || error) return;
    function onScroll() {
      if (reader && reader.scrollTop < 180) void loadEarlier();
    }
    reader.addEventListener('scroll', onScroll, {passive: true});
    return () => reader.removeEventListener('scroll', onScroll);
  }, [loadEarlier, done, error]);

  return <section aria-label="Earlier chapters" ref={section} className="space-y-6 border-b pb-6">
    {error && <p role="alert">Earlier chapters couldn’t load. Your place is saved.</p>}
    {!done && <Button variant="ghost" disabled={loading} onClick={loadEarlier}>
      {loading ? 'Loading earlier chapter…' : error ? 'Retry earlier chapter' : 'Load earlier chapter'}
    </Button>}
    {chapters.map(book => <article key={book.id} className="space-y-4">
      <h2 className="font-serif text-xl">{book.title}</h2>
      {book.pages.map((page, index) => <div key={index} className="space-y-3">
        {page.image_path && !book.pages.slice(0, index).some(p => p.image_path === page.image_path) && <EarlierIllustration page={page}/>}
        <p className="font-serif text-lg leading-relaxed">{page.text}</p>
      </div>)}
    </article>)}
  </section>;
}
