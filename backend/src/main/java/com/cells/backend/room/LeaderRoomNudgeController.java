package com.cells.backend.room;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/** The leader's "line is stuck" reminder time for one of their own rooms. The leader id comes from the token. */
@RestController
@RequestMapping("/api/v1/leader/rooms/{roomId}/nudge-time")
@PreAuthorize("hasRole('LEADER')")
public class LeaderRoomNudgeController {

    private final RoomNudgeService service;

    public LeaderRoomNudgeController(RoomNudgeService service) {
        this.service = service;
    }

    @GetMapping
    public NudgeTimeResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId) {
        return service.get(Long.valueOf(jwt.getSubject()), roomId);
    }

    @PutMapping
    public NudgeTimeResponse set(@AuthenticationPrincipal Jwt jwt, @PathVariable Long roomId,
                                 @RequestBody NudgeTimeRequest request) {
        return service.set(Long.valueOf(jwt.getSubject()), roomId, request.time());
    }
}
