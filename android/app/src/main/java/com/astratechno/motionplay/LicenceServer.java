package com.astratechno.motionplay;

import java.io.IOException;

/**
 * Where a licence with a lease is renewed without anybody doing anything. There is no such server
 * yet: BuildConfig.LICENCE_SERVER is empty, and nothing here is used
 * (docs/commercial-edition/LICENSING_GUIDE.md, "The server, later").
 */
interface LicenceServer {
    /** A new licence, or a list of withdrawn ones, as text. Not on the main thread. */
    String renew(String licence) throws IOException;
}
