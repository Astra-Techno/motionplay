package com.astratechno.motionplay;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;

import java.util.ArrayList;
import java.util.Locale;

/**
 * The page's voice: text to speech for questions like "What's your name?" and one short
 * speech recognition for the answer. Only the recognised text goes to the page; no sound is
 * kept. Main thread only (SpeechRecognizer requires it); TTS callbacks are posted back to it.
 */
final class Voice implements TextToSpeech.OnInitListener {
    interface Sink {
        void send(String json);
    }

    private static final String TAG = "MotionPlay";
    private final Context context;
    private final Handler main;
    private final Sink sink;
    private TextToSpeech tts;
    private boolean ttsReady;
    private SpeechRecognizer recognizer;
    private int listening; // request id, 0 = none
    private final Runnable stopListening = () -> {
        if (recognizer != null && listening != 0) recognizer.stopListening();
    };
    private final Runnable giveUp = () -> finishListening("none", null, null);

    Voice(Context context, Handler main, Sink sink) {
        this.context = context;
        this.main = main;
        this.sink = sink;
        tts = new TextToSpeech(context, this);
    }

    boolean canListen() {
        return SpeechRecognizer.isRecognitionAvailable(context);
    }

    /** Tells the page what it can do (after its hello, and once speech is ready). */
    void announce() {
        sink.send(PoseJson.voiceReady(ttsReady, canListen()));
    }

    @Override
    public void onInit(int status) {
        main.post(() -> {
            ttsReady = status == TextToSpeech.SUCCESS && tts != null;
            if (ttsReady) {
                Locale india = Locale.forLanguageTag("en-IN");
                int ok = tts.isLanguageAvailable(india);
                tts.setLanguage(ok >= TextToSpeech.LANG_AVAILABLE ? india : Locale.US);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        spoken(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        spoken(utteranceId);
                    }

                    @Override
                    public void onStop(String utteranceId, boolean interrupted) {
                        spoken(utteranceId);
                    }
                });
            }
            announce();
        });
    }

    private void spoken(String utteranceId) {
        try {
            int id = Integer.parseInt(utteranceId);
            main.post(() -> sink.send(PoseJson.voice("spoken", id, null, null)));
        } catch (NumberFormatException ignored) {
            // not ours
        }
    }

    void say(int id, String text) {
        if (!ttsReady || text == null || text.isEmpty()) {
            sink.send(PoseJson.voice("spoken", id, null, null));
            return;
        }
        Bundle params = new Bundle();
        tts.speak(text.length() > 300 ? text.substring(0, 300) : text,
                TextToSpeech.QUEUE_FLUSH, params, Integer.toString(id));
    }

    /** Listens once for up to `ms`; the page gets "heard" with the texts, or "none". */
    void listen(int id, String lang, int ms) {
        if (!canListen()) {
            sink.send(PoseJson.voice("error", id, null, "unavailable"));
            return;
        }
        if (listening != 0) {
            if (recognizer != null) recognizer.cancel(); // one at a time
            finishListening("none", null, null);
        }
        if (tts != null) tts.stop(); // never hear our own question
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(context);
            recognizer.setRecognitionListener(new Listener());
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang == null ? "en-IN" : lang);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, context.getPackageName());
        listening = id;
        int wait = Math.max(1500, Math.min(ms, 10_000));
        main.postDelayed(stopListening, wait);
        main.postDelayed(giveUp, wait + 2500);
        try {
            recognizer.startListening(intent);
        } catch (Exception e) {
            Log.w(TAG, "speech recognition failed", e);
            finishListening("error", null, "failed");
        }
    }

    void listenDenied(int id) {
        sink.send(PoseJson.voice("error", id, null, "permission_denied"));
    }

    /** Stops speaking and listening. */
    void hush() {
        if (tts != null) tts.stop();
        if (listening != 0) {
            if (recognizer != null) recognizer.cancel();
            finishListening("none", null, null);
        }
    }

    void release() {
        hush();
        if (recognizer != null) recognizer.destroy();
        recognizer = null;
        if (tts != null) tts.shutdown();
        tts = null;
    }

    private void finishListening(String state, String[] texts, String code) {
        int id = listening;
        if (id == 0) return;
        listening = 0;
        main.removeCallbacks(stopListening);
        main.removeCallbacks(giveUp);
        sink.send(PoseJson.voice(state, id, texts, code));
    }

    private final class Listener implements RecognitionListener {
        @Override
        public void onResults(Bundle results) {
            ArrayList<String> list =
                    results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (list == null || list.isEmpty()) finishListening("none", null, null);
            else finishListening("heard", list.toArray(new String[0]), null);
        }

        @Override
        public void onError(int error) {
            if (error == SpeechRecognizer.ERROR_NO_MATCH
                    || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                finishListening("none", null, null);
            } else {
                finishListening("error", null, "code_" + error);
            }
        }

        @Override public void onReadyForSpeech(Bundle params) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rmsdB) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onPartialResults(Bundle partialResults) { }
        @Override public void onEvent(int eventType, Bundle params) { }
    }
}
