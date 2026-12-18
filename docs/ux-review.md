# Furai UX review — 19 December 2026

The study flow was checked against Nielsen Norman Group's usability heuristics for visible system status, user control, error prevention, and a minimal interface. The Pomodoro sequence follows 25 minutes of focus and a five minute break. Leaving the camera starts a break after approximately three seconds of stable absence, which avoids switching modes for a dropped frame.

| Scenario | Expected feedback | Checked by |
| --- | --- | --- |
| Camera has not started | One primary Start camera action is visible in the camera area | Mobile and desktop screenshot review |
| Camera or model fails | Action remains retryable and timer does not start | Code review and error state inspection |
| First camera session | Five second calibration with visible progress | Detector unit test and code review |
| Brief landmark loss | Current mode remains unchanged | Unit tests |
| Sustained absence during focus | Automatic five minute break with explanation | Unit tests |
| Break ends while away | Wait for return before resuming the remaining time | Unit tests |
| Break ends with user present | Next focus starts automatically | Unit tests |
| Slouch persists | Reminder after three seconds with cooldown | Unit tests |
| User changes language | English and Indonesian catalogs contain the same UI keys | Unit test |

The landing, study, and profile layouts were reviewed at 390px and 1440px. The heading font was changed after the first mobile capture showed crowded lettering. The camera call to action was moved into the visible camera area after the first study capture placed it below the fold.

Remaining validation: test on a real webcam across lighting, camera angles, body types, and devices. The threshold is a personalized visual heuristic, not a clinical posture standard. The MediaPipe runtime is loaded from a pinned CDN version, so the first camera start needs connectivity.

A simulated 45-minute Chrome session returned from an away break without a premature save. Browser checks used mocked session and camera data. History supports editing a reflection and milestone after each saved interval.
