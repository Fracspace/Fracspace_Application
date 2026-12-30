// Complimentary stay request (board "B · 19d · Complimentary stay booking").
// Takes over the legacy `Enquire` route, which the old Dashboard opened with
// {property: ownedItem}; Profile opens it with no params. Sends the old
// Enquire.js request plus propertyId and ISO dates, and lists "Your requests"
// from GET /users/me/stay-requests. Not built from the board, because there
// is no backend for them (tracker row 27): nights left, caps, Transfers
// (airport cabs and prices) and room type / suite upgrade.
// Fee notice and confirmation keep the legacy wording (product decision).
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Image, Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Animated, {FadeIn, ZoomIn} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import {Button, GlassCard, Header, Icon, PressScale, Screen, Text, colors, fonts, ls, useToast} from '@ui';
import {useStayAllowance} from '../allowance';
import {fetchStayRequests, requestCompStay} from '../api';
import {GUESTS_PER_ROOM, canSubmit, guestsLabel, maxGuestsFor, maxStayNights, nightsBetween, nightsLabel, nightsUsed, pickDay, roomsFor, roomsLabel, shortDate} from '../logic';
import {RangeCalendar} from '../components/RangeCalendar';
import {useReconnect} from '@hooks/useReconnect';

const initials = n =>
  String(n)
    .split(' ')
    .filter(w => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map(w => w[0])
    .join('');

function Thumb({p, small}) {
  const s = small ? styles.thumbSm : styles.thumb;
  return p.image ? (
    <Image source={{uri: p.image}} style={s} />
  ) : (
    <View style={[s, styles.ini]}>
      <Text style={styles.iniT}>{initials(p.name)}</Text>
    </View>
  );
}

function Label({children}) {
  return <Text style={styles.fl}>{children}</Text>;
}

function PropertyPicker({list, value, onChange}) {
  const [open, setOpen] = useState(false);
  const sel = list.find(p => p.id === value) || list[0];
  if (!sel) {
    return null;
  }
  const many = list.length > 1;
  return (
    <View style={styles.fld}>
      <Label>Property</Label>
      <PressScale to={0.98} disabled={!many} onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityState={{expanded: open}}>
        <GlassCard radius={18} inset style={styles.sel}>
          <Thumb p={sel} />
          <View style={styles.flex}>
            <Text style={styles.pn} numberOfLines={1}>
              {sel.name}
            </Text>
            {sel.city ? (
              <Text variant="caption" numberOfLines={1}>
                {sel.city}
              </Text>
            ) : null}
          </View>
          {many ? (
            <View style={open && styles.up}>
              <Icon name="chevronDown" size={18} color={colors.ink} />
            </View>
          ) : null}
        </GlassCard>
      </PressScale>
      {open ? (
        <Animated.View entering={FadeIn.duration(250)}>
          <GlassCard radius={18} inset>
            {list.map((p, i) => {
              const on = p.id === sel.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    onChange(p.id);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{selected: on}}
                  style={[styles.ddi, i > 0 && styles.ddiDiv, on && styles.ddiOn]}>
                  <Thumb p={p} small />
                  <View style={styles.flex}>
                    <Text style={styles.pn} numberOfLines={1}>
                      {p.name}
                    </Text>
                    {p.city ? (
                      <Text variant="caption" numberOfLines={1}>
                        {p.city}
                      </Text>
                    ) : null}
                  </View>
                  {on ? (
                    <View style={styles.ck}>
                      <Icon name="check" size={11} color={colors.onInk} />
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </GlassCard>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** `max`: most guests the nights left allow (null: no limit). */
function Guests({value, onChange, max = null}) {
  const full = max != null && value >= max;
  return (
    <View style={styles.fld}>
      <Label>Guests</Label>
      <GlassCard radius={18} inset style={styles.gst}>
        <View style={styles.flex}>
          <Text style={styles.pn}>{guestsLabel(value)}</Text>
          <Text variant="caption">{`${roomsLabel(roomsFor(value))} · up to ${GUESTS_PER_ROOM} guests per room`}</Text>
        </View>
        <PressScale to={0.86} onPress={() => onChange(Math.max(1, value - 1))} accessibilityLabel="Fewer guests" style={[styles.sp, value <= 1 && styles.spOff]}>
          <Text style={styles.spT}>−</Text>
        </PressScale>
        <Text style={styles.gn}>{value}</Text>
        <PressScale to={0.86} disabled={full} onPress={() => onChange(value + 1)} accessibilityLabel="More guests" style={[styles.sp, full && styles.spOff]}>
          <Text style={styles.spT}>+</Text>
        </PressScale>
      </GlassCard>
    </View>
  );
}

/** The old Enquire screen's fee notice, word for word. */
function FeeNote() {
  return (
    <GlassCard radius={18} padding={16} inset>
      <Text style={styles.noteK}>PLEASE NOTE</Text>
      <Text style={styles.noteT}>
        <Text style={styles.noteB}>Effective 1 October 2026</Text>, a cleaning and laundry fee of <Text style={styles.noteB}>₹1,500 per stay</Text> will apply to all
        complimentary stays, <Text style={styles.noteB}>irrespective of the duration of your stay.</Text>
      </Text>
      <Text variant="caption" style={styles.noteS}>
        Your accommodation remains complimentary. This fee covers cleaning and laundry services and helps us maintain a comfortable and welcoming environment for every guest.
      </Text>
    </GlassCard>
  );
}

/** `.pcd`: confirmation with the old screen's alert text. */
function Done({visible, summary, onClose}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.scrim}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.pcd}>
          <View style={styles.pck}>
            <Icon name="check" size={28} color={colors.positiveBright} />
          </View>
          <Text style={styles.pt}>Thanks for your submission!</Text>
          <Text variant="small" center style={styles.pm}>
            Our team is currently reviewing your booking request. Please allow us upto 24 hours to confirm your booking status.
          </Text>
          <View style={styles.psum}>
            <Text style={styles.psumT}>{summary}</Text>
          </View>
          <Button title="Done" variant="block" size="md" onPress={onClose} style={styles.pbtn} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const SHOWN = 5;
const STATE_TONE = {pending: ['rgba(242,184,92,0.14)', '#F2B85C'], confirmed: ['rgba(110,231,160,0.12)', colors.positiveBright]};

/** Past requests (pending or confirmed), newest first. A handful at most, so no list virtualisation. */
function StayRequests({list}) {
  if (!list.length) {
    return null;
  }
  const more = list.length - SHOWN;
  return (
    <View style={styles.fld}>
      <Label>Your requests</Label>
      <GlassCard radius={18} inset>
        {list.slice(0, SHOWN).map((r, i) => {
          const [bg, fg] = STATE_TONE[r.state] || [colors.whiteA(0.06), colors.label];
          const sub = [r.dates, r.nights, r.guests].filter(Boolean).join(' · ');
          return (
            <View key={r.key} style={[styles.req, i > 0 && styles.ddiDiv]}>
              <View style={styles.flex}>
                <Text style={styles.pn} numberOfLines={1}>
                  {r.name || 'Complimentary stay'}
                </Text>
                {sub ? (
                  <Text variant="caption" numberOfLines={1}>
                    {sub}
                  </Text>
                ) : null}
              </View>
              {r.status ? (
                <View style={[styles.rst, {backgroundColor: bg}]}>
                  <Text style={[styles.rstT, {color: fg}]}>{r.status}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </GlassCard>
      {more > 0 ? (
        <Text variant="caption" style={styles.more}>
          {`+ ${more} earlier ${more === 1 ? 'request' : 'requests'}`}
        </Text>
      ) : null}
    </View>
  );
}

export function CompStayScreen() {
  const nav = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  // Where the customer can stay: the server's list (guide, 29 Dec), which can
  // include properties they don't own when their purchase promised stays anywhere.
  const allowance = useStayAllowance();
  const list = allowance.properties;
  // Not requestable yet (e.g. the purchase isn't complete): the server's
  // message and past requests only, no dates or Submit.
  const waiting = allowance.loaded && !allowance.canRequest;
  // A property opened from its holding (the old Dashboard passes it) is picked
  // first when the server lists it, or added when it doesn't yet; only while
  // the server allows a request at all.
  const passed = route.params?.property;
  const passedName = passed?.propertyDetails?.name;
  const options = useMemo(() => {
    if (!allowance.canRequest || !passedName || list.some(p => p.name === passedName)) {
      return list;
    }
    const d = passed.propertyDetails;
    return [{id: d._id || passedName, propertyId: d._id || passed.propertyId || null, name: passedName, city: d.location || '', image: d.image?.Image1 || null, raw: passed}, ...list];
  }, [allowance.canRequest, list, passed, passedName]);
  const [pid, setPid] = useState(null);
  const property = options.find(p => p.id === pid) || (passedName && options.find(p => p.name === passedName)) || options[0];
  const [range, setRange] = useState({cin: null, cout: null});
  const [guests, setGuests] = useState(2);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [requests, setRequests] = useState([]);

  const loadRequests = useCallback(() => {
    fetchStayRequests()
      .then(setRequests)
      .catch(() => {});
  }, []);
  useEffect(loadRequests, [loadRequests]);
  useReconnect(loadRequests);

  // Nights this property can still be booked for (stay-allowance); null: no limit sent.
  // Each room (2 guests) uses a night per night: 4 guests for 3 nights use 6.
  const max = property?.nightsLeft ?? null;
  const noNights = max === 0;
  const nights = nightsBetween(range.cin, range.cout);
  const rooms = roomsFor(guests);
  const longest = maxStayNights(max, guests); // the calendar's limit for this many guests
  const tooLong = max != null && nights > 0 && nightsUsed(nights, guests) > max;
  const ok = canSubmit({property, ...range, guests, max});
  const uses = max != null && nights > 0 ? ` · uses ${nightsLabel(nightsUsed(nights, guests))}` : '';
  const sumTop = ok ? `${property.name} · ${roomsLabel(rooms)}` : 'Pick your dates';
  const sumBot = ok ? `${shortDate(range.cin)} → ${shortDate(range.cout)} · ${guestsLabel(guests)}${uses}` : tooLong ? `Up to ${nightsLabel(longest)} for ${guestsLabel(guests)}` : 'Check-in and check-out';
  const pickProperty = id => {
    setPid(id);
    setRange({cin: null, cout: null}); // the next property may allow fewer nights
  };

  const submit = async () => {
    if (!ok) {
      toast(!property ? 'No property to book a stay at' : tooLong ? `${roomsLabel(rooms)} for ${nightsLabel(nights)} uses ${nightsLabel(nightsUsed(nights, guests))}; you have ${nightsLabel(max)} left` : 'Select check-in and check-out');
      return;
    }
    setBusy(true);
    try {
      await requestCompStay({propertyId: property.propertyId, propertyName: property.name, ...range, guests});
      loadRequests();
      setDone(`${property.name} · ${shortDate(range.cin)} → ${shortDate(range.cout)} · ${guestsLabel(guests)}`);
      setRange({cin: null, cout: null});
    } catch (e) {
      toast(e?.response?.data?.message || (e?.request ? 'Please check your internet connection' : e?.message) || 'Could not send your request');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen withTabBar={false} header={<Header title="Complimentary stay" back />}>
      <ScrollView contentContainerStyle={[styles.tb, {paddingBottom: 130 + insets.bottom}]} showsVerticalScrollIndicator={false}>
        {options.length ? (
          <PropertyPicker list={options} value={property?.id} onChange={pickProperty} />
        ) : (
          <GlassCard padding={16} inset>
            <Text style={styles.pn}>{waiting && allowance.message ? 'Complimentary stays' : 'No property to book a stay at'}</Text>
            <Text variant="caption" style={styles.noteS}>
              {allowance.message || 'Complimentary stays can be requested at the properties you co-own.'}
            </Text>
          </GlassCard>
        )}
        {noNights && !waiting ? (
          <GlassCard padding={16} inset>
            <Text style={styles.pn}>No nights left</Text>
            <Text variant="caption" style={styles.noteS}>
              {`You’ve used all your complimentary nights at ${property.name}.`}
            </Text>
          </GlassCard>
        ) : null}
        {waiting || noNights ? null : (
          <>
            <View style={styles.fld}>
              <View style={styles.flRow}>
                <Label>Dates</Label>
                {max != null ? <Text style={styles.left}>{`${nightsLabel(max)} left`}</Text> : null}
              </View>
              <RangeCalendar cin={range.cin} cout={range.cout} max={longest} onPick={dt => setRange(r => pickDay(r, dt, undefined, longest))} />
            </View>
            <Guests value={guests} onChange={setGuests} max={maxGuestsFor(max, nights)} />
            <FeeNote />
          </>
        )}
        <StayRequests list={requests} />
      </ScrollView>
      {waiting || noNights ? null : (
        <View style={[styles.dock, {bottom: 14 + insets.bottom}]}>
          <View style={styles.flex}>
            <Text variant="caption" numberOfLines={1}>
              {sumTop}
            </Text>
            <Text style={styles.dockB} numberOfLines={1}>
              {sumBot}
            </Text>
          </View>
          <Button title="Submit" onPress={submit} loading={busy} disabled={busy} style={[styles.go, !ok && styles.goOff]} />
        </View>
      )}
      <Done
        visible={!!done}
        summary={done}
        onClose={() => {
          setDone(null);
          nav.goBack();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  req: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14},
  rst: {height: 22, paddingHorizontal: 8, borderRadius: 999, justifyContent: 'center'},
  rstT: {fontFamily: fonts.extrabold, fontSize: 10.5},
  more: {marginTop: 8, marginHorizontal: 4},
  flex: {flex: 1, minWidth: 0},
  tb: {paddingTop: 18, paddingHorizontal: 20, gap: 12},
  fld: {gap: 8},
  flRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  left: {fontFamily: fonts.bold, fontSize: 12, color: colors.positiveBright, marginRight: 2},
  fl: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), textTransform: 'uppercase', color: '#8E8E93', marginLeft: 2},
  sel: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 10, paddingRight: 14},
  up: {transform: [{rotate: '180deg'}]},
  thumb: {width: 44, height: 44, borderRadius: 12},
  thumbSm: {width: 36, height: 36, borderRadius: 10},
  ini: {alignItems: 'center', justifyContent: 'center', backgroundColor: '#1A1F3A', borderWidth: 1, borderColor: 'rgba(222,222,222,0.25)'},
  iniT: {fontFamily: fonts.extrabold, fontSize: 12, color: colors.textSoft},
  pn: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  ddi: {flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingLeft: 8, paddingRight: 14},
  ddiDiv: {borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)'},
  ddiOn: {backgroundColor: 'rgba(245,245,247,0.06)'},
  ck: {width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink},
  gst: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingRight: 12, paddingLeft: 16},
  sp: {width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#232327'},
  spOff: {opacity: 0.4},
  spT: {fontFamily: fonts.bold, fontSize: 18, lineHeight: 22, color: colors.white, includeFontPadding: false},
  gn: {minWidth: 22, textAlign: 'center', fontFamily: fonts.bold, fontSize: 16, color: colors.white},
  noteK: {fontFamily: fonts.extrabold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: colors.goldDeep},
  noteT: {marginTop: 8, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSoft},
  noteB: {fontFamily: fonts.bold, color: colors.white},
  noteS: {marginTop: 8, lineHeight: 17},
  dock: {position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingRight: 12, paddingLeft: 18, borderRadius: 24, backgroundColor: '#161519', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', zIndex: 30, elevation: 30},
  dockB: {marginTop: 2, fontFamily: fonts.bold, fontSize: 13.5, color: colors.white},
  go: {height: 50, borderRadius: 16, paddingHorizontal: 26},
  goOff: {opacity: 0.4},
  scrim: {flex: 1, backgroundColor: 'rgba(5,5,7,0.65)', alignItems: 'center', justifyContent: 'center', padding: 24},
  pcd: {width: '100%', maxWidth: 320, paddingTop: 26, paddingHorizontal: 22, paddingBottom: 18, borderRadius: 28, alignItems: 'center', backgroundColor: colors.glassMid, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)'},
  pck: {width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(110,231,160,0.14)'},
  pt: {marginTop: 14, fontFamily: fonts.bold, fontSize: 18, color: colors.white, textAlign: 'center'},
  pm: {marginTop: 6, lineHeight: 19},
  psum: {alignSelf: 'stretch', marginTop: 14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.bgRaised},
  psumT: {fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.navText, textAlign: 'center'},
  pbtn: {alignSelf: 'stretch', marginTop: 16},
});
