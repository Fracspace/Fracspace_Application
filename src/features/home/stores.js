// Home content the backend publishes (GET /app/stories, GET /app/press), with
// the bundled lists as the fallback while nothing is published.
import {createContentStore} from '@sdui';
import {PRESS, STORIES} from './content';
import {cleanPress, cleanStories} from './logic';

export const storiesStore = createContentStore({
  path: '/app/stories',
  key: 'appStories:v1',
  clean: cleanStories,
  fallback: STORIES.map(s => ({quote: '', place: '', duration: '', ...s})),
});

export const pressStore = createContentStore({
  path: '/app/press',
  key: 'appPress:v1',
  clean: cleanPress,
  fallback: PRESS.map(name => ({name, logo: null})),
});

export const useStories = storiesStore.useContent;
export const usePress = pressStore.useContent;
