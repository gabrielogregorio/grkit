interface Finger {
  readonly x: number;
  readonly y: number;
}

/** What the pan responder of React Native reads from an event, with the fingers relative to the view. */
export function touchEvent(...fingers: readonly Finger[]) {
  const touches = fingers.map(({ x, y }, identifier) => ({
    identifier,
    locationX: x,
    locationY: y,
    pageX: x,
    pageY: y,
    timestamp: 1,
  }));

  const touchBank = fingers.map(({ x, y }) => ({
    touchActive: true,
    startPageX: x,
    startPageY: y,
    startTimeStamp: 1,
    currentPageX: x,
    currentPageY: y,
    currentTimeStamp: 1,
    previousPageX: x,
    previousPageY: y,
    previousTimeStamp: 1,
  }));

  return {
    nativeEvent: { ...touches[0], touches, changedTouches: touches },
    touchHistory: {
      touchBank,
      numberActiveTouches: touches.length,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: 1,
    },
  };
}

export const layoutEvent = (width: number, height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width, height } },
});
