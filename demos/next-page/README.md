# Next-page predictor

An interactive 3-layer MLP (72 → 24 → 12 → 3) that runs in your browser and scores which page you will open next: About, Writing & reading, or Contact. The current page is excluded.

- **Inputs:** pages visited in this tab, pointer position and link proximity, hover/focus, scrolling, time on page, viewport and coarse browser/OS/language context. No external OSINT or persistent browsing history.
- **Training:** fixed weights fitted to 720 synthetic examples (540 training, 180 held out). Moving the pointer runs inference; it does not retrain the model. The percentages are uncalibrated, not evidence of predicting real visitors accurately.
- **Animation:** actual activation values, replayed slowly. Connections illustrate data flow, not individual learned weights.
- **Privacy:** this demo does not send navigation observations to a collector or persist visit history. Ordinary hosting requests and provider security logs still apply.

[Model code](../../model/neural-model.mjs) · [Synthetic data](../../data/demo-navigation.json) · [Generator and training entry point](../../scripts/train-demo.mjs) · [Training implementation](../../model/train.mjs) · [Weights](../../model.demo.json)
