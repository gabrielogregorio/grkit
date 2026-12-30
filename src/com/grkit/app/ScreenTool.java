package com.grkit.app;

import android.content.Context;
import android.content.Intent;

/** The two tools that work over other apps, as the tiles and widgets see them. */
enum ScreenTool {
    TAPS("taps", R.string.tap_label, R.drawable.ic_tap) {
        @Override
        boolean isOn(Context context) {
            return TapService.isShown();
        }

        @Override
        void toggle(Context context) {
            TapService.show(context, !TapService.isShown());
        }
    },
    NIGHT("night", R.string.night_label, R.drawable.ic_moon) {
        @Override
        boolean isOn(Context context) {
            return TapService.isEnabled() && NightFilter.isEnabled(context);
        }

        @Override
        void toggle(Context context) {
            NightFilter.setEnabled(context, !NightFilter.isEnabled(context));
        }
    };

    final String page;
    final int label;
    final int icon;

    ScreenTool(String page, int label, int icon) {
        this.page = page;
        this.label = label;
        this.icon = icon;
    }

    abstract boolean isOn(Context context);

    abstract void toggle(Context context);

    Intent page(Context context) {
        return new Intent(context, MainActivity.class).putExtra("tool", page).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    static boolean isPage(String name) {
        for (ScreenTool tool : values()) {
            if (tool.page.equals(name)) {
                return true;
            }
        }

        return false;
    }
}
