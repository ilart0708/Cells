package com.cells.backend.participation;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Scoped to the logged-in leader: the id always comes from the token. */
@RestController
@RequestMapping("/api/v1/leader/dashboard")
@PreAuthorize("hasRole('LEADER')")
public class LeaderDashboardController {

    private final LeaderDashboardService dashboardService;

    public LeaderDashboardController(LeaderDashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    /** Every active room (up to 20) with today's devotion and each member's status, in one call. */
    @GetMapping
    public LeaderDashboardResponse dashboard(@AuthenticationPrincipal Jwt jwt) {
        return dashboardService.dashboard(Long.valueOf(jwt.getSubject()));
    }
}
