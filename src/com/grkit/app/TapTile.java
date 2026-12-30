package com.grkit.app;

/** Turns the auto clicker bar on and off. */
public class TapTile extends ToggleTile {
    @Override
    ScreenTool tool() {
        return ScreenTool.TAPS;
    }
}
