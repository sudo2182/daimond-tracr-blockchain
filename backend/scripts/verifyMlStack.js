/*
  Quick verification of ML libraries in Node backend:
  - Tries to load @tensorflow/tfjs-node; falls back to @tensorflow/tfjs with WASM/CPU
  - Tries to load brain.js if available (optionalDependencies)
  - Runs a tiny computation to confirm functionality
*/

const path = require('path');

async function verifyTensorFlow() {
  let tf = require('@tensorflow/tfjs');
  let backend = 'unknown';
  try {
    // Register the native TensorFlow backend for tfjs
    require('@tensorflow/tfjs-node');
    backend = tf.getBackend();
    console.log(`✅ tfjs-node backend registered. Current backend: ${backend}`);
    // For compatibility in Node 24, use CPU backend for the test computation
    await tf.setBackend('cpu');
    await tf.ready();
    console.log(`ℹ️ Switching to backend for test: ${tf.getBackend()}`);
  } catch (err) {
    console.warn('⚠️ Failed to register tfjs-node backend. Attempting WASM/CPU backends.');
    try {
      require('@tensorflow/tfjs-backend-wasm');
      await tf.setBackend('wasm');
      await tf.ready();
      backend = tf.getBackend();
      console.log(`✅ Loaded @tensorflow/tfjs with backend: ${backend}`);
    } catch (wasmErr) {
      console.warn('⚠️ Failed to initialize WASM backend, using CPU.');
      await tf.setBackend('cpu');
      await tf.ready();
      backend = tf.getBackend();
      console.log(`✅ Loaded @tensorflow/tfjs with backend: ${backend}`);
    }
  }

  // Simple computation test
  const a = tf.tensor([1, 2, 3, 4]);
  const b = tf.tensor([5, 6, 7, 8]);
  const c = a.add(b);
  const result = c.dataSync();
  console.log('TFJS add result:', Array.from(result));
}

async function verifyBrainJs() {
  try {
    const brain = require('brain.js');
    console.log('✅ Loaded brain.js');
    const net = new brain.NeuralNetwork({ hiddenLayers: [3] });
    // XOR training set
    net.train([
      { input: [0, 0], output: [0] },
      { input: [0, 1], output: [1] },
      { input: [1, 0], output: [1] },
      { input: [1, 1], output: [0] },
    ], { log: false, iterations: 50 });
    const out = net.run([1, 0]);
    console.log('brain.js XOR(1,0) ≈', out[0]);
  } catch (err) {
    console.warn('ℹ️ brain.js not installed or failed to load (optional).', err.message);
  }
}

async function main() {
  await verifyTensorFlow();
  await verifyBrainJs();
  console.log('✅ ML stack verification completed.');
}

main().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});