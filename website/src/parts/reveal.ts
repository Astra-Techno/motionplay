/** `v-reveal`: a part comes in once when it is reached. The finished page shows it without script. */
import type { ObjectDirective } from 'vue';

let watcher: IntersectionObserver | null = null;
const seen = (entries: IntersectionObserverEntry[]) => {
  for (const e of entries) {
    // Passed already, by a jump to a place further down: it must not be missing when they come back.
    if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
    watcher!.unobserve(e.target);
    e.target.classList.add('come');
    e.target.classList.remove('wait');
  }
};
export const reveal: ObjectDirective<HTMLElement> = {
  mounted(el) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // What is already on the screen stays where it is.
    if (el.getBoundingClientRect().top < innerHeight) return;
    el.classList.add('wait');
    watcher ??= new IntersectionObserver(seen, { rootMargin: '0px 0px -12% 0px' });
    watcher.observe(el);
  },
  unmounted: (el) => watcher?.unobserve(el),
  getSSRProps: () => ({}),
};
