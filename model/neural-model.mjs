// Pure numeric core. Matrices are row-major [output unit][input unit].
// No data, persistence, or browser dependencies are included.
function validate(features, mask) {
  if (!Array.isArray(features) || features.length !== 72 ||
      !Array.from(features).every(Number.isFinite)) {
    throw new TypeError('features must contain exactly 72 finite numbers');
  }
  if (!Number.isInteger(mask) || mask < -1 || mask > 2) {
    throw new RangeError('mask must be -1, 0, 1, or 2');
  }
}

function dense(weights, bias, input) {
  return weights.map((row, i) => {
    const value = row.reduce((sum, weight, j) => sum + weight * input[j], bias[i]);
    if (!Number.isFinite(value)) throw new RangeError('nonfinite layer preactivation');
    return value;
  });
}

export function forward(model, features, { mask = -1 } = {}) {
  validate(features, mask);
  const input = features.slice();
  const h1 = dense(model.W1, model.b1, input).map(Math.tanh);
  const h2 = dense(model.W2, model.b2, h1).map(Math.tanh);
  const logits = dense(model.W3, model.b3, h2);
  const max = Math.max(...logits.filter((_, i) => i !== mask));
  const exps = logits.map((value, i) => i === mask ? 0 : Math.exp(value - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map(value => value / sum);
  return { input, h1, h2, logits, probs };
}
function validateTarget(target, mask) {
  if (!Number.isInteger(target) || target < 0 || target > 2 || target === mask) {
    throw new RangeError('target must be an unmasked integer from 0 to 2');
  }
}

// Unregularized negative log likelihood. Do not take log(probs): it may underflow.
export function loss(model, features, target, { mask = -1 } = {}) {
  validateTarget(target, mask);
  const { logits } = forward(model, features, { mask });
  const max = Math.max(...logits.filter((_, i) => i !== mask));
  const sum = logits.reduce((s, value, i) => i === mask ? s : s + Math.exp(value - max), 0);
  return (max - logits[target]) + Math.log(sum);
}

// Gradients of loss only (no L2); all deltas use the same unmodified weights.
export function gradients(model, features, target, { mask = -1 } = {}) {
  validateTarget(target, mask);
  const { input, h1, h2, probs } = forward(model, features, { mask });
  const d3 = probs.map((p, i) => i === mask ? 0 : p - Number(i === target));
  const d2 = h2.map((value, j) => (1 - value * value) *
    d3.reduce((sum, delta, i) => sum + model.W3[i][j] * delta, 0));
  const d1 = h1.map((value, j) => (1 - value * value) *
    d2.reduce((sum, delta, i) => sum + model.W2[i][j] * delta, 0));
  const outer = (delta, activation) => delta.map(d => activation.map(a => d * a));
  return {
    W1: outer(d1, input), b1: d1,
    W2: outer(d2, h1), b2: d2,
    W3: outer(d3, h2), b3: d3,
  };
}

// SGD on loss + (l2/2) * sum(W^2); biases are not regularized.
export function trainStep(model, features, target, {
  mask = -1, learningRate = 0.03, l2 = 0.0005,
} = {}) {
  if (!Number.isFinite(learningRate) || learningRate < 0) {
    throw new RangeError('learningRate must be finite and nonnegative');
  }
  if (!Number.isFinite(l2) || l2 < 0) {
    throw new RangeError('l2 must be finite and nonnegative');
  }
  const g = gradients(model, features, target, { mask });
  for (const key of ['W1', 'W2', 'W3']) {
    model[key].forEach((row, i) => row.forEach((weight, j) => {
      row[j] = weight - learningRate * (g[key][i][j] + l2 * weight);
    }));
  }
  for (const key of ['b1', 'b2', 'b3']) {
    model[key].forEach((bias, i) => { model[key][i] = bias - learningRate * g[key][i]; });
  }
  return forward(model, features, { mask });
}

export function createModel({ seed = 42 } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError('seed must be a uint32 integer');
  }
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const xavier = (input, output) => {
    const bound = Math.sqrt(6 / (input + output));
    return Array.from({ length: output }, () =>
      Array.from({ length: input }, () => (2 * random() - 1) * bound));
  };
  return {
    architecture: [72, 24, 12, 3],
    W1: xavier(72, 24), b1: Array(24).fill(0),
    W2: xavier(24, 12), b2: Array(12).fill(0),
    W3: Array.from({ length: 3 }, () => Array(12).fill(0)), b3: Array(3).fill(0),
  };
}
