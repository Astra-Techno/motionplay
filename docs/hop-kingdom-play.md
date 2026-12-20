# Hop Kingdom · Coin Quest

Run `npm run dev` at the repository root unless MotionPlay is already serving on port 5180. Open [the quest](http://localhost:5180/play/hop-kingdom).

Choose **Keyboard Mode** to play immediately. **Start Quest** opens camera setup. Allow local camera access and keep your whole body visible. Camera frames stay on the device.

Follow the cue above the bridge. Act when the timing indicator lights up.

| Target | Movement | Keyboard |
| --- | --- | --- |
| Gold cube | Punch | F |
| Beetle | Jump | ↑ |
| Owl | Duck | ↓ |
| Acorn shell | Kick | K |
| Coin trail | Step toward the coins and hold | ← or → |

The runner advances automatically. For lower impact, step aside to avoid an obstacle or punch the shell. Build a streak, collect star berries for double rewards and reach the bell at 90 seconds.

## Blender source

Run in PowerShell from the repo root to regenerate the models. Save any manual edits under a different name first because the generators replace their outputs.

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
foreach ($model in 'props','cast','world') {
  & $blender -b --factory-startup --python-exit-code 1 -P "scripts/hop_$model.py"
  if ($LASTEXITCODE) { throw "Blender failed on $model" }
}
```

Open the editable scenes in `art/hop-kingdom` and its `props` folder. The world generator reads the four standalone prop exports. Babylon loads `cast.glb` and `world.glb` from the game's art directory. Preserve mesh names, local pivots and vertex colors when editing. Character animation uses joint transforms in the game. The files contain no baked skeletal clips.

Run `npx vitest run tests/unit/hopAssets.test.ts tests/unit/hopQuest.test.ts` to check the asset contract and round logic.