# WATER ORGAN 002 — THINKING POND
**A field laboratory, not an established water computer.** Date: 2027-01-01.

## First encounter
1. On Android, install the standalone development-signed **THINKING-POND-002.apk** (Android 8+; camera and document picker only, no Internet permission). It does not replace Reclamation Home. The actual handset camera/SAF flow still needs a field witness.
2. Or open **THINKING-POND-002.html** in a modern desktop browser. If the camera API is blocked on a local file, serve this folder on loopback with `python -m http.server 8765 --bind 127.0.0.1` and open `http://localhost:8765/THINKING-POND-002.html`. Python is not required for simulation or analysis in the HTML. A phone file viewer may not support the camera; use the APK or desktop.
3. Tap **Try numerical water model** to see the synthetic experiment, controls and optical replay. Tap **Run new numerical feedback loop** for a distinct, adaptive numerical experiment.
4. For a real physical trial: shallow container of clean water, steady room light, dry stable camera away from splashes, spoon or gentle finger contact at each side. Keep the stimulus/hand, screen and its reflection outside the sampled ROI. Enter notes, check the setup box, enable camera and record the first water training session. First session = 16 trials. Only proceed once the water settles each time. Save the JSON or checkpoint.
5. The full qualification uses 14 sessions. Save each separately; copy them using normal local file transfer. Import them into Crucible. **Never substitute invented or simulated frames for physical data.**

## What is being tested
The question is whether a local *optical observation of a wave-bearing medium* retains enough state about two prior actions for a fixed simple readout to distinguish same-side vs different-side input and, separately, their order. Inputs L=0 and R=1. Two disturbances, first at nominal 600 ms, second at 1400 ms. No intervention after 1850 ms. Output is XOR of the two commanded positions.

This is deliberately a small experiment. Known commands already solve XOR exactly with two bits and a digital gate. Even a perfect physical specimen would demonstrate a possible physical transformation/readout, not speed, cost, power savings, autonomous intelligence or a novel general-purpose computer. A successful result can motivate harder tasks where the field is the only observation channel. No magical water memory or perpetual power claims.

### Frozen v1 protocol
* Each session has 16 trials, four of each ordered pair, fixed seeded shuffle tied to session ID. Two disjoint sessions for training and two held out in water, dry and sham; two additional held-out geometry sessions. Total 224 trials, 128 holdouts. Choose session IDs before testing; interleave conditions where practical and note order/day. The schedule is reproducible, not operator-blind; an independent observer should verify gestures and timing. No model tuning based on holdouts.
* During each trial, the camera delivers a centered 8×8 derived brightness frame approximately every 50–70 ms. The crop percent is fixed inside a session. Timestamp is monotonic elapsed time. Actual cue time is logged but manual action latency is not measured. The code refuses missing/late cues or missing temporal coverage and preserves failed attempts. A checkpoint can restore the exact completed prefix, not enter evaluation until full. If a trial was poorly executed, abort before reviewing results and log why.
* Baseline 0–500 ms, then three poststimulus bins 1850–2350, 2350–2850, 2850–3350 ms. Each bin requires at least five distinct samples spreading at least 180 ms. Input features: each post-bin mean minus baseline pooled into 4×4 spatial cells, 48 features total. No commands, time-of-day, session ID or trial ID reach the regression. Frames are reduced luma, **not raw full video**. Timing and optical crop metadata remain in JSON. If available, keep an independently witnessed recording privately for validation; no upload in this app.
* Linear ridge readout (alpha 4; standardization learned from training sessions only, floor .5), 0.5 threshold; train separate models for XOR, first and second bit. Within-condition control readouts use only corresponding control training; water readout evaluated on all holdouts. Simple constant, raw-command linear ridge, exact digital XOR, within-session shifted field, and within-condition readouts. Dry control: identical tray without water and otherwise same gestures. Sham control: same water and gestures outside ROI without contact. Geometry: alter tray orientation or safe depth while keeping setup notes. Do not treat this control as blind if the optics change; a geometry failure is an honest separate result.
* Screening criterion fixed: water parity >=75%, each water holdout >=11/16, permutation p<=0.05 under within-session label reassignment, water accuracy >=15 percentage points above maximum of corresponding dry/sham controls (both water-trained and within-condition models) and shifted field. Geometry transport reported separately. Permutation is descriptive if exchangeability fails (drift/carryover); two holdout sessions do not establish generality. Stronger independent blinded replication required before physical claims.
* Camera-reported packets and their hashes are **not authentication**. Exact duplicate traces, mixed origins, label/split substitutions and invalid evidence refused. Fabricated frames that mimic metadata are not cryptographically detectable. Review actual conditions and evidence independently. Synthetic packets can never promote their status even if numeric screen passes.
* Screen reflections, camera autoexposure, operator shadows, vessel vibration and movement leakage can mimic water processing. Dry/sham plus physically masked ROI and independent review are essential. Keep stimulus device away from lamp/camera. No mains, dangerous ultrasound, pressure, heat or lasers. No fog/phase change apparatus in this build. Do not place unsecured electronics over the water.

## Numerical result
A 24×24 finite-difference damped wave field, two spatially distinct pulses, invented optical response (linear displacement plus quadratic gradient) and independent noise. This is an illustrative nonlinear simulator, not a calibrated fluid solver. The frozen holdouts show:
| Condition | Water-trained XOR | Own-condition XOR | Shifted field | Order among mixed pairs | Exact digital XOR |
|---|---:|---:|---:|---:|---:|
| Water | 32/32 | 32/32 | 18/32 | 16/16 | 32/32 |
| Dry | 16/32 | 16/32 | 16/32 | 6/16 | 32/32 |
| Sham | 16/32 | 21/32 | 16/32 | 11/16 | 32/32 |
| Changed synthetic geometry | 32/32 | N/A | 18/32 | 16/16 | 32/32 |

Independent Python/NumPy implementation reproduced the predictions/counts from exported numerical luma frames. The known-command digital baseline ties the wave readout exactly; no advantage claim. The synthetic screen passes, not the physical gate.

### Feedback, separated from qualification
The first exploration runs 12 steps. Each new pair's first bit is chosen by the preceding optical readout (same -> opposite of last gesture; different -> same as last gesture). The second bit follows an independent repeating 0,0,1,1 pattern. The numerical field is freshly generated per pair. Disabling wave state or clamping the readout changes later input trajectories, while exact digital oracle matches the successful wave trace. This is a simple controller; for correct XOR the rule reduces to alternating first gesture, so it demonstrates causal wiring, not greater intelligence.
* First attempted second-bit schedule 0,1,0,1 was non-discriminating: every input pair stayed equal. All four paths tied. Failure and raw trace retained, not counted as a success. The revised exploratory schedule exercises all four input pairs (the frozen qualification plan was not altered).
* The browser **live manual loop** is enabled only with two camera-reported water training sessions. An actual new crop produces the prediction, next gesture cue derives from it, human performs it. Export includes model coefficients, raw frames and next-first decisions. It is exploratory, unscored, not part of the frozen holdouts. Android camera permission and manual actuation remain unverified. No automatic actuation.
* Training replay is separate; not a new physical loop.

## Native ancestors
Exact Git/SHA-256 pins in PINS.json. 31 inherited files from TranchNOSE #3/#4/#10, reLATTE #95 (SkyMirror), FogGlass, Static OS #88. No changes to originals. 
* Original TranchNOSE `simulate()`: 12 A/B/C × basin pairs and 12 node-removal checks, repeated deterministic baseline. Original full RFC8785 receipt harness not run; no physical inference from simulation.
* Original Field Lab perturbation, Machine Weather and SkyMirror protocol suites, Field Cell analysis suites reran. The luma weighted transformation and centered cropping are adapted from actual SkyMirror source; native optical packet decoder remains separate. FogGlass supplies refusal/ambiguity discipline, not an optical sensor. 
* `native-context.py` verifies the native Machine Weather blob and calls its exact typed observation/comparison. Examples in fixtures are explicitly synthetic.
* The full earlier recovery archive is separate, including Hollow Copper, National Treasure, Channel/Difference, ROOMTONE, Singing Sigil and other ancestors. This generation does not pretend they are physically connected.

## Offline rebuild and replay
```
python3 verify-native.py
python3 build.py
node --test test-core.js
node pond-cli.js demo /tmp/pond-synthetic
node pond-cli.js evaluate /tmp/pond-synthetic/*.json
python3 direct-dynamics-probe.py
python3 native-context.py compare fixtures/weather-a.json fixtures/weather-b.json
```
No network or package install required for these commands (Node 18+ and Python 3.9+). Optional independent numeric auditor uses NumPy: `python3 independent-readout.py /tmp/pond-synthetic receipts/SYNTHETIC-EVALUATION.json`. Optional DOM integration test uses installed jsdom: `NODE_PATH=/path/to/node_modules node test-dom.js` (mock camera, fake timers, not physical browser acceptance). Tested under Node 24/Python 3.12. 
Android build uses Android 35 SDK platform/build tools, ECJ, Java, Python; supply own development key or retain original compatible private key separately; no signer secret in this seed. `TOOLCHAIN=/path POND_KEY=/path/key POND_KEY_PASS=... ./build-android.sh`. Native Android wrapper grants camera only to local app origin and sends JSON via explicit Android document picker. No network permission. Real handset WebView camera acceptance is HOLD.

## Next field gate
One camera-reported water training session, then dry and sham, geometry change, repeat in independently witnessed conditions; inspect quality before scheduling qualification. Do not change fixed acceptance settings after looking at holdout results. A revised design becomes a new version and uses new holdouts. If the controls beat water, the hypothesis is not supported. Only after field verification investigate a reflected optical field as part of continuous feedback, or contained safe mist as a readout surface; not a claim of holographic computing.
