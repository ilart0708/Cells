package com.cells.backend.bible;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;

/** The book list lives in one place (here), so screens never keep their own copy. */
@RestController
@RequestMapping("/api/v1/bible")
@PreAuthorize("hasRole('LEADER')")
public class BibleController {

    /** Fixed data: the client may reuse it for a day without asking again (still private, never in a shared cache). */
    @GetMapping("/books")
    public List<BibleBookResponse> books(HttpServletResponse response) {
        response.setHeader("Cache-Control", "private, max-age=86400");
        return Arrays.stream(BibleBook.values())
                .map(book -> new BibleBookResponse(
                        book.name(), book.displayName(), book.chapters(), book.testament().name()))
                .toList();
    }
}