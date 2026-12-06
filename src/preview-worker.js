import { parentPort, workerData } from 'node:worker_threads';
import { ogPng } from './og.js';
parentPort.postMessage(ogPng(workerData));
