import React, {memo, useCallback, useMemo} from 'react';
import {trackSectionTap} from '@services/analytics';
import {getSection} from './registry';
import {SectionBoundary} from './SectionBoundary';
import {SectionContainer} from './SectionContainer';
import {useLayout} from './useLayout';

// Sections that sit flush with the top of the screen (no gap above).
const FLUSH = new Set(['announcements']);

const SectionSlot = memo(function SectionSlot({screen, section, Component, first, afterHero}) {
  const onTap = useCallback(target => trackSectionTap(screen, section, target), [screen, section]);
  return (
    <SectionBoundary screen={screen} section={section} resetKey={`${section.id}:${section.state}`}>
      <SectionContainer flush={first && FLUSH.has(section.type)} tight={afterHero}>
        <Component props={section.props} state={section.state} section={section} onTap={onTap} />
      </SectionContainer>
    </SectionBoundary>
  );
});

/**
 * Draws a screen's sections in the order the layout gives. Put it inside the
 * screen's ScrollView. Unknown types are skipped; a crashing section is
 * dropped on its own.
 */
export function SectionRenderer({screen}) {
  const layout = useLayout(screen);
  const items = useMemo(
    () =>
      layout.sections
        .map(s => ({section: s, Component: getSection(screen, s.type)}))
        .filter(x => x.Component)
        .map((x, i) => ({...x, section: {...x.section, position: i + 1}})),
    [layout, screen],
  );
  return items.map(({section, Component}, i) => (
    <SectionSlot
      key={section.id}
      screen={screen}
      section={section}
      Component={Component}
      first={i === 0}
      afterHero={i === 1 && FLUSH.has(items[0].section.type)}
    />
  ));
}
