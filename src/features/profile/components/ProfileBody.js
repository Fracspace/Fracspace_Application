// The Profile body between the fixed header and the fixed Help / Log out /
// Delete account block, in the order GET /app/layout?screen=profile gives.
// Same layout store, registry and per-section error boundary as Home. Once a
// layout is published it is the whole body; the bundled order (compStays,
// referral, listProperty, account, connect, about) is used only for 404
// not_published or a failed fetch with nothing saved.
import React, {useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {DEFAULT_LAYOUTS, SectionBoundary, cleanLayout, getSection, useLayout} from '@sdui';
import {trackSectionTap} from '@services/analytics';
import {bodyPlan, profileSections, rowsFor} from '../layout';
import {ProfileContext, documentsShown, purchaseShown} from '../sections';

const SCREEN = 'profile';
const FALLBACK = cleanLayout(DEFAULT_LAYOUTS.profile, SCREEN);

export function ProfileBody({value}) {
  const layout = useLayout(SCREEN);
  const sections = useMemo(() => profileSections(layout, FALLBACK), [layout]);
  // Sections with nothing to show for this user are left out before spacing is worked out.
  const docsRow = documentsShown(value);
  const purchaseRow = purchaseShown(value);
  const plan = useMemo(() => {
    const account = sections.find(s => s.type === 'account');
    return bodyPlan(sections, {
      compStays: !!value.stays?.show, // the server decides (stay-allowance, 29 Dec)
      referral: !!value.referral?.referralCode, // invite code only (Phase 4A)
      // Account whose only listed rows (Documents, My purchase) draw nothing for this user.
      account: !account || account.state === 'coming_soon' || rowsFor('account', account.props).some(r => (r.kind === 'documents' ? docsRow : r.kind === 'myPurchase' ? purchaseRow : true)),
    });
  }, [sections, value.stays?.show, value.referral?.referralCode, docsRow, purchaseRow]);

  return (
    <ProfileContext.Provider value={value}>
      {plan.map(({key, section, gap}, i) => {
        const style = gap === 'first' ? styles.first : gap === 'tight' ? styles.tight : styles.gap;
        const Component = getSection(SCREEN, section.type);
        if (!Component) {
          return null;
        }
        const s = {...section, position: i + 1};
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
