package com.grkit.app;

/** Turns the night filter on and off. */
public class NightTile extends ToggleTile {
    @Override
    ScreenTool tool() {
        return ScreenTool.NIGHT;
    }
}
