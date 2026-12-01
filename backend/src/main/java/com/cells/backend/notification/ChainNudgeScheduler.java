package com.cells.backend.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Looks for stuck lines every five minutes, in the platform's time zone (the same one as the midnight cycle). */
@Component
public class ChainNudgeScheduler {

    private static final Logger log = LoggerFactory.getLogger(ChainNudgeScheduler.class);

    private final ChainNudgeService service;

    public ChainNudgeScheduler(ChainNudgeService service) {
        this.service = service;
    }

    @Scheduled(cron = "0 */5 * * * *", zone = "${app.clock.zone}")
    public void run() {
        try {
            service.sendDue();
        } catch (RuntimeException e) {
            log.warn("Chain nudge run failed: {}", e.toString());
        }
    }
}
