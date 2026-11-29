package com.cells.backend.security;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.ShallowEtagHeaderFilter;

/**
 * Conditional GET for the API. Every successful GET under /api/v1 (except sign-in related paths) gets an ETag computed
 * from the response body. When the client sends the same tag back in If-None-Match and nothing changed, the answer is
 * an empty 304 instead of the whole JSON again. Browsers and the Android WebView do this by themselves, so fetch()
 * simply receives the cached body; no frontend change is needed.
 *
 * What it does not do: the controller still runs, so the database is still read. It saves payload and parsing time.
 *
 * Cache-Control is "private, no-cache": the client may keep a copy (private keeps shared caches such as the Netlify
 * proxy from storing one) but must revalidate every time, so a changed answer is never shown as current. The
 * revalidation request carries that user's own token, so one person's copy can never be served to another.
 * Spring Security's own "no-store" header is switched off in SecurityConfig, because ShallowEtagHeaderFilter does not
 * create an ETag for a response marked no-store. Everything that is not a plain GET, and every auth path, stays no-store.
 *
 * A controller may set its own Cache-Control (for example the fixed Bible book list); that value is kept.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20) // outside the security chain, after the rate limiter
public class HttpCacheFilter extends ShallowEtagHeaderFilter {

    private static final String API_PREFIX = "/api/v1/";
    private static final String AUTH_PREFIX = "/api/v1/auth/";

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(API_PREFIX);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        boolean cacheable = "GET".equals(request.getMethod())
                && !request.getRequestURI().startsWith(AUTH_PREFIX);
        if (!cacheable) {
            response.setHeader("Cache-Control", "no-store");
            chain.doFilter(request, response);
            return;
        }
        response.setHeader("Cache-Control", "private, no-cache");
        response.addHeader("Vary", "Authorization");
        super.doFilterInternal(request, response, chain);
    }
}
