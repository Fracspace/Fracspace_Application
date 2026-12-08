import {createContext, useContext} from 'react';

/**
 * Shared between HomeScreen and its sections:
 *   setHero(on)  the announcements header says it is drawn (the fixed header
 *                then floats over it; without it the content starts below)
 *   topInset     safe-area top, for the full-bleed header carousel
 *   focused      Home is the visible screen (carousel timer, videos)
 */
export const HomeChrome = createContext({setHero: () => {}, topInset: 0, focused: true});

export const useHomeChrome = () => useContext(HomeChrome);

/** Header height below the safe-area top (4 + 44 + 10; the board has 16 on top, trimmed 8 Dec 2026). */
export const HEADER_H = 58;
