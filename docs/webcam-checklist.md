# Physical webcam verification

Run both servers as shown in the README and install the official model before the session. Use Chrome or Edge on localhost as the first baseline.

- On AI Workout, deny camera permission and verify the error, then permit it and select **Start camera**. Confirm visible landmarks and a nonzero measured FPS.
- Test the default webcam and a secondary camera, if present. Disconnect or switch the device and verify that the trainer pauses or lets you retry as appropriate.
- Check that the skeleton follows the body after resizing, changing browser zoom, mirroring, and entering fullscreen. Repeat in portrait and landscape when possible. Confirm the camera indicator turns off after stopping or leaving the page.
- For a squat, use a side view with the active ankle through shoulder in frame. Compare a slow full rep, an intentional shallow attempt, and a movement interrupted by leaving the frame. Only the completed, visible cycle should count.
- For curls, test the left and right modes. In both-arm mode confirm that each arm is tracked independently and one matched pair counts as one rep. Try a deliberately incomplete cycle and a clearly visible change in upper-arm orientation.
- Use two short sets to verify rest countdown, skip rest, pause and resume, end, and reset confirmation. Confirm that paused and resting time are excluded. Turn voice feedback on and check audibility, cooldown, and mute.
- With experimental recognition, stand still, show a clear first movement, and verify that the exercise stays locked after recognition. Repeat with a contrasting exercise in a fresh session.
- Save a signed-in session, reload History, and confirm the exact rep and set totals. Change the date filters, compare the Analytics totals, export CSV, and verify that deletion updates the history and statistics.
- Repeat with good and poor light, camera distance changes, body occlusion, and two different movement speeds. Record the conditions, browser, actual performance, and any discrepancies.
