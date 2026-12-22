// The Profile body between the fixed header and the fixed Help / Log out /
// Delete account block, in the order GET /app/layout?screen=profile gives.
// Same layout store, registry and per-section error boundary as Home; the
// bundled order (compStays, referral, account, connect, about) is used until
// ops publish (404 not_published), on a fetch error, and for an empty or
// unusable layout.
import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {DEFAULT_LAYOUTS, SectionBoundary, cleanLayout, getSection, useLayout} from '@sdui';
import {trackSectionTap} from '@services/analytics';
import {bodyPlan, profileSections} from '../layout';
import {ProfileContext} from '../sections';
import {ListPropertyCard} from './ListPropertyCard';

const SCREEN = 'profile';
const FALLBACK = cleanLayout(DEFAULT_LAYOUTS.profile, SCREEN);

export function ProfileBody({value}) {
  const layout = useLayout(SCREEN);
  const sections = useMemo(() => profileSections(layout, FALLBACK), [layout]);
  // Sections with nothing to show for this user are left out before spacing is worked out.
  const plan = useMemo(
    () =>
      bodyPlan(sections, {
        compStays: value.stays.length > 0, // owners with complimentary stays only
        referral: !!value.referral?.referralCode, // invite code only (Phase 4A)
      }),
    [sections, value.stays.length, value.referral?.referralCode],
  );

  return (
    <ProfileContext.Provider value={value}>
      {plan.map(({key, section, gap}) => {
        const style = gap === 'first' ? styles.first : gap === 'tight' ? styles.tight : styles.gap;
        if (!section) {
          // List a Property is not a layout type: it stays under the invite card, where it always was.
          return (
            <View key={key} style={style}>
              <ListPropertyCard onPress={() => value.go('ListProperty')} />
            </View>
          );
        }
        const Component = getSection(SCREEN, section.type);
        if (!Component) {
          return null;
        }
        const s = {...section, position: plan.findIndex(p => p.key === key) + 1};
        return (
          <SectionBoundary key={key} screen={SCREEN} section={s} resetKey={`${s.id}:${s.state}`}>
            <View style={style}>
              <Component props={s.props} state={s.state} section={s} onTap={target => trackSectionTap(SCREEN, s, target)} />
            </View>
          </SectionBoundary>
        );
      })}
    </ProfileContext.Provider>
  );
}

const styles = StyleSheet.create({
  first: {paddingHorizontal: 20, paddingTop: 22},
  tight: {paddingHorizontal: 20, paddingTop: 14},
  gap: {paddingHorizontal: 20, paddingTop: 34},
});
