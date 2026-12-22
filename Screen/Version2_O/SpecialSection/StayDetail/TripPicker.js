// "Your trip" on Stay Detail: dates and guests chosen before Reserve, in Review
// Booking's card style. Dates open Review's calendar sheet (StayReview/Calendar).
import React, {memo, useCallback, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Animated, {useAnimatedStyle} from 'react-native-reanimated';
import Svg, {Path} from 'react-native-svg';
import {colors, fonts, ls} from '../theme';
import {PressScale, Reveal} from '../anim';
import {Odo, useTo} from './bits';
import {MAX_ADULTS, MAX_KIDS, nightsBetween, plural, short, today as todayDate} from '../StayReview/data';
import {MAX_ROOMS} from '../api/stays';

const MUTED = '#ADA597';

function EditIcon() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 20h4L19 9l-4-4L4 16z" />
    </Svg>
  );
}

/** `.sb`: press .8 (.3s spring), disabled opacity .3 (.2s), as in Review Booking. */
function StepBtn({label, onPress, disabled, children}) {
  const o = useTo(disabled ? 0.3 : 1, 200);
  const a = useAnimatedStyle(() => ({opacity: o.value}));
  return (
    <Animated.View style={a}>
      <PressScale to={0.8} duration={300} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={styles.sb}>
        <Text style={styles.sbT}>{children}</Text>
      </PressScale>
    </Animated.View>
  );
}

function Stepper({title, sub, value, min, max, onChange, noun}) {
  const counts = useMemo(() => Array.from({length: max + 1}, (_, i) => String(i)), [max]);
  return (
    <View style={styles.grow}>
      <View style={styles.growCopy}>
        <Text style={styles.growT}>{title}</Text>
        <Text style={styles.small}>{sub}</Text>
      </View>
      <View style={styles.step}>
        <StepBtn label={`Fewer ${noun}`} onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
          −
        </StepBtn>
        <View style={styles.sn} accessibilityLiveRegion="polite" accessibilityLabel={String(value)}>
          <Odo index={value} h={22} items={counts} duration={500} textStyle={styles.snT} />
        </View>
        <StepBtn label={`More ${noun}`} onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
          +
        </StepBtn>
      </View>
    </View>
  );
}

/**
 * The card. `dates` null shows "Add date" and a prompt to choose them;
 * `suite` sets the guest limits (its per-room capacity × MAX_ROOMS).
 */
function TripPicker({dates, party, suite, priceHint, checkIn, checkOut, onOpenDates, onParty}) {
  const maxA = (suite?.maxAdults || MAX_ADULTS) * MAX_ROOMS;
  const maxC = (suite ? suite.maxChildren || 0 : MAX_KIDS) * MAX_ROOMS;
  const n = dates ? nightsBetween(dates.cin, dates.cout) : 0;
  const label = dates
    ? `Change dates, ${short(dates.cin)} to ${short(dates.cout)}`
    : 'Choose check-in and check-out dates';
  return (
    <Reveal style={[styles.card, !dates && styles.cardAsk]}>
      <View style={styles.tripHead}>
        <Text style={styles.cap}>YOUR TRIP</Text>
        <PressScale to={0.96} onPress={onOpenDates} accessibilityRole="button" style={styles.edit}>
          <Text style={styles.editT}>{dates ? 'Edit dates' : 'Add dates'}</Text>
          <EditIcon />
        </PressScale>
      </View>
      <Pressable onPress={onOpenDates} accessibilityRole="button" accessibilityLabel={label} style={styles.drow}>
        <View style={styles.dcol}>
          <Text style={styles.small}>Check-in</Text>
          <Text style={[styles.dval, !dates && styles.dvalAsk]}>{dates ? short(dates.cin) : 'Add date'}</Text>
          {checkIn ? <Text style={styles.small}>{`from ${checkIn}`}</Text> : null}
        </View>
        {n ? (
          <View style={styles.nights}>
            <Text style={styles.nightsT}>{plural(n, 'night', 'nights')}</Text>
          </View>
        ) : null}
        <View style={[styles.dcol, styles.dcolR]}>
          <Text style={styles.small}>Check-out</Text>
          <Text style={[styles.dval, !dates && styles.dvalAsk]}>{dates ? short(dates.cout) : 'Add date'}</Text>
          {checkOut ? <Text style={styles.small}>{`by ${checkOut}`}</Text> : null}
        </View>
      </Pressable>
      {dates ? null : <Text style={styles.ask}>Choose your dates to see prices and availability.</Text>}
      {priceHint ? (
        <Text style={styles.ask} accessibilityLiveRegion="polite">
          {priceHint}
        </Text>
      ) : null}
      <Stepper
        title="Adults"
        sub={suite?.maxAdults ? `Age 13+ · ${suite.maxAdults} per room` : 'Age 13+'}
        noun="adults"
        value={Math.min(party.adults, maxA)}
        min={1}
        max={maxA}
        onChange={a => onParty({...party, adults: a})}
      />
      <Stepper
        title="Children"
        sub={suite?.maxChildren ? `Age 2–12 · ${suite.maxChildren} per room` : 'Age 2–12'}
        noun="children"
        value={Math.min(party.children, maxC)}
        min={0}
        max={maxC}
        onChange={c => onParty({...party, children: c})}
      />
    </Reveal>
  );
}

export default memo(TripPicker);

/**
 * State and handlers for Review's Calendar sheet: tap check-in, then
 * check-out, Apply calls `onApply({cin, cout})`. Spread `cal` into <Calendar>.
 */
export function useDatePicker(dates, onApply) {
  const today = useMemo(todayDate, []);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const d = dates?.cin || today;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [pin, setPin] = useState(null);
  const [pout, setPout] = useState(null);
  const range = useRef({pin, pout});
  range.current = {pin, pout};

  const show = useCallback(() => {
    const d = dates?.cin || today;
    setPin(dates?.cin || null);
    setPout(dates?.cout || null);
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
    setOpen(true);
  }, [dates, today]);
  const onClose = useCallback(() => setOpen(false), []);
  const onPick = useCallback(d => {
    const {pin: from, pout: to} = range.current;
    if (!from || to || d <= from) {
      setPin(d);
      setPout(null);
    } else {
      setPout(d);
    }
  }, []);
  const onPrev = useCallback(() => setView(v => new Date(v.getFullYear(), v.getMonth() - 1, 1)), []);
  const onNext = useCallback(() => setView(v => new Date(v.getFullYear(), v.getMonth() + 1, 1)), []);
  const apply = useCallback(() => {
    const {pin: cin, pout: cout} = range.current;
    if (cin && cout) {
      setOpen(false);
      onApply({cin, cout});
    }
  }, [onApply]);

  return {open, show, cal: {open, view, pin, pout, today, onClose, onPick, onPrev, onNext, onApply: apply}};
}

const styles = StyleSheet.create({
  card: {marginTop: 20, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border},
  cardAsk: {borderColor: colors.goldA(0.35)},
  tripHead: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, paddingHorizontal: 16},
  cap: {fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: ls(0.14, 10.5), color: '#8E887F'},
  edit: {flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32},
  editT: {fontFamily: fonts.bold, fontSize: 12, color: colors.gold},
  drow: {flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16},
  dcol: {flex: 1, gap: 3},
  dcolR: {alignItems: 'flex-end'},
  dval: {fontFamily: fonts.extrabold, fontSize: 16, color: colors.white},
  dvalAsk: {color: colors.gold},
  small: {fontFamily: fonts.regular, fontSize: 11, color: MUTED},
  nights: {height: 26, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: colors.goldA(0.3), justifyContent: 'center'},
  nightsT: {fontFamily: fonts.bold, fontSize: 11, color: colors.gold},
  ask: {marginTop: -6, paddingHorizontal: 16, paddingBottom: 14, fontFamily: fonts.regular, fontSize: 12, color: MUTED},
  grow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderColor: colors.hairline,
  },
  growCopy: {gap: 2},
  growT: {fontFamily: fonts.bold, fontSize: 14, color: colors.white},
  step: {flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, borderRadius: 12, borderWidth: 1, borderColor: colors.goldA(0.22)},
  sb: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  sbT: {fontFamily: fonts.bold, fontSize: 18, color: colors.gold},
  sn: {minWidth: 18, height: 22, overflow: 'hidden', alignItems: 'center'},
  snT: {fontFamily: fonts.extrabold, fontSize: 15, color: colors.white, textAlign: 'center'},
});
