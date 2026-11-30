package com.cells.backend.sharing;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public, no sign-in: the page behind the QR code of a shared story. The random key in the URL is the only way in.
 * The response is never cached (so switching sharing off works at once) and is marked not for search engines.
 */
@RestController
@RequestMapping("/api/v1/public/shared")
public class PublicStoryController {

    private final SubmissionSharingService sharingService;

    public PublicStoryController(SubmissionSharingService sharingService) {
        this.sharingService = sharingService;
    }

    @GetMapping("/{token}")
    public ResponseEntity<PublicStoryResponse> read(@PathVariable String token) {
        return ResponseEntity.ok()
                .header("Cache-Control", "no-store")
                .header("X-Robots-Tag", "noindex, nofollow")
                .body(sharingService.publicStory(token));
    }
}
