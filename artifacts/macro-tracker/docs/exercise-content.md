# Exercise library editorial notes

The expanded catalog contains 1,000 exercise/variation entries with Arabic
guides and spoken explanations, including cardio, Smith, machines, free weights,
bands, kettlebells, mobility and grip work. This is broad
coverage, not a claim to catalog every possible exercise or machine model.
The media distinguishes 18 previously inspected motion diagrams from 982
narrated step storyboards. Storyboards show the individual exercise's setup,
steps, alignment and mistakes with an approximate target-area body map. They
are not a simulation of a human or machine in motion and must never be labelled
as such. Ambiguous movement candidates are not substituted for correct technique.

This is general fitness education, not rehabilitation, medical advice, an
individualized program, or a claim that any exercise is suitable for every user.
The sets/repetitions are editable examples; no weight is prescribed.

## Technique references

The original 100 descriptions are Arabic educational summaries. Additional
exercise text metadata is adapted/translated from the public-domain Free
Exercise DB, supplemented by original educational descriptions of established
gym variations. AI-assisted translation is not expert certification.
No source photographs or third-party videos were imported.

- Dataset: https://github.com/yuhonas/free-exercise-db
- Dataset license (Unlicense): https://github.com/yuhonas/free-exercise-db/blob/main/LICENSE.md
- Original dataset provenance: https://github.com/wrkout/exercises.json

- ACE general exercise library:
  https://www.acefitness.org/resources/everyone/exercise-library/
- ACE seated chest press (mid-chest handle alignment, neutral wrist, back support):
  https://www.acefitness.org/resources/everyone/exercise-library/188/seated-chest-press/
- ACE seated leg press (supported sacrum, heels planted, no knee hyperextension):
  https://www.acefitness.org/resources/everyone/exercise-library/154/seated-leg-press/
- Mayo Clinic seated leg press:
  https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/leg-press/vid-20084684

Seat numbers are never universal. Teach joint/handle alignment and allow users
to save their own machine-specific setting. Regional muscle labels indicate an
emphasis, not isolation of a separate muscle.

## AI media

Narration is generated from the displayed Arabic entry with a licensed synthetic
Arabic narrator, not a cloned coach. Disclose this in the app. Video is an
original schematic guide in landscape 1080p. In the 18 motion clips, a short demonstration may repeat while the longer
Arabic narration explains setup and common mistakes. The step storyboards use
sequential panels, not repeated human-motion footage. Neither kind is a synchronized
live coach and must not be represented as professional certification.

Before adding a generated motion clip, visually check the joints and equipment
throughout the clip. Reject incorrect, ambiguous or physically inconsistent
motion; retain the text/audio guide rather than assigning a misleading video.
For a public instructional release, a qualified fitness trainer should review
the content. Agent visual checks are not a professional review.

Raw, narrated and extracted review media belong under ignored
`generated-artifacts/exercise-media/`. App media bytes are uploaded to App
Storage, not Git or the database. Successful uploads generate client and server
allowlists. Content-hashed filenames make immutable caching safe.

No user-upload API is exposed. The server serves only curated manifest entries
and supports byte ranges for native seeking. Tutorial playback is public
educational content, not a live AI inference entitlement.

Native playback uses H.264/AAC MP4. Browser playback uses the uploaded VP9/Opus
WebM variant because not every Chromium test environment includes proprietary
codecs. A failed video also offers the separate Arabic audio guide; text stays
accessible regardless of either player.

The photorealistic generated attempts were rejected: incorrect machines,
incomplete motion or mismatched exercise. Published video uses deterministic
schematic diagrams with fixed-joint/controlled motion and generated Arabic
narration instead. These are explicitly disclosed as simplified illustrated
guides, not footage of a real trainer. Do not publish the rejected raw clips.
