package com.cells.backend.reaction;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** A member reacts to a selected passage of a fellow member's answer. The member id comes from the token. */
@RestController
@RequestMapping("/api/v1/member/rooms/{roomId}/submissions/{submissionId}/passage-reactions")
@PreAuthorize("hasRole('MEMBER')")
public class MemberPassageReactionController {

    private final PassageReactionService service;

    public MemberPassageReactionController(PassageReactionService service) {
        this.service = service;
    }

    @GetMapping
    public List<PassageReactionSummary> list(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                             @PathVariable Long submissionId) {
        return service.list(Long.valueOf(jwt.getSubject()), roomId, submissionId);
    }

    @PutMapping
    public List<PassageReactionSummary> react(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                              @PathVariable Long submissionId,
                                              @Valid @RequestBody PassageReactionRequest request) {
        return service.react(Long.valueOf(jwt.getSubject()), roomId, submissionId,
                request.start(), request.end(), request.type());
    }

    @DeleteMapping
    public List<PassageReactionSummary> remove(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                               @PathVariable Long submissionId,
                                               @RequestParam int start, @RequestParam int end) {
        return service.remove(Long.valueOf(jwt.getSubject()), roomId, submissionId, start, end);
    }
}
