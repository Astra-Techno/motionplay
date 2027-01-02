package com.astratechno.motionplay;

import android.app.Activity;
import android.os.Handler;

/**
 * The build for app stores (`-Pstore`): the store brings the updates, and it does not allow an app
 * that installs its own. Same methods as the real one in src/site; it only ever says "off".
 */
final class Updater {
    interface Sink {
        void send(String json);
    }

    private final Sink sink;

    Updater(Activity activity, Handler main, Sink sink) {
        this.sink = sink;
    }

    void ask(String what, boolean playing) {
        sink.send("{\"t\":\"update\",\"state\":\"off\"}");
    }

    void pause() {
    }

    void resumed(boolean playing) {
    }

    void release() {
    }
}
