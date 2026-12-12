/**
 * Android: stopping a fling by tapping the ScrollView outside its content
 * view (here, the shaded side margins) never sends onMomentumScrollEnd, so
 * JS ScrollView thinks it is still scrolling and swallows every tap inside the
 * list until the list is dragged again.
 *
 * @format
 */

import { memo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

const ROWS = Array.from({ length: 200 }, (_, i) => i);

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <AppContent />
    </SafeAreaProvider>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const [touches, setTouches] = useState(0);
  const [taps, setTaps] = useState(0);
  const [begins, setBegins] = useState(0);
  const [ends, setEnds] = useState(0);
  // Mirrors ScrollView._isAnimating(): the last momentum event was a begin.
  const [scrolling, setScrolling] = useState(false);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top }]}
      // onTouchStart fires regardless of which view becomes the responder
      onTouchStart={() => setTouches(n => n + 1)}
    >
      <View style={styles.statusBar} testID="status">
        <Text style={styles.statusText}>
          Touches: {touches} / Row presses: {taps}
        </Text>
        <Text style={styles.statusText}>
          Momentum begin: {begins} / end: {ends}
        </Text>
        <Text
          style={[
            styles.statusText,
            styles.bold,
            { color: scrolling ? '#b00020' : '#1b5e20' },
          ]}
        >
          JS thinks it's scrolling: {scrolling ? 'YES' : 'no'}
        </Text>
      </View>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.column}
        onScrollBeginDrag={() => console.log('[REPRO] scrollBeginDrag')}
        onScrollEndDrag={() => console.log('[REPRO] scrollEndDrag')}
        onMomentumScrollBegin={() => {
          console.log('[REPRO] momentumBegin');
          setBegins(n => n + 1);
          setScrolling(true);
        }}
        onMomentumScrollEnd={() => {
          console.log('[REPRO] momentumEnd');
          setEnds(n => n + 1);
          setScrolling(false);
        }}
      >
        <Rows setTaps={setTaps} />
      </ScrollView>
    </View>
  );
}

const Rows = memo(function Rows({
  setTaps,
}: {
  setTaps: React.Dispatch<React.SetStateAction<number>>;
}) {
  return ROWS.map(i => (
    <Pressable
      key={i}
      testID={`row-${i}`}
      onPress={() => {
        console.log(`[REPRO] press row ${i}`);
        setTaps(n => n + 1);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Text style={styles.rowText}>Row {i}</Text>
    </Pressable>
  ));
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  statusBar: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    backgroundColor: '#fafafa',
  },
  statusText: {
    fontSize: 16,
    color: '#000',
  },
  bold: {
    fontWeight: 'bold',
  },
  // The ScrollView's own background shows in the margins: tapping there is
  // tapping the ScrollView outside its content view.
  scrollView: {
    flex: 1,
    backgroundColor: '#f6b8b8',
  },
  column: {
    width: '60%',
    alignSelf: 'center',
    backgroundColor: '#fff',
  },
  row: {
    height: 64,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ccc',
  },
  rowPressed: {
    backgroundColor: '#d0e4ff',
  },
  rowText: {
    fontSize: 16,
    color: '#000',
  },
});

export default App;
