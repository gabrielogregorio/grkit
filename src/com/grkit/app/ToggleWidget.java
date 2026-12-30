package com.grkit.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/** Home screen widget: one button that turns one of the accessibility tools on and off. */
public abstract class ToggleWidget extends AppWidgetProvider {
    private static final String TOGGLE = "com.grkit.app.TOGGLE";

    abstract ScreenTool tool();

    static void refresh(Context context) {
        for (ToggleWidget widget : new ToggleWidget[] {new TapWidget(), new NightWidget()}) {
            AppWidgetManager.getInstance(context).updateAppWidget(new ComponentName(context, widget.getClass()), widget.build(context));
        }
    }

    private RemoteViews build(Context context) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.toggle_widget);
        boolean allowed = TapService.isEnabled();
        boolean on = tool().isOn(context);
        views.setImageViewResource(R.id.icon, tool().icon);
        views.setTextViewText(R.id.label, context.getString(tool().label));
        views.setTextViewText(R.id.state, allowed ? (on ? "Ligado" : "Desligado") : "Falta permitir");
        views.setInt(R.id.widget, "setBackgroundResource", on ? R.drawable.widget_on : R.drawable.widget_off);
        // While the service is off the tap opens the app, which explains how to allow it.
        PendingIntent action = allowed
            ? PendingIntent.getBroadcast(context, tool().ordinal(), new Intent(context, getClass()).setAction(TOGGLE), PendingIntent.FLAG_IMMUTABLE)
            : PendingIntent.getActivity(context, tool().ordinal(), tool().page(context), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        views.setOnClickPendingIntent(R.id.widget, action);

        return views;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (TOGGLE.equals(intent.getAction())) {
            if (TapService.isEnabled()) {
                tool().toggle(context);
            } else {
                refresh(context);
            }
        }
    }
}
