package com.astratechno.motionplay;

import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;

/**
 * Hands a phone's question to the page, where the desk is, and waits for the answer:
 * {"t":"console","id","phone","name","ask"} -> {"t":"console","id","answer"}. Pure Java, tested.
 */
final class ConsoleQuestions {
    static final int WAIT_MS = 5000;
    static final int MOST_ANSWER_CHARS = 256 * 1024;

    private final Consumer<String> toPage;
    private final AtomicInteger last = new AtomicInteger();
    private final Map<Integer, BlockingQueue<String>> waiting = new ConcurrentHashMap<>();

    ConsoleQuestions(Consumer<String> toPage) {
        this.toPage = toPage;
    }

    /** Null when the page did not answer in time. */
    String ask(ConsolePhones.Phone phone, String json) {
        int id = last.incrementAndGet();
        BlockingQueue<String> box = new ArrayBlockingQueue<>(1);
        waiting.put(id, box);
        try {
            StringBuilder sb = new StringBuilder("{\"t\":\"console\",\"id\":").append(id)
                    .append(",\"phone\":\"").append(phone.session).append("\",\"name\":");
            PoseJson.appendString(sb, phone.name);
            sb.append(",\"ask\":");
            PoseJson.appendString(sb, json);
            toPage.accept(sb.append('}').toString());
            return box.poll(WAIT_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            return null; // the server is closing
        } finally {
            waiting.remove(id);
        }
    }

    /** From the page. One that comes too late is dropped. */
    void answer(int id, String json) {
        BlockingQueue<String> box = waiting.get(id);
        if (box != null && json != null && json.length() <= MOST_ANSWER_CHARS) box.offer(json);
    }
}
