# Android: taps stop working after stopping a fling outside the ScrollView's content

On Android, if a fling is stopped by a touch that lands on a `ScrollView` but
outside its content view (for example the margin beside a content container
that is narrower than the ScrollView), `onMomentumScrollEnd` is never sent.
JS `ScrollView` then thinks it is still scrolling, captures every touch, and no
`Pressable` inside the list responds until the list is dragged again.

Built from the [reproducer template](https://github.com/react-native-community/reproducer-react-native)
on `react-native@0.89.0` (New Architecture, bridgeless). Verified on a Pixel 9
emulator (API 36). The code involved is Android-only; iOS was not tested.

![Stuck state](docs/stuck.png)

Video: [docs/stuck.mp4](docs/stuck.mp4)

## The app

[`ReproducerApp/App.tsx`](ReproducerApp/App.tsx) renders a full-screen
vertical `ScrollView` whose `contentContainerStyle` is a centred column
`60%` wide. The pink areas on either side are the ScrollView itself, outside
its content view. Each of the 200 rows is a `Pressable`.

The bar at the top shows:

- **Touches**: touch starts seen by a root `onTouchStart`, whoever becomes
  the responder.
- **Row presses**: `onPress` calls on the rows.
- **Momentum begin / end**: `onMomentumScrollBegin` / `onMomentumScrollEnd`
  counts.
- **JS thinks it's scrolling**: whether the last momentum event was a begin,
  which is what `ScrollView._isAnimating()` checks.

Every press and scroll event is also logged with a `[REPRO]` prefix.

## Steps to reproduce

```sh
cd ReproducerApp
yarn install
yarn android
```

1. Tap a row. "Row presses" goes up.
2. Fling the list (inside the white column).
3. While it is still moving, tap the pink margin to stop it.
4. Tap some rows.

Or with adb on a 1080x2424 phone (Pixel 9):

```sh
adb shell input tap 540 1280              # row press, counter goes up
adb shell input swipe 540 1800 540 600 40 # fling
sleep 0.4
adb shell input tap 100 1280              # stop the fling in the margin
sleep 1.5
adb shell input tap 540 1280              # row taps do nothing
adb shell input tap 540 1000
adb logcat -s ReactNativeJS:I | grep REPRO
```

## Expected

The row taps in step 4 increment "Row presses", as they do when the fling is
stopped with a tap inside the column.

## Actual

"Row presses" doesn't change, "Touches" does, and "JS thinks it's scrolling"
stays YES. `onMomentumScrollEnd` never arrives. Rows respond again only after
dragging the list, which sends a fresh momentum begin/end pair.

| Stop tap lands in | Runs | Stuck |
| ----------------- | ---- | ----- |
| Pink margin       | 15   | 15    |
| White column      | 14   | 0     |

## Why

1. A fling sends `onMomentumScrollBegin` and posts a runnable that sends
   `onMomentumScrollEnd` once scrolling settles.
2. `NestedScrollView.onInterceptTouchEvent` doesn't intercept an `ACTION_DOWN`
   outside the content child, and there is no child to take it, so it goes
   straight to `ReactScrollView.onTouchEvent`.
3. `onTouchEvent` calls `cancelPostTouchScrolling()` on `ACTION_DOWN`, removing
   that runnable. `NestedScrollView` then stops the fling itself.
4. `dragging` is only set when the touch is intercepted, so neither the
   `ACTION_UP` nor the `ACTION_CANCEL` path sends a new begin/end pair.
5. `ScrollView._isAnimating()` compares the last momentum begin and end times,
   so it stays true, and `_handleStartShouldSetResponderCapture` captures every
   touch start in the list.

When the stop tap lands inside the column, the touch is intercepted, so RN
sends a new drag and momentum begin/end pair and JS recovers. The first
fling's begin is never paired in that case either, but it doesn't matter
because a later end exists.

A possible fix is for `cancelPostTouchScrolling()` to send
`onMomentumScrollEnd` when it cancels a pending runnable after a momentum
begin. The same code exists in `ReactHorizontalScrollView` and
`ReactNestedScrollView`.

## Real-world impact

This needs a ScrollView that is wider than its content, which is rare on
phones but common on tablets and foldables, where apps centre a fixed-width
column (feeds, timelines, settings) with side margins. Stopping a fling by
tapping beside the column leaves the whole list unresponsive to taps until
the user scrolls it again.
