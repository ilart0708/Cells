package com.cells.backend.participation;

import java.security.SecureRandom;
import java.util.Base64;

/** Makes the random key of a public story link: 32 random bytes, 43 URL-safe characters, impossible to guess. */
public final class ShareTokens {

    private static final SecureRandom RANDOM = new SecureRandom();

    private ShareTokens() {
    }

    public static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
