// Per-property stamp recipes the backend publishes (GET /app/stamps; needs only
// x-api-key, everyone gets the same list). Same store as Home's stories and
// press: the saved copy (AsyncStorage) at once, a background refresh, and a
// re-render only when the cleaned list changes, e.g. a new `updatedAt`. A
// failed fetch keeps the saved copy; with none, every stamp is the default.
import {createContentStore} from '@sdui';
import {NO_RECIPES, cleanStamps} from './logic';

export const stampsStore = createContentStore({
  path: '/app/stamps',
  key: 'appStamps:v1',
  clean: cleanStamps,
  fallback: NO_RECIPES,
});

export const useStampRecipes = stampsStore.useContent;
