package com.cells.backend.room;

import com.cells.backend.common.BusinessRuleException;
import com.cells.backend.common.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/** The leader's own setting for when to be told that the line is stuck (see ChainNudgeService). */
@Service
public class RoomNudgeService {

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final RoomRepository roomRepository;

    public RoomNudgeService(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    @Transactional(readOnly = true)
    public NudgeTimeResponse get(Long leaderId, Long roomId) {
        return respond(findOwn(leaderId, roomId));
    }

    @Transactional
    public NudgeTimeResponse set(Long leaderId, Long roomId, String time) {
        Room room = findOwn(leaderId, roomId);
        if (time == null || time.isBlank()) {
            room.changeChainNudgeTime(null);
        } else {
            try {
                room.changeChainNudgeTime(LocalTime.parse(time.trim(), HH_MM));
            } catch (DateTimeParseException e) {
                throw new BusinessRuleException("Please choose a time like 18:00.");
            }
        }
        return respond(room);
    }

    private static NudgeTimeResponse respond(Room room) {
        LocalTime time = room.getChainNudgeTime();
        return new NudgeTimeResponse(time == null ? null : time.format(HH_MM));
    }

    private Room findOwn(Long leaderId, Long roomId) {
        return roomRepository.findByIdAndLeaderId(roomId, leaderId)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found."));
    }
}
