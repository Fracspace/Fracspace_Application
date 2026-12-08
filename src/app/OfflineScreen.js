import React, {useEffect, useRef, useState} from 'react';
import {Modal, StatusBar, StyleSheet, View} from 'react-native';
import Animated, {FadeIn} from 'react-native-reanimated';
import {Button, Icon, Text, colors} from '@ui';
import {recheck} from '@services/net';

/**
 * Full-screen "You're offline" page (new UI), shown by App.js while the phone
 * has no internet. It is a Modal so it sits above every screen and dialog,
 * and so Android back does nothing while it shows (the screens behind it
 * stay where they were). It closes by itself when the connection returns.
 */
export function OfflineScreen({visible}) {
  const [busy, setBusy] = useState(false);
  const [still, setStill] = useState(false);
  const hideNote = useRef(null);

  useEffect(() => {
    if (!visible) {
      setStill(false);
    }
  }, [visible]);
  useEffect(() => () => clearTimeout(hideNote.current), []);

  const retry = async () => {
    setBusy(true);
    setStill(false);
    const ok = await recheck();
    setBusy(false);
    if (!ok) {
      setStill(true);
      clearTimeout(hideNote.current);
      hideNote.current = setTimeout(() => setStill(false), 3000);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
      <StatusBar barStyle="light-content" />
      <View style={styles.page}>
        <View style={styles.disc}>
          <Icon name="wifiOff" size={30} color={colors.text} />
        </View>
        <Text variant="h2" center style={styles.title}>
          You’re offline
        </Text>
        <Text variant="small" color="muted" center style={styles.text}>
          Check your Wi-Fi or mobile data. The app picks up where you left off as soon as you’re back online.
        </Text>
        <Button title="Try again" onPress={retry} loading={busy} style={styles.btn} />
        <View style={styles.noteRow}>
          {still ? (
            <Animated.View entering={FadeIn}>
              <Text variant="caption" color="label" center>
                Still no connection
              </Text>
            </Animated.View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: {flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32},
  disc: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bgRaised,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 24,
  },
  title: {marginBottom: 10},
  text: {maxWidth: 300, marginBottom: 28},
  btn: {minWidth: 160},
  noteRow: {height: 36, justifyContent: 'center'},
});
