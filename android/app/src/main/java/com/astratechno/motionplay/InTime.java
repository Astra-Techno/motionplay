package com.astratechno.motionplay;

import java.io.IOException;
import java.io.InputStream;
import java.net.Socket;
import java.net.SocketTimeoutException;

/** What a visitor sends, with one time limit for all that is read, not a new one for each byte. */
final class InTime extends InputStream {
    private final Socket socket;
    private final InputStream in;
    private final long untilNs;
    private final byte[] buf = new byte[1024];
    private int at;
    private int have;

    InTime(Socket socket, int ms) throws IOException {
        this.socket = socket;
        in = socket.getInputStream();
        untilNs = System.nanoTime() + ms * 1_000_000L;
    }

    @Override
    public int read() throws IOException {
        if (at == have) {
            long left = (untilNs - System.nanoTime()) / 1_000_000L;
            if (left <= 0) throw new SocketTimeoutException();
            socket.setSoTimeout((int) left);
            have = in.read(buf);
            at = 0;
            if (have <= 0) {
                have = 0;
                return -1;
            }
        }
        return buf[at++] & 0xff;
    }
}
