/** A demonstration that is loaded after the press on its button; if that fails, it says so. */
import { defineAsyncComponent, type Component } from 'vue';
import NotLoaded from './NotLoaded.vue';

export const later = <T extends Component>(loader: () => Promise<{ default: T }>) =>
  defineAsyncComponent<T>({
    loader,
    errorComponent: NotLoaded,
    delay: 0,
    onError: (_, retry, fail, tried) => (tried < 3 ? setTimeout(retry, 600 * tried) : fail()),
  });
