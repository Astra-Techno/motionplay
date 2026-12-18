# Jungle Guardians | MotionPlay preview
Extract at the MotionPlay repository root. The archive adds a game folder and a rules test. No dependencies change.
Use the repository setup (Node 22, npm ci, npm run setup:assets) then npm run dev.
Open http://localhost:5180/play/jungle-guardians?source=keyboard and press Enter. Arrows move left/right, jump and duck. F punches, K kicks. Return to centre after each move. Use /play/setup?game=jungle-guardians for camera input.
The 90-second round has 28 prompts, one randomized bonus, and a celebration. The scenery and four animal poses are generated art. The 3D targets and effects use Babylon.js.
To compare responsiveness, play with keys then webcam on the same display. Check whether the basket responds late in both cases or only with tracking. No physical latency benchmark has been made.
