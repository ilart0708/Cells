package com.cells.backend.reaction;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The leader reacts to a selected passage of a member's answer in their own room. The leader id comes from the token. */
@RestController
@RequestMapping("/api/v1/leader/rooms/{roomId}/submissions/{submissionId}/passage-reactions")
@PreAuthorize("hasRole('LEADER')")
public class LeaderPassageReactionController {

    private final PassageReactionService service;

    public LeaderPassageReactionController(PassageReactionService service) {
        this.service = service;
    }

    @PutMapping
    public List<PassageReactionSummary> react(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                              @PathVariable Long submissionId,
                                              @Valid @RequestBody PassageReactionRequest request) {
        return service.leaderReacts(Long.valueOf(jwt.getSubject()), roomId, submissionId,
                request.start(), request.end(), request.type());
    }

    @DeleteMapping
    public List<PassageReactionSummary> remove(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                               @PathVariable Long submissionId,
                                               @RequestParam int start, @RequestParam int end) {
        return service.leaderRemoves(Long.valueOf(jwt.getSubject()), roomId, submissionId, start, end);
    }
}
