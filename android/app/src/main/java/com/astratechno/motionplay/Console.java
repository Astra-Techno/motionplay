package com.astratechno.motionplay;

import android.content.res.AssetManager;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.util.function.Consumer;

/**
 * The operator's phone in the app: switched on by the desk, closed while the app is not on the
 * screen, and off again after a restart. Call it from the main thread; only the questions of the
 * phones come on threads of their own. See ConsoleServer and ConsolePhones.
 */
final class Console implements ConsoleServer.Desk {
    private static final String TAG = "MotionPlay";
    private static final String FOLDER = "console/";

    private final AssetManager assets;
    private final ConsolePhones phones;
    private final ConsoleQuestions questions;
    private final Runnable changed;
    private ConsoleServer server;
    private boolean wanted;

    /**
     * @param toPage  sends one message to the page, from any thread
     * @param changed a phone came or went; called on any thread
     */
    Console(AssetManager assets, String tvName, Consumer<String> toPage, Runnable changed) {
        this.assets = assets;
        this.changed = changed;
        phones = new ConsolePhones(LinkTime.REAL, tvName);
        questions = new ConsoleQuestions(toPage);
    }

    void on() {
        wanted = true;
        resume();
    }

    /** Ends every pairing too. */
    void off() {
        wanted = false;
        pause();
        phones.endAll();
    }

    void resume() {
        if (!wanted || server != null) return;
        try {
            server = new ConsoleServer(ConsoleServer.PORT, phones, this::file, this, false);
        } catch (IOException e) {
            Log.w(TAG, "the operator's phone can't be let in", e);
        }
    }

    void pause() {
        ConsoleServer s = server;
        server = null;
        if (s != null) s.close();
    }

    void end(String phone) {
        phones.end(phone);
    }

    void answer(int id, String json) {
        questions.answer(id, json);
    }

    /** Ms until the code on the screen is a new one; 0 while it is off. */
    long codeLeftMs() {
        return server == null ? 0 : phones.secretLeftMs();
    }

    /** {"t":"consoleState",...}. address: this TV's in the home network, or null. */
    String json(String address) {
        if (!wanted) return "{\"t\":\"consoleState\",\"state\":\"off\",\"phones\":[]}";
        boolean reached = server != null && address != null;
        return "{\"t\":\"consoleState\",\"state\":\"" + (reached ? "on" : "no_network") + "\""
                + (reached ? ",\"url\":\"" + ConsoleServer.url(address, server.port(),
                        phones.secret()) + "\"" : "")
                + ",\"phones\":" + phones.json() + "}";
    }

    @Override
    public String ask(ConsolePhones.Phone phone, String json) {
        return questions.ask(phone, json);
    }

    @Override
    public void phonesChanged() {
        changed.run();
    }

    private byte[] file(String name) throws IOException {
        try (InputStream in = assets.open(FOLDER + name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } catch (FileNotFoundException e) {
            return null;
        }
    }
}
