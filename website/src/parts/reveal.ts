/** `v-reveal`: a part comes in once when it is reached. The finished page shows it without script. */
import type { ObjectDirective } from 'vue';

let watcher: IntersectionObserver | null = null;
const seen = (entries: IntersectionObserverEntry[]) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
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
    // Everything above the screen counts as reached: a jump to a place further down passes it without
    // showing it, and it must not be missing when they come back.
    watcher ??= new IntersectionObserver(seen, { rootMargin: '999999px 0px -12% 0px' });
    watcher.observe(el);
  },
  unmounted: (el) => watcher?.unobserve(el),
  getSSRProps: () => ({}),
};
