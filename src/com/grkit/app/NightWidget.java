package com.grkit.app;

/** Turns the night filter on and off. */
public class NightWidget extends ToggleWidget {
    @Override
    ScreenTool tool() {
        return ScreenTool.NIGHT;
    }
}
