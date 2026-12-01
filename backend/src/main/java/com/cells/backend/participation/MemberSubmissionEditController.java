package com.cells.backend.participation;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/** "Fix a mistake": the author changes their own answer during the first few minutes. The member id comes from the token. */
@RestController
@RequestMapping("/api/v1/member/rooms/{roomId}/submissions/{submissionId}")
@PreAuthorize("hasRole('MEMBER')")
public class MemberSubmissionEditController {

    private final SubmissionEditService service;

    public MemberSubmissionEditController(SubmissionEditService service) {
        this.service = service;
    }

    @PutMapping
    public SubmissionResponse edit(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                   @PathVariable Long submissionId, @Valid @RequestBody SubmissionEditRequest request) {
        return service.edit(Long.valueOf(jwt.getSubject()), roomId, submissionId,
                request.content(), request.takeaway(), request.highlights());
    }
}
