package com.grkit.app;

/** Turns the auto clicker bar on and off. */
public class TapWidget extends ToggleWidget {
    @Override
    ScreenTool tool() {
        return ScreenTool.TAPS;
    }
}
