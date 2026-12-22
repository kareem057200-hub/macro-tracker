---
name: Exercise teaching
description: Owner preferences and accuracy constraints for the exercise library and instructional media.
---

The owner wants exercises organized by muscle and regional emphasis, selectable
into their workout tables, with method, targeting and seat adjustment guidance.
They explicitly clarified that «الكرشي» means the machine seat, and selected
landscape 16:9, 1080p video with Arabic spoken explanations.

**Why:** The owner confirmed these preferences when describing their exercise-library reference.

**How to apply:** Keep this product's media landscape and narrated in Arabic.
Never prescribe a universal seat number; teach joint/handle alignment and let
the user record their own machine's setting.

The owner wants a comprehensive exercise library with broader exercise coverage
and more instructional clips, rather than only a small starter selection.

**Why:** The owner explicitly requested «مكتبه متكامله بها كل التمارين الممكنه».

**How to apply:** Expand meaningful muscle, equipment and movement coverage;
never claim literal completeness or publish incorrect motion just to raise the
clip count. State actual coverage and distinguish text, narration and video.

Every exercise in the expanded library should have a video with visible exercise
or equipment movement, not just narration over still slides. The owner accepted
illustrated clips instead of real-trainer footage, and chose to retain Arabic
audio rather than finish with silent clips.

**Why:** After initially selecting real footage, the owner said «خلاص خلقها مقاطع
رسومية» and then chose «أكمل بعد توفير رصيد الصوت» over a silent or partial release.

**How to apply:** Do not silently drop narration or present a partial library as
the completed release. Preserve the distinction between step storyboards and
actual motion demonstrations.

Do not use an AI-generated workout clip simply because it was successfully
generated. Wrong equipment, mismatched exercises and incomplete motion can look
convincing. Prefer a clearly labelled controlled motion diagram and written
instructions when generation cannot demonstrate the intended exercise reliably.
Agent visual inspection is not a qualified fitness trainer's review.

**Why:** Photorealistic generations repeatedly displayed unrelated machine
configurations or incomplete movements despite detailed exercise prompts.

**How to apply:** Inspect the whole movement before publishing any instructional
clip, disclose synthetic/illustrated content, and do not describe it as certified.
Keep written instructions accessible independently of media or the network.

Generate Arabic narration in small batches rather than unbounded parallel calls.

**Why:** The speech provider enforces a per-project rate limit; mass parallel
requests can fail even when some output files appear.

**How to apply:** Await small batches, and add only successful durable media
uploads to the app's playback manifests.

Explicitly await bounded media-generation batches. Do not leave a multi-step
generation loop running only as a detached JavaScript promise.

**Why:** A detached speech-generation loop stopped advancing after its first
batch even though its promise remained in the notebook; explicitly awaited
batches completed normally.

**How to apply:** Use documented job handles for background jobs, and join each
small batch before starting the next one. File existence alone is not proof
that a detached loop will keep producing subsequent assets.

Automated preview browsers may lack H.264/AAC playback even when a valid MP4
downloads and independently decodes correctly. Keep an open-codec browser
variant as well as the native Android MP4, and retain a text/audio fallback.

**Why:** The preview tester reported no H.264 High/AAC capability and media error
4 despite a successful, intact MP4 response; its open-codec playback capability
was available.

**How to apply:** Diagnose codec support separately from HTTP delivery. Do not
interpret a browser-only codec failure as proof that native playback is broken,
or a successful download as proof that playback works.

On large exercise catalogs, full per-file frame-hash validation can exceed the
execution window. Test motion geometry for every supported exercise, validate
container metadata and file presence across the catalog, and decode actual
frames from representative families and newly added diagrams. A metadata-only
pass is not proof that every encoded clip visibly moves.

**Why:** Exhaustive probing of hundreds of native and browser videos exceeded
the command window in this workspace.

**How to apply:** Match verification depth to the media set, and state clearly
which checks cover every model versus sampled encoded videos.

The owner also wants an assistant inside «تماريني» that explains unfamiliar gym
equipment or an exercise from a photo or its written name, including technique
and setup guidance.

**Why:** The owner described a gym visitor photographing a machine or exercise,
or typing its name, and asking how to use it.

**How to apply:** Distinguish identifying equipment from reviewing a single
visible posture. Ask for clarification when uncertain; a still photo never
proves the full movement is correct or safe.

For the workout camera coach, collect distinct still-frame feedback during the
exercise, show it as a stable report after capture stops or the user moves to
another exercise, and keep it visible until they close it. Group repeated notes
instead of replacing the current message every eight seconds.

**Why:** The owner needs enough time to read the technique feedback between
exercises and explicitly asked that it not change when they move on.

**How to apply:** Keep the report in session memory only, disclose that analysis
uses still frames rather than full-motion video, and never save the camera
images or report as a persistent history without a separate request.

Treat this assistant's photos and conversation as transient, not a new saved
photo archive or account backup.

**Why:** One-off gym questions do not justify retaining sensitive images or
images of bystanders. This is separate from the existing device-local progress
photo feature, where the user deliberately saves photos.

**How to apply:** Require explicit consent before AI photo submission, clear
assistant content on close/account change, and obtain a separate decision before
adding saved conversation or photo history.

During an active workout, the owner wants each set compared with that exercise's
most recent prior completed session, including the actual load and repetitions (or
hold duration).

**Why:** The owner asked to compare the current workout with the previous one.

**How to apply:** Match library exercises by ID and custom exercises by normalized
name; compare corresponding set numbers only when the previous set was completed.
Show the recorded difference without judging an increase as automatically better.

The owner also wants full workout sessions compared when the same plan is repeated,
including a whole-session summary and an exercise-by-exercise comparison.

**Why:** The owner confirmed that a chest workout today should be comparable with
the same chest plan in a later week.

**How to apply:** Compare each saved session with the latest earlier completed
session for that plan. Separate repetitions from timed holds; label recorded
weight-volume totals precisely, and do not present them as a universal score.
