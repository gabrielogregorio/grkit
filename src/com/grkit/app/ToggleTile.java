package com.grkit.app;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** Quick settings button that turns one of the accessibility tools on and off. */
public abstract class ToggleTile extends TileService {
    abstract ScreenTool tool();

    static void refresh(Context context) {
        for (Class<?> tile : new Class<?>[] {TapTile.class, NightTile.class}) {
            requestListeningState(context, new ComponentName(context, tile));
        }
    }

    @Override
    public void onStartListening() {
        paint();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onClick() {
        if (!TapService.isEnabled()) {
            // From Android 14 on, the Intent form throws.
            if (Build.VERSION.SDK_INT >= 34) {
                startActivityAndCollapse(PendingIntent.getActivity(this, tool().ordinal(), tool().page(this), PendingIntent.FLAG_IMMUTABLE));
            } else {
                startActivityAndCollapse(tool().page(this));
            }
            return;
        }
        tool().toggle(this);
        paint();
    }

    private void paint() {
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setState(tool().isOn(this) ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
            tile.updateTile();
        }
    }
}
