package com.cells.backend.reaction;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The leader's list of most-reacted passages for one devotion (their own room only). The leader id comes from the token. */
@RestController
@RequestMapping("/api/v1/leader/rooms/{roomId}/devotions/{devotionId}/most-reacted")
@PreAuthorize("hasRole('LEADER')")
public class LeaderMostReactedController {

    private final MostReactedService service;

    public LeaderMostReactedController(MostReactedService service) {
        this.service = service;
    }

    @GetMapping
    public List<MostReactedPassage> top(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                        @PathVariable Long devotionId) {
        return service.top(Long.valueOf(jwt.getSubject()), roomId, devotionId);
    }
}
