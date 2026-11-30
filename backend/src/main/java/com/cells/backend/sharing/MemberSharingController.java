package com.cells.backend.sharing;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The author switches "Allow sharing outside CELLS" on or off for their own answer. The member id comes from the token. */
@RestController
@RequestMapping("/api/v1/member/rooms/{roomId}/submissions/{submissionId}/sharing")
@PreAuthorize("hasRole('MEMBER')")
public class MemberSharingController {

    private final SubmissionSharingService sharingService;

    public MemberSharingController(SubmissionSharingService sharingService) {
        this.sharingService = sharingService;
    }

    @PutMapping
    public ResponseEntity<SharingResponse> allow(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                                 @PathVariable Long submissionId) {
        return noStore(sharingService.allow(Long.valueOf(jwt.getSubject()), roomId, submissionId));
    }

    @DeleteMapping
    public ResponseEntity<SharingResponse> stop(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                                @PathVariable Long submissionId) {
        return noStore(sharingService.stop(Long.valueOf(jwt.getSubject()), roomId, submissionId));
    }

    // The link key must never be kept by a cache.
    private static ResponseEntity<SharingResponse> noStore(SharingResponse body) {
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(body);
    }
}
